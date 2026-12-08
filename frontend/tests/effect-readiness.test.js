import test from 'node:test'
import assert from 'node:assert/strict'
import { createEffectController } from '../src/shared/soundEffects/effectController.js'

function fixture(options = {}) {
  let clock = 0, serial = 0, ready = false, allowed = true
  const timers = new Map(), events = []
  const player = { isLoaded: false, pause: () => events.push('pause'), seekTo: async () => events.push('seek'), play: () => events.push('play'), remove: () => events.push('remove') }
  const controller = createEffectController({ createPlayer: () => player, now: () => clock,
    canPlay: () => allowed, isReady: () => ready,
    schedule(fn, ms) { const id = ++serial; timers.set(id, { fn, at: clock + ms }); return id },
    cancel(id) { timers.delete(id) },
    ...options,
  })
  return { controller, player, events, timers, ready(value) { ready = value }, allow(value) { allowed = value },
    async advance(ms) {
      const until = clock + ms
      while (true) {
        const next = [...timers].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0]
        if (!next) break
        timers.delete(next[0]); clock = next[1].at; next[1].fn()
        for (let i = 0; i < 5; i++) await Promise.resolve()
      }
      clock = until
    },
  }
}

for (const name of ['sticker-place', 'photo-place', 'paper-place', 'tape-place']) {
  test(`${name}: first request waits for both audio configuration and asset loading`, async () => {
    const f = fixture()
    const pending = f.controller.play(name)
    assert.equal(await f.controller.play(name), false, 'duplicate request is not queued')
    f.player.isLoaded = true
    await f.advance(40)
    assert.deepEqual(f.events, [])
    f.ready(true)
    await f.advance(20)
    assert.equal(await pending, true)
    assert.deepEqual(f.events, ['pause', 'seek', 'play'])
    assert.equal(f.timers.size, 0)
  })
}

test('pending requests settle immediately on unmount, background or explicit stop', async () => {
  for (const operation of ['release', 'pause']) {
    const f = fixture(), pending = f.controller.play('sticker-place')
    f.controller[operation]()
    assert.equal(await pending, false)
    assert.equal(f.timers.size, 0)
    f.ready(true); f.player.isLoaded = true
    await f.advance(500)
    assert.equal(f.events.includes('play'), false)
  }
})

for (const name of ['sticker-place', 'photo-place', 'paper-place', 'tape-place']) {
  test(`${name}: cold local asset loads beyond 350ms and first playback does not seek`, async () => {
    const f = fixture({ firstPlayDirect: true, readyWaitMs: 1500 })
    f.player.seekTo = () => { throw Error('fresh WAV must not seek') }
    const pending = f.controller.play(name)
    await f.advance(600)
    assert.deepEqual(f.events, [])
    f.ready(true); f.player.isLoaded = true
    await f.advance(20)
    assert.equal(await pending, true)
    assert.deepEqual(f.events, ['play'])
    await f.advance(100)
    f.player.seekTo = async () => { f.events.push('seek') }
    assert.equal(await f.controller.play(name), true)
    assert.deepEqual(f.events, ['play', 'pause', 'seek', 'play'])
  })
}

test('cold asset requests are cancelled on exit and abandoned after 1500ms', async () => {
  for (const leave of [true, false]) {
    const f = fixture({ firstPlayDirect: true, readyWaitMs: 1500 })
    const pending = f.controller.play('sticker-place')
    await f.advance(500)
    if (leave) f.controller.release()
    else await f.advance(1000)
    assert.equal(await pending, false)
    f.ready(true); f.player.isLoaded = true
    await f.advance(1000)
    assert.equal(f.events.includes('play'), false)
    assert.equal(f.timers.size, 0)
  }
})

test('readiness times out at 350ms without delayed playback or preventing retry', async () => {
  const f = fixture(), pending = f.controller.play('photo-place')
  await f.advance(350)
  assert.equal(await pending, false)
  assert.equal(f.timers.size, 0)
  f.ready(true); f.player.isLoaded = true
  assert.equal(await f.controller.play('photo-place'), true)
})

test('cancellation also settles a stuck seek and never plays after late resolution', async () => {
  const f = fixture()
  f.ready(true); f.player.isLoaded = true
  let finish
  f.player.seekTo = () => new Promise(resolve => { finish = resolve })
  const pending = f.controller.play('photo-place')
  f.controller.release()
  assert.equal(await pending, false)
  finish()
  await f.advance(500)
  assert.equal(f.events.includes('play'), false)
  assert.equal(f.timers.size, 0)
})

test('background/accessibility restriction during readiness discards the request', async () => {
  const f = fixture(), pending = f.controller.play('photo-place')
  f.allow(false); f.ready(true); f.player.isLoaded = true
  await f.advance(20)
  assert.equal(await pending, false)
  assert.equal(f.events.includes('play'), false)
})

test('a stuck native seek times out and releases the busy guard for the next request', async () => {
  const f = fixture()
  f.ready(true); f.player.isLoaded = true
  f.player.seekTo = () => new Promise(() => {})
  const pending = f.controller.play('sticker-place')
  await f.advance(350)
  assert.equal(await pending, false)
  assert.equal(f.timers.size, 0)
  f.player.seekTo = async () => {}
  assert.equal(await f.controller.play('sticker-place'), true)
})
