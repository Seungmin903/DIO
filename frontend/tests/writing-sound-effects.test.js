import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createWritingController, writingSoundFor } from '../src/shared/soundEffects/writingController.js'

function fixture() {
  let clock = 0, next = 0, allowed = true
  const timers = new Map(), players = new Map(), events = []
  const controller = createWritingController({ now: () => clock, canPlay: () => allowed,
    schedule(fn, delay) { const id = ++next; timers.set(id, { fn, due: clock + delay }); return id }, cancel: id => timers.delete(id),
    createPlayer(name) {
      let volume = 0
      const player = { isLoaded: true, get volume() { return volume }, set volume(value) { volume = value; events.push(['volume', name, value]) },
        play() { events.push(['play', name]) }, pause() { events.push(['pause', name]) }, remove() { events.push(['remove', name]) } }
      players.set(name, player); return player
    },
  })
  controller.prepare()
  return { controller, players, events, timers, allow(value) { allowed = value },
    advance(ms) {
      const until = clock + ms
      while (true) {
        const entry = [...timers].filter(([, v]) => v.due <= until).sort((a, b) => a[1].due - b[1].due)[0]
        if (!entry) break
        const [id, { fn, due }] = entry; timers.delete(id); clock = due; fn()
      }
      clock = until
    },
  }
}
const p = (x, y = 0, time = 16) => ({ x, y, time })

test('붓펜은 전용음, 캘리펜·점선·잉크펜은 볼펜음을 사용하고 지우개는 조용하다', () => {
  assert.deepEqual(['pencil', 'ball', 'highlighter', 'eraser', 'glass', 'calligraphy', 'taperBrush', 'dashed', 'dotted', 'unknown'].map(writingSoundFor), ['pencil', 'ball', 'marker', null, 'ball', 'ball', 'brush', 'ball', 'ball', null])
  const f = fixture()
  assert.equal(f.players.size, 4)
  assert.ok([...f.players.values()].every(v => v.loop && v.volume === 0))
  f.controller.begin('eraser', p(0)); f.controller.move(p(100))
  assert.equal(f.events.some(e => e[0] === 'play'), false)
})

test('누르기만 하거나 미세하게 떨리면 조용하고 긴 획은 플레이어를 다시 시작하지 않는다', () => {
  const f = fixture(); f.controller.begin('ball', p(0, 0, 0))
  f.controller.move(p(0.2)); f.advance(200)
  assert.equal(f.events.some(e => e[0] === 'play'), false)
  for (let i = 1; i <= 100; i++) { f.controller.move(p(i * 8, 0, i * 16)); f.advance(16) }
  assert.equal(f.events.filter(e => e[0] === 'play').length, 1)
  assert.ok(f.players.get('ball').volume > 0)
})

test('빠른 방향 전환에는 마찰음 강약이 바뀌고 멈추면 펜을 안 떼어도 조용해진다', () => {
  const f = fixture(); f.controller.begin('pencil', p(0, 0, 0))
  f.controller.move(p(20)); f.advance(40)
  const straight = f.players.get('pencil').volume
  f.controller.move(p(0, 0, 32)); f.advance(40)
  assert.ok(f.players.get('pencil').volume < straight)
  f.advance(300)
  assert.equal(f.players.get('pencil').volume, 0)
  assert.equal(f.timers.size, 0)
  f.controller.move(p(20, 0, 500))
  assert.equal(f.events.filter(e => e[0] === 'play').length, 2)
})

test('획 끝은 짧게 페이드되고 취소·도구 전환·백그라운드·해제에는 즉시 멈춘다', () => {
  const f = fixture(); f.controller.begin('highlighter', p(0, 0, 0)); f.controller.move(p(20))
  f.controller.end(); f.advance(200)
  assert.equal(f.players.get('marker').volume, 0)
  f.controller.move(p(100)); assert.equal(f.events.filter(e => e[0] === 'play').length, 1)
  f.controller.begin('ball', p(0)); f.controller.move(p(30, 0, 32))
  f.controller.end({ cancelled: true }); assert.equal(f.players.get('ball').volume, 0)
  f.controller.begin('pencil', p(0)); f.controller.move(p(30, 0, 32))
  f.controller.begin('ball', p(0)); assert.equal(f.players.get('pencil').volume, 0)
  f.controller.move(p(30, 0, 32)); f.allow(false); f.advance(40)
  assert.equal(f.players.get('ball').volume, 0)
  f.controller.release(); assert.equal(f.timers.size, 0)
  assert.equal(f.events.filter(e => e[0] === 'remove').length, 4)
  f.allow(true); f.controller.begin('pencil', p(0)); f.controller.move(p(50))
  assert.equal(f.timers.size, 0)
})

test('페이지 밖에서는 소리가 줄고 다시 안에서 움직일 때만 재생한다', () => {
  const f = fixture(); f.controller.begin('ball', p(0)); f.controller.move(p(20, 0, 32))
  f.controller.move(p(100, 0, 48), { inside: false }); f.advance(200)
  assert.equal(f.players.get('ball').volume, 0)
  f.controller.move(p(5, 0, 64)); assert.equal(f.players.get('ball').volume, 0)
  f.controller.move(p(15, 0, 80)); assert.ok(f.players.get('ball').volume > 0)
})

