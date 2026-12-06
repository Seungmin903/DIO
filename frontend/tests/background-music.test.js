import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as policy from '../src/shared/backgroundMusic/bgmPolicy.js'

const require = createRequire(import.meta.url), expo = createRequire(require.resolve('expo/package.json'))
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

function compile(path, mocks) {
  const code = expo('@babel/core').transformSync(read(path), {
    configFile: false, babelrc: false, plugins: [expo.resolve('@babel/plugin-transform-modules-commonjs')],
  }).code
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)(id => mocks[id] ?? require(id), mod, mod.exports)
  return mod.exports
}

const { createBgmController } = compile('../src/shared/backgroundMusic/bgmController.js', { './bgmPolicy': policy })

// 가짜 시계 · 타이머: 페이드 단계를 손으로 넘긴다
function harness() {
  const clock = { now: 0 }
  const intervals = new Map(), timeouts = new Map()
  let nextId = 1
  const players = []
  const createPlayer = () => {
    const listeners = []
    const player = {
      volume: 1, loop: false, playing: false, removed: false, plays: 0, pauses: 0,
      play() { this.playing = true; this.plays++ }, pause() { this.playing = false; this.pauses++ }, remove() { this.removed = true },
      addListener(name, listener) { listeners.push(listener); return { remove() {} } },
      emit() { listeners.forEach(listener => listener({ playing: player.playing })) },
    }
    players.push(player)
    return player
  }
  let configured = 0
  const controller = createBgmController({
    createPlayer, configure: () => { configured++ }, now: () => clock.now,
    setTimer: fn => { const id = nextId++; intervals.set(id, fn); return id }, clearTimer: id => intervals.delete(id),
    later: (fn, ms) => { const id = nextId++; timeouts.set(id, { fn, at: clock.now + ms }); return id }, cancel: id => timeouts.delete(id),
  })
  const tick = (ms = 50) => {
    for (let passed = 0; passed < ms; passed += 50) {
      clock.now += 50
      for (const [id, entry] of [...timeouts]) if (entry.at <= clock.now) { timeouts.delete(id); entry.fn() }
      for (const fn of [...intervals.values()]) fn()
    }
  }
  return { controller, players, tick, clock, configured: () => configured, fading: () => intervals.size > 0 }
}

test('기본은 켬 · 보통이고, 깨진 저장값은 기본값으로 읽는다', () => {
  assert.deepEqual(policy.DEFAULT_BGM_SETTINGS, { enabled: true, volume: 'medium', chosen: false })
  assert.deepEqual(policy.parseBgmSettings(null), policy.DEFAULT_BGM_SETTINGS)
  assert.deepEqual(policy.parseBgmSettings('{'), policy.DEFAULT_BGM_SETTINGS)
  assert.deepEqual(policy.parseBgmSettings('{"enabled":false,"volume":"loud","chosen":true}'), { enabled: false, volume: 'medium', chosen: true })
  assert.deepEqual(policy.BGM_VOLUMES.map(level => level.label), ['작게', '보통', '크게'])
  assert.equal(policy.bgmGain('high'), 1)
  assert.equal(policy.bgmGain('nope'), policy.bgmGain('medium'))
})

test('뒤로 갔을 때 · 다른 앱 소리 · 웹 첫 몸짓 전 · 끔에는 틀지 않는다', () => {
  const on = { settings: policy.DEFAULT_BGM_SETTINGS, ready: true, foreground: true }
  assert.equal(policy.bgmShouldPlay(on), true)
  assert.equal(policy.bgmShouldPlay({ ...on, ready: false }), false)
  assert.equal(policy.bgmShouldPlay({ ...on, foreground: false }), false)
  assert.equal(policy.bgmShouldPlay({ ...on, otherAudio: true }), false)
  assert.equal(policy.bgmShouldPlay({ ...on, gestureNeeded: true }), false)
  assert.equal(policy.bgmShouldPlay({ ...on, settings: { enabled: false } }), false)
})

test('화면 읽기를 쓰는 기기는 직접 켜기 전까지 꺼져 있고, 스위치도 꺼져 보인다', () => {
  const on = { settings: policy.DEFAULT_BGM_SETTINGS, ready: true, foreground: true, screenReader: true }
  assert.equal(policy.bgmShouldPlay(on), false)
  assert.equal(policy.bgmSwitchOn(policy.DEFAULT_BGM_SETTINGS, true), false)
  const chosen = { enabled: true, volume: 'low', chosen: true }
  assert.equal(policy.bgmShouldPlay({ ...on, settings: chosen }), true)
  assert.equal(policy.bgmSwitchOn(chosen, true), true)
  assert.equal(policy.bgmSwitchOn(policy.DEFAULT_BGM_SETTINGS, false), true)
})

