import test from 'node:test'
import assert from 'node:assert/strict'
import { createEraserController } from '../src/shared/soundEffects/eraserController.js'

function fixture() {
  let timeout = null, allowed = true
  const events = [], player = { isLoaded: true, play() { events.push('play') }, pause() { events.push('pause') }, remove() { events.push('remove') } }
  const controller = createEraserController({ createPlayer: () => player, canPlay: () => allowed,
    schedule(fn, ms) { timeout = { fn, ms }; return timeout }, cancel(id) { if (id === timeout) timeout = null } })
  controller.prepare()
  return { controller, player, events, get timeout() { return timeout }, allow(value) { allowed = value } }
}

test('실제 삭제 신호만 재생하고 지속 입력은 같은 플레이어를 재사용한다', () => {
  const f = fixture()
  assert.equal(f.player.volume, 1)
  assert.equal(f.player.loop, true)
  f.controller.update(false)
  assert.deepEqual(f.events, [])
  for (let i = 0; i < 100; i++) f.controller.update(true)
  assert.deepEqual(f.events, ['play'])
  assert.equal(f.timeout.ms, 60)
  f.controller.update(false)
  assert.deepEqual(f.events, ['play', 'pause'])
  assert.equal(f.timeout, null)
})

test('입력이 끊기면 60ms 내 정지하고 손 떼기·취소는 즉시 정지한다', () => {
  const f = fixture()
  f.controller.update(true)
  f.timeout.fn()
  assert.deepEqual(f.events, ['play', 'pause'])
  f.controller.update(true)
  f.controller.stop()
  assert.deepEqual(f.events, ['play', 'pause', 'play', 'pause'])
  assert.equal(f.timeout, null)
})

test('늦은 로딩에 지연 재생하지 않고 비활성·해제 시 소리와 타이머를 정리한다', () => {
  const f = fixture()
  f.player.isLoaded = false
  f.controller.update(true)
  f.player.isLoaded = true
  assert.deepEqual(f.events, [])
  assert.equal(f.timeout, null)
  f.controller.update(true)
  f.allow(false); f.controller.update(true)
  assert.deepEqual(f.events, ['play', 'pause'])
  f.allow(true); f.controller.update(true); f.controller.release(); f.controller.update(true)
  assert.deepEqual(f.events, ['play', 'pause', 'play', 'pause', 'remove'])
  assert.equal(f.timeout, null)
})

test('오디오 실패는 지우기를 방해하지 않는다', () => {
  const f = fixture()
  f.player.play = () => { throw Error('audio') }
  assert.doesNotThrow(() => f.controller.update(true))
  assert.equal(f.timeout, null)
})
