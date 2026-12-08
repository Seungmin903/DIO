import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createEffectController } from '../src/shared/soundEffects/effectController.js'

function fixture(extra = {}) {
  const events = [], players = []
  const controller = createEffectController({ createPlayer(name) {
    const player = { isLoaded: true, pause: () => events.push('pause'), seekTo: async n => events.push(`seek:${n}`), play: () => events.push(name), remove: () => events.push('remove') }
    players.push(player)
    return player
  }, ...extra })
  return { controller, events, players }
}
test('미리 로드할 때는 소리를 내지 않고 같은 플레이어를 재사용한다', async () => {
  let clock = 100
  const { controller, events, players } = fixture({ now: () => clock })
  controller.prepare('page-turn')
  assert.deepEqual(events, [])
  assert.equal(await controller.play('page-turn'), true)
  clock += 100
  assert.equal(await controller.play('page-turn'), true)
  assert.equal(players.length, 1)
  assert.deepEqual(events, ['pause', 'seek:0', 'page-turn', 'pause', 'seek:0', 'page-turn'])
})
test('빠른 연속 입력을 제한하고 다른 효과음은 재생한다', async () => {
  const { controller, events } = fixture({ now: () => 100 })
  assert.equal(await controller.play('page-turn'), true)
  assert.equal(await controller.play('page-turn'), false)
  assert.equal(await controller.play('sticker-place'), true)
  assert.equal(events.filter(e => e === 'page-turn').length, 1)
})

for (const name of ['page-turn', 'sticker-place', 'photo-place', 'tape-place', 'paper-place', 'save-complete', 'diary-open', 'page-add']) {
  test(`${name}: Android에서 재생이 끝나 isLoaded가 false여도 다시 재생한다`, async () => {
    let clock = 100
    const { controller, players, events } = fixture({ now: () => clock })
    assert.equal(await controller.play(name), true)
    // Expo Audio Android: STATE_ENDED의 getter는 false, 전체 상태는 true.
    players[0].isLoaded = false
    players[0].currentStatus = { isLoaded: true }
    for (let attempt = 0; attempt < 3; attempt++) {
      clock += 1000
      assert.equal(await controller.play(name), true)
    }
    assert.equal(players.length, 1)
    assert.equal(events.filter(event => event === name).length, 4)
    assert.equal(events.filter(event => event === 'seek:0').length, 4)
    // 실제 로딩 중인 상태는 완료 상태와 구분한다.
    players[0].currentStatus = { isLoaded: false }
    clock += 1000
    assert.equal(await controller.play(name), false)
    controller.release()
    assert.equal(await controller.play(name), false)
  })
}
test('화면이 비활성이거나 화면 읽기 중이면 재생하지 않는다', async () => {
  const { controller, players } = fixture({ canPlay: () => false })
  assert.equal(await controller.play('page-turn'), false)
  assert.equal(players.length, 0)
})
test('준비 대기 제한을 넘긴 음원은 건너뛰고 다음 입력 때 재생한다', async () => {
  const { controller, players } = fixture()
  controller.prepare('page-turn')
  players[0].isLoaded = false
  assert.equal(await controller.play('page-turn'), false)
  players[0].isLoaded = true
  assert.equal(await controller.play('page-turn'), true)
})
test('재생 실패는 편집 동작으로 전파하지 않는다', async () => {
  const { controller } = fixture({ createPlayer() { throw Error('no native module') } })
  assert.equal(await controller.play('page-turn'), false)
})
test('seek 대기 중 화면이 닫히면 재생하지 않고 자원을 해제한다', async () => {
  let finish
  const { controller, players, events } = fixture()
  controller.prepare('page-turn')
  players[0].seekTo = () => new Promise(resolve => { finish = resolve })
  const pending = controller.play('page-turn')
  controller.release()
  finish()
  assert.equal(await pending, false)
  assert.equal(events.includes('page-turn'), false)
  assert.equal(events.includes('remove'), true)
  assert.equal(await controller.play('page-turn'), false)
})
test('백그라운드 전환 시 재생을 멈춘다', async () => {
  const { controller, events } = fixture()
  await controller.play('page-turn')
  controller.pause()
  assert.equal(events.at(-1), 'pause')
})
for (const [name, duration] of [['button-click', 0.123], ['intro-pop', 0.353], ['intro-writing', 0.24], ['page-turn', 0.36], ['sticker-place', 0.26], ['photo-place', 0.31], ['tape-place', 0.37], ['paper-place', 0.157], ['save-complete', 0.418], ['diary-open', 0.58], ['page-add', 0.36]]) {
  test(`${name}: 짧은 mono PCM WAV이며 시작과 끝에 클릭 잡음이 없다`, () => {
    const wav = readFileSync(new URL(`../assets/audio/effects/${name}.wav`, import.meta.url))
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.readUInt16LE(22), 1)
    assert.equal(wav.readUInt32LE(24), 44100)
    assert.equal(wav.readUInt16LE(34), 16)
    assert.ok(Math.abs((wav.length - 44) / 88200 - duration) <= 1 / 44100, 'Duration must match within one PCM sample')
    assert.equal(wav.readInt16LE(44), 0)
    assert.equal(wav.readInt16LE(wav.length - 2), 0)
    let peak = 0
    for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)))
    assert.ok(peak > 100 && peak < 16000)
  })
}

test('seek 대기 중 연속 요청을 겹쳐 실행하지 않는다', async () => {
  let finish
  const { controller, players, events } = fixture()
  controller.prepare('sticker-place')
  players[0].seekTo = () => new Promise(resolve => { finish = resolve })
  const pending = controller.play('sticker-place')
  assert.equal(await controller.play('sticker-place'), false)
  finish()
  assert.equal(await pending, true)
  assert.equal(events.filter(event => event === 'sticker-place').length, 1)
})
test('seek 중 백그라운드로 이동하면 재생하지 않는다', async () => {
  let allowed = true, finish
  const { controller, players } = fixture({ canPlay: () => allowed })
  controller.prepare('page-turn')
  players[0].seekTo = () => new Promise(resolve => { finish = resolve })
  const pending = controller.play('page-turn')
  allowed = false
  finish()
  assert.equal(await pending, false)
})

test('선택한 CC0 음원 11개는 출처와 입력·출력 해시가 모두 일치한다', () => {
  const base = new URL('../assets/audio/effects/', import.meta.url)
  const manifest = JSON.parse(readFileSync(new URL('provenance.json', base), 'utf8'))
  assert.equal(manifest.sounds.length, 11)
  assert.equal(new Set(manifest.sounds.map(sound => sound.file)).size, 11)
  const hash = url => createHash('sha256').update(readFileSync(url)).digest('hex')
  for (const sound of manifest.sounds) {
    assert.equal(sound.license, 'CC0-1.0')
    assert.match(sound.sourcePage, /^https:\/\/freesound.org\/people\//)
    assert.ok(sound.author && sound.editNote)
    assert.equal(sound.sourceKind, 'Freesound original download supplied by user')
    assert.equal(sound.inputFile, `sources/${sound.originalFilename}`)
    assert.match(sound.originalFilename, /^\d+__/)
    assert.ok(!sound.downloadUrl?.includes('/previews/'))
    assert.equal(hash(new URL(sound.inputFile, base)), sound.inputSha256)
    assert.equal(hash(new URL(sound.file, base)), sound.outputSha256)
  }
  assert.match(readFileSync(new URL('CC0-1.0.txt', base), 'utf8'), /CC0|Universal|CREATIVE COMMONS/i)
})
