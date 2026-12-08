import test from 'node:test'
import assert from 'node:assert/strict'
import { createIntroEffects } from '../src/shared/soundEffects/introEffectLifecycle.js'
import { createEffectController } from '../src/shared/soundEffects/effectController.js'
import { POP_LINES, LETTER_SLOTS } from '../src/shared/bootIntro.js'

function fixture() {
  const events = []
  const effects = createIntroEffects({ play: name => events.push(name), stop: () => events.push('stop'), popAt: POP_LINES.start, letterSlots: LETTER_SLOTS })
  return { effects, events }
}

test('등장 효과선에 팝이 한 번 울리고 D·I·O 쓰기와 쉼에 맞춰 필기음을 시작·중지한다', () => {
  const { effects, events } = fixture()
  effects.update(0)
  assert.deepEqual(events, [])
  effects.update(POP_LINES.start)
  effects.update(POP_LINES.start + 20)
  assert.deepEqual(events, ['intro-pop'])
  for (const [start, end] of LETTER_SLOTS) {
    effects.update(start)
    effects.update(start + 30)
    assert.equal(events.at(-1), 'intro-writing')
    effects.update(end)
    assert.equal(events.at(-1), 'stop')
  }
  assert.equal(events.filter(e => e === 'intro-writing').length, 3)
})

test('건너뛰기·언마운트 뒤에는 정지하고 이후 시계 콜백도 무시한다', () => {
  const { effects, events } = fixture()
  effects.update(LETTER_SLOTS[0][0])
  effects.cancel()
  const count = events.length
  effects.update(LETTER_SLOTS[1][0])
  assert.equal(events.length, count)
  assert.equal(events.at(-1), 'stop')
})

test('첫 프레임이 늦으면 지난 팝·글자 소리를 몰아서 재생하지 않는다', () => {
  const { effects, events } = fixture()
  effects.update(LETTER_SLOTS[1][0])
  assert.deepEqual(events, ['intro-writing'])
})

test('정지 전에 시작한 seek가 늦게 끝나도 필기음이 다시 켜지지 않는다', async () => {
  let finish, played = 0
  const controller = createEffectController({ createPlayer: () => ({ isLoaded: true, pause() {}, seekTo: () => new Promise(resolve => { finish = resolve }), play() { played++ }, remove() {} }) })
  const pending = controller.play('intro-writing')
  controller.pause()
  finish()
  assert.equal(await pending, false)
  assert.equal(played, 0)
})