test('페이드 단계는 끝값에서 정확히 멈추고 한쪽으로만 움직인다', () => {
  const up = policy.fadeSteps(0, 0.6, 2000)
  assert.equal(up.length, 40)
  assert.equal(up.at(-1), 0.6)
  assert.ok(up.every((value, index) => index === 0 || value >= up[index - 1]))
  assert.ok(up[0] < 0.01) // 작은 소리 쪽을 천천히 지난다
  const down = policy.fadeSteps(0.6, 0, 400)
  assert.equal(down.at(-1), 0)
  assert.ok(down.every((value, index) => index === 0 || value <= down[index - 1]))
})

test('처음 틀면 반복으로 켜고 0 에서 2초 동안 키운다. 세션 설정은 처음 한 번만', () => {
  const h = harness()
  h.controller.update({ play: false, gain: 0.6 })
  assert.equal(h.players.length, 0) // 끈 사람은 곡을 불러오지도 않는다
  h.controller.update({ play: true, gain: 0.6 })
  const [player] = h.players
  assert.equal(player.loop, true)
  assert.equal(player.playing, true)
  assert.equal(player.volume, 0)
  h.tick(1000)
  assert.ok(player.volume > 0 && player.volume < 0.6)
  h.tick(1000)
  assert.equal(player.volume, 0.6)
  assert.equal(h.fading(), false)
  assert.equal(h.configured(), 1)
})

test('끄면 짧게 줄인 뒤 멈추고, 뒤로 가면 바로 멈추고 음량을 0 으로 둔다', () => {
  const h = harness()
  h.controller.update({ play: true, gain: 0.6 })
  h.tick(2000)
  const [player] = h.players
  h.controller.update({ play: false, gain: 0.6 })
  assert.equal(player.playing, true)
  h.tick(400)
  assert.equal(player.playing, false)
  assert.equal(player.volume, 0)

  h.clock.now += 1000
  h.controller.update({ play: true, gain: 0.6 })
  h.tick(800) // 다시 틀 때는 resume(0.8초)
  assert.equal(player.volume, 0.6)
  h.controller.update({ play: false, gain: 0.6, immediate: true })
  assert.equal(player.playing, false)
  assert.equal(player.volume, 0)
})

test('멈춘 직후 다시 틀면 150ms 미룬다(iOS 소리 없이 멈춤 방지), 그 사이 끄면 틀지 않는다', () => {
  const h = harness()
  h.controller.update({ play: true, gain: 0.6 })
  h.tick(2000)
  const [player] = h.players
  h.controller.update({ play: false, gain: 0.6, immediate: true })
  const plays = player.plays
  h.controller.update({ play: true, gain: 0.6 })
  assert.equal(player.plays, plays)
  h.tick(150)
  assert.equal(player.plays, plays + 1)

  h.controller.update({ play: false, gain: 0.6, immediate: true })
  h.controller.update({ play: true, gain: 0.6 })
  h.controller.update({ play: false, gain: 0.6 })
  h.tick(300)
  assert.equal(player.playing, false)
})

test('켜진 채 크기만 바꾸면 짧게 옮긴다', () => {
  const h = harness()
  h.controller.update({ play: true, gain: 0.6 })
  h.tick(2000)
  h.controller.update({ play: true, gain: 0.3 })
  h.tick(300)
  assert.equal(h.players[0].volume, 0.3)
})

test('운영체제가 스스로 다시 튼 소리는 멈추고(guard), 우리가 틀려는데 멈춰 있으면 다시 튼다(resync)', () => {
  const h = harness()
  h.controller.update({ play: true, gain: 0.6 })
  h.tick(2000)
  const [player] = h.players
  h.controller.update({ play: false, gain: 0.6, immediate: true })
  player.play() // 앱으로 돌아올 때 expo-audio 가 다시 튼 경우
  player.emit()
  assert.equal(player.playing, false)

  h.clock.now += 1000
  h.controller.update({ play: true, gain: 0.6 })
  h.tick(800)
  player.pause() // 이어폰을 뽑았을 때 플레이어가 스스로 멈춘 경우
  h.controller.resync()
  assert.equal(player.playing, true)
  assert.equal(player.volume, 0)
  h.tick(800)
  assert.equal(player.volume, 0.6)
})

