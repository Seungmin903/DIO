import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { createEffectController } from '../src/shared/soundEffects/effectController.js'
import { effectVolume } from '../src/shared/soundEffects/effectPolicy.js'

const require = createRequire(import.meta.url)
const fromExpo = createRequire(require.resolve('expo/package.json'))
const { code } = fromExpo('@babel/core').transformSync(readFileSync(new URL('../src/shared/soundEffects/useEditorSounds.js', import.meta.url), 'utf8'), {
  configFile: false, babelrc: false, plugins: [fromExpo.resolve('@babel/plugin-transform-modules-commonjs')],
})

function fixture(platform = 'android', host = 'editor') {
  const effects = [], players = [], events = [], listeners = {}
  let configure
  const module = { exports: {} }
  const load = name => {
    if (name === 'react') return {
      useRef: value => ({ current: value }), useCallback: fn => fn, useMemo: fn => fn(),
      useEffect: (fn, deps) => effects.push({ fn, deps }),
    }
    if (name === 'react-native') return {
      Platform: { OS: platform }, AppState: { currentState: 'active', addEventListener: (_, fn) => { listeners.state = fn; return { remove() {} } } },
      AccessibilityInfo: { isScreenReaderEnabled: async () => false, addEventListener: (_, fn) => { listeners.reader = fn; return { remove() {} } } },
    }
    if (name === './effectController.js') return { createEffectController }
    if (name === './effectPolicy.js') return { effectVolume }
    if (name === './buttonEffect.js') return { buttonEffects: { attach: () => () => {} } }
    if (name.endsWith('.wav')) return name
    if (name === 'expo-audio') return {
      setAudioModeAsync: () => new Promise(resolve => { configure = resolve }),
      createAudioPlayer(source, options) {
        let state = 'ready'
        const player = { source, options, isLoaded: false,
          get currentStatus() { return { isLoaded: player.isLoaded, playbackState: state } },
          play() { events.push([player.volume === 0 ? 'warm' : 'play', source]); if (player.volume === 0) state = 'ended' },
          pause: () => {}, seekTo: async () => { state = 'ready'; events.push(['seek', source]) }, remove: () => {} }
        players.push(player); return player
      },
    }
    throw Error(name)
  }
  new Function('require', 'module', 'exports', code)(load, module, module.exports)
  const play = host === 'intro' ? module.exports.useIntroSounds().play : host === 'button' ? module.exports.useButtonSoundHost() : module.exports.useInteractionSounds('local:diary-a')
  const previousExpo = globalThis.expo
  let cleanup
  try { globalThis.expo = { modules: { ExpoAudio: {} } }; cleanup = effects[0].fn() }
  finally { globalThis.expo = previousExpo }
  return { play, players, events, listeners, cleanup, effects, async configure() {
    await Promise.resolve(); configure(); await Promise.resolve(); await Promise.resolve()
  } }
}

test('실제 편집기 훅은 Android 전용 파일을 선다운로드하고 첫 부착부터 재생한다', async () => {
  const f = fixture()
  try {
    assert.ok(f.players.every(p => p.options.downloadFirst === true))
    assert.equal(f.effects[0].deps[1], 'local:diary-a')
    const player = f.players.find(p => p.source.endsWith('/sticker-place.wav'))
    assert.equal(player.volume, .3825)
    assert.match(player.source, /effects\/android\/sticker-place/)
    const pending = f.play('sticker-place')
    await f.configure()
    await new Promise(resolve => setTimeout(resolve, 400))
    player.isLoaded = true
    assert.equal(await pending, true)
    assert.equal(player.volume, .3825)
    assert.deepEqual(f.events, [['seek', player.source], ['play', player.source]])
  } finally { f.cleanup() }
})

test('편집기·인트로·버튼은 Android만 1.1초 파일을 사용하며 다른 플랫폼과 음량은 그대로다', () => {
  for (const platform of ['android', 'ios', 'web']) for (const host of ['editor', 'intro', 'button']) {
    const f = fixture(platform, host)
    try {
      assert.ok(f.players.length > 0)
      for (const player of f.players) {
        assert.equal(player.source.includes('/effects/android/'), platform === 'android')
        const name = player.source.split('/').at(-1).replace('.wav', '')
        assert.equal(player.volume, effectVolume(name))
      }
    } finally { f.cleanup() }
  }
})

test('실제 훅의 화면 종료·백그라운드·화면 읽기 전환은 초기 대기 요청을 취소한다', async () => {
  for (const operation of ['cleanup', 'state', 'reader']) {
    const f = fixture()
    try {
      const pending = f.play('photo-place')
      if (operation === 'cleanup') f.cleanup()
      else if (operation === 'state') f.listeners.state('background')
      else f.listeners.reader(true)
      assert.equal(await pending, false)
      await f.configure()
      for (const player of f.players) player.isLoaded = true
      assert.deepEqual(f.events, [])
    } finally { f.cleanup() }
  }
})