test('고빈도 펜 샘플에도 오디오 호출은 프레임당 한 번으로 제한한다', () => {
  const f = fixture(); f.controller.begin('ball', p(0, 0, 0))
  const before = f.events.length
  for (let i = 1; i <= 1000; i++) f.controller.move(p(i, 0, i))
  assert.equal(f.events.slice(before).filter(e => e[0] === 'volume').length, 1)
  assert.equal(f.events.filter(e => e[0] === 'play').length, 1)
})

test('로딩·오디오 실패가 필기를 막지 않고 준비되면 다음 이동 때 재생한다', () => {
  const f = fixture(); f.players.get('ball').isLoaded = false
  f.controller.begin('ball', p(0)); f.controller.move(p(30, 0, 32)); f.advance(40)
  assert.equal(f.events.some(e => e[0] === 'play'), false)
  f.players.get('ball').isLoaded = true; f.controller.move(p(60, 0, 48)); f.advance(40)
  assert.equal(f.events.filter(e => e[0] === 'play').length, 1)
  f.players.get('ball').play = () => { throw Error('audio') }
  f.controller.stop(); f.controller.begin('ball', p(0))
  assert.doesNotThrow(() => f.controller.move(p(20, 0, 32)))
})

test('로딩 중 펜을 떼거나 정지한 뒤 준비되어도 뒤늦게 재생하지 않는다', () => {
  for (const end of [false, true]) {
    const f = fixture(); f.players.get('ball').isLoaded = false
    f.controller.begin('ball', p(0)); f.controller.move(p(30, 0, 32))
    if (end) f.controller.end()
    else f.advance(100)
    f.players.get('ball').isLoaded = true; f.advance(300)
    assert.equal(f.events.some(e => e[0] === 'play'), false)
    assert.equal(f.timers.size, 0)
  }
})

test('확정한 CC0 음원과 편집 이력 해시가 맞고 연필·마커 루프는 그대로다', () => {
  const base = new URL('../assets/audio/writing/', import.meta.url)
  const manifest = JSON.parse(readFileSync(new URL('provenance.json', base), 'utf8'))
  assert.deepEqual(manifest.sounds.map(s => s.file), ['pencil.wav', 'ball.wav', 'marker.wav', 'brush.wav'])
  const hash = data => createHash('sha256').update(data).digest('hex')
  for (const sound of manifest.sounds) {
    assert.equal(sound.license, 'CC0-1.0')
    const input = readFileSync(new URL(sound.inputFile, base)), wav = readFileSync(new URL(sound.file, base))
    assert.equal(hash(input), sound.inputSha256); assert.equal(hash(wav), sound.outputSha256)
    assert.equal(wav.readUInt16LE(22), 1); assert.equal(wav.readUInt32LE(24), 44100); assert.equal(wav.readUInt16LE(34), 16)
    if (sound.file === 'brush.wav') {
      assert.match(sound.inputFile, /soft-brush-single-stroke-soft-end/)
      assert.equal(sound.durationSeconds, 3.22)
      const samples = []
      for (let offset = 44; offset < wav.length; offset += 2) samples.push(wav.readInt16LE(offset))
      const rms = part => Math.sqrt(part.reduce((sum, value) => sum + value * value, 0) / part.length)
      const overall = rms(samples)
      assert.ok(rms(samples.slice(0, 2205)) > overall * 0.4, 'loop starts without a fade-in gap')
      assert.ok(rms(samples.slice(-2205)) > overall * 0.4, 'loop ends without a fade-out gap')
      const differences = samples.slice(1).map((value, index) => Math.abs(value - samples[index])).sort((a, b) => a - b)
      assert.ok(Math.abs(samples[0] - samples.at(-1)) <= differences[Math.floor(differences.length * 0.99)], 'loop jump stays within normal recorded sample changes')
    }
    else if (sound.file === 'ball.wav') assert.match(sound.inputFile, /soft-end-1\.54s/)
    else assert.deepEqual(wav, input)
  }
})

test('붓펜의 긴 획은 한 번 재생하고 캘리펜으로 바꾸면 볼펜음으로 전환한다', () => {
  const f = fixture()
  f.controller.begin('taperBrush', p(0, 0, 0))
  for (let i = 1; i <= 300; i++) { f.controller.move(p(i * 8, 0, i * 16)); f.advance(16) }
  assert.deepEqual(f.events.filter(e => e[0] === 'play'), [['play', 'brush']])
  f.controller.begin('calligraphy', p(0, 0, 0))
  assert.equal(f.players.get('brush').volume, 0)
  f.controller.move(p(20))
  assert.deepEqual(f.events.filter(e => e[0] === 'play'), [['play', 'brush'], ['play', 'ball']])
  f.controller.end({ cancelled: true })
  assert.equal(f.players.get('ball').volume, 0)
})

test('캘리펜·점선·둥근 점·잉크펜은 이동 때 볼펜음을 내고 취소하면 멈춘다', () => {
  for (const kind of ['calligraphy', 'dashed', 'dotted', 'glass']) {
    const f = fixture()
    f.controller.begin(kind, p(0, 0, 0))
    f.controller.move(p(20))
    assert.deepEqual(f.events.filter(e => e[0] === 'play'), [['play', 'ball']], kind)
    f.controller.end({ cancelled: true })
    assert.equal(f.players.get('ball').volume, 0, kind)
    assert.equal(f.timers.size, 0, kind)
  }
})
