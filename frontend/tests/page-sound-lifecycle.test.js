import test from 'node:test'
import assert from 'node:assert/strict'
import { createPageAdditionEffect, deferOpeningEffect } from '../src/shared/soundEffects/pageEffectLifecycle.js'
const original = [{ id: 'first' }], added = [...original, { id: 'second' }]
test('속지 추가는 페이지 반영과 저장 성공을 모두 기다리고 한 번만 재생한다', () => {
  const effect = createPageAdditionEffect(); effect.begin(original)
  assert.equal(effect.update(original, 'saved'), false)
  assert.equal(effect.update(added, 'saving'), false)
  assert.equal(effect.update(added, 'saved'), true)
  assert.equal(effect.update(added, 'saved'), false)
})
test('추가·복제 요청이 없으면 원격 갱신이나 초기 로딩에도 소리가 없다', () => {
  assert.equal(createPageAdditionEffect().update(added, 'saved'), false)
})
test('실패·취소·화면 종료 뒤 나중에 저장되어도 소리가 없다', () => {
  for (const status of ['error', 'load-error', 'cancel']) {
    const effect = createPageAdditionEffect(); effect.begin(original)
    if (status === 'cancel') effect.cancel(); else effect.update(added, status)
    assert.equal(effect.update(added, 'saved'), false)
  }
})
test('여러 속지 중 일부만 추가되면 완료음을 내지 않는다', () => {
  const effect = createPageAdditionEffect(); effect.begin(original, 2)
  assert.equal(effect.update(added, 'saved'), false)
  assert.equal(effect.update([...added, { id: 'third' }], 'saved'), true)
})
test('열기 소리는 음원이 준비되면 한 번만 재생한다', async () => {
  let retry, requests = 0
  const stop = deferOpeningEffect(async name => { assert.equal(name, 'diary-open'); return ++requests === 2 }, { schedule: fn => { retry = fn; return 1 } })
  await Promise.resolve(); assert.equal(requests, 1)
  await retry(); assert.equal(requests, 2)
  stop()
})
test('다이어리를 닫거나 다른 다이어리를 고르면 열기 재시도를 취소한다', async () => {
  let retry, requests = 0, removed
  const stop = deferOpeningEffect(async () => { requests++; return false }, { schedule: fn => { retry = fn; return 7 }, cancel: id => { removed = id } })
  await Promise.resolve(); stop(); await retry()
  assert.equal(removed, 7); assert.equal(requests, 1)
})
test('지원되지 않는 오디오에서는 열기 재시도를 무한히 하지 않는다', async () => {
  let retry, requests = 0
  deferOpeningEffect(async () => { requests++; return false }, { schedule: fn => { retry = fn; return 1 }, attempts: 2 })
  await Promise.resolve(); await retry(); assert.equal(requests, 2)
})
