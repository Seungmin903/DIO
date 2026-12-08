import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const base = new URL('../assets/audio/effects/android/', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('provenance.json', base), 'utf8'))
test('Android용은 기존 부착음과 나머지 7종을 포함한 11개이며 지우개는 제외한다', () => {
  assert.deepEqual(manifest.sounds.map(s => s.file).sort(), ['sticker-place', 'photo-place', 'tape-place', 'paper-place', 'button-click', 'intro-writing', 'intro-pop', 'page-turn', 'page-add', 'save-complete', 'diary-open'].map(name => `${name}.wav`).sort())
})
for (const sound of manifest.sounds) {
  test(`${sound.file}: Android 파일은 1.1초이고 원래 소리는 바이트 그대로이며 뒤에만 무음이 있다`, () => {
    const original = readFileSync(new URL(sound.inputFile, base))
    const padded = readFileSync(new URL(sound.file, base))
    const hash = data => createHash('sha256').update(data).digest('hex')
    assert.equal(hash(original), sound.inputSha256)
    assert.equal(hash(padded), sound.outputSha256)
    assert.equal(padded.readUInt16LE(22), original.readUInt16LE(22))
    assert.equal(padded.readUInt32LE(24), original.readUInt32LE(24))
    assert.equal(padded.readUInt16LE(34), original.readUInt16LE(34))
    assert.equal((padded.length - 44) / 88200, 1.1)
    assert.deepEqual(padded.subarray(44, original.length), original.subarray(44))
    assert.ok(padded.subarray(original.length).every(value => value === 0))
  })
}