test('웹 첫 몸짓의 prime 은 음량 0 으로 한 번 틀고, release 뒤에도 다시 쓸 수 있다', () => {
  const h = harness()
  h.controller.prime()
  const [first] = h.players
  assert.equal(first.playing, true)
  assert.equal(first.volume, 0)
  first.emit() // 상태 이벤트가 와도 몸짓 안에서 시작한 재생을 끊지 않는다
  assert.equal(first.playing, true)
  h.controller.update({ play: true, gain: 0.6 })
  assert.equal(first.pauses, 0)
  h.tick(2000)
  assert.equal(first.volume, 0.6)
  h.controller.release()
  assert.equal(first.removed, true)
  h.controller.update({ play: true, gain: 0.6 })
  assert.equal(h.players.length, 2)
  assert.equal(h.players[1].playing, true)
})

test('앱 맨 위에 하나만 두고, 설정 화면 편집 아래 · 앱 정보 위에 소리 구역을 둔다', () => {
  assert.match(read('../App.js'), /<BackgroundMusicHost ready=\{!booting\} \/>/)
  const profile = read('../src/diary/screens/ProfileScreen.js')
  assert.match(profile, /<EditSetting [^\n]*\/>\n\s*<SoundSetting compact=\{compact\} \/>\n\s*<AppInformation/)
  const sound = read('../src/diary/components/SoundSetting.js')
  assert.match(sound, /<SettingSection title="소리"/)
  assert.match(sound, /label="배경음악" options=\{ON_OFF\}/)
  assert.match(sound, /label="배경음악 크기"/)
})

test('웹은 화면 읽기를 알 수 없으므로(react-native-web 은 늘 true) 화면 읽기 값으로 막지 않는다', () => {
  const env = read('../src/shared/backgroundMusic/bgmEnvironment.js')
  assert.match(env, /export function useScreenReader\(\) \{\n\s*const \[enabled, setEnabled\] = useState\(false\)\n\s*useEffect\(\(\) => \{\n\s*if \(Platform\.OS === 'web'\) return undefined/)
})

test('expo-audio 네이티브 모듈이 없는 예전 개발 앱에서는 배경음악만 빠지고 앱은 멈추지 않는다', () => {
  const host = read('../src/shared/backgroundMusic/BackgroundMusicHost.js')
  assert.doesNotMatch(host, /from 'expo-audio'/) // 불러오는 순간 네이티브 모듈을 찾으므로 맨 위에서 import 하지 않는다
  assert.match(host, /!globalThis\.expo\?\.modules\?\.ExpoAudio\) \{ expoAudio = null/)
  assert.match(host, /return loadExpoAudio\(\) \? <BackgroundMusic ready=\{ready\} \/> : null/)
})

test('오디오 세션: iOS 는 무음 스위치를 따르고 섞이며, 안드로이드는 포커스를 잡지 않는다', () => {
  const host = read('../src/shared/backgroundMusic/BackgroundMusicHost.js')
  assert.match(host, /playsInSilentMode: false, \/\/ iOS ambient/)
  assert.equal((host.match(/interruptionMode: 'mixWithOthers'/g) ?? []).length, 2)
  assert.doesNotMatch(host, /doNotMix|duckOthers/)
  assert.match(host, /playsInSilentMode: true,\n\s*interruptionMode: 'mixWithOthers',\n\s*shouldPlayInBackground: true/)
})

test('expo-audio 는 마이크 · 백그라운드 재생 권한을 넣지 않는다(재생만, 앞에 있을 때만)', () => {
  const { expo: app } = JSON.parse(read('../app.json'))
  const plugin = app.plugins.find(entry => Array.isArray(entry) && entry[0] === 'expo-audio')
  assert.deepEqual(plugin?.[1], { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false })
  assert.ok(app.android.blockedPermissions.includes('android.permission.RECORD_AUDIO'))
})

test('곡은 앱에 넣은 m4a 하나(약 3분 · 4MB 미만)이고, 다른 앱 소리 확인 모듈은 iOS · 안드로이드 둘 다 있다', () => {
  assert.match(read('../src/shared/backgroundMusic/bgmTrack.js'), /require\('\.\.\/\.\.\/\.\.\/assets\/audio\/bgm-morning-coffee\.m4a'\)/)
  const size = statSync(new URL('../assets/audio/bgm-morning-coffee.m4a', import.meta.url)).size
  assert.ok(size > 2_000_000 && size < 4_000_000, `size ${size}`)
  const config = JSON.parse(read('../modules/dio-audio-session/expo-module.config.json'))
  assert.deepEqual(config.platforms, ['apple', 'android'])
  assert.match(read('../modules/dio-audio-session/ios/DioAudioSessionModule.swift'), /secondaryAudioShouldBeSilencedHint/)
  assert.match(read('../modules/dio-audio-session/android/src/main/java/expo/modules/dioaudiosession/DioAudioSessionModule.kt'), /isMusicActive/)
  assert.ok(existsSync(new URL('../modules/dio-audio-session/ios/DioAudioSession.podspec', import.meta.url)))
})
