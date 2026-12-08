import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

test('긴 지우개 반복음은 승인 미리듣기와 동일하고 출처·음량 배율·루프 경계가 유지된다', () => {
  const base = new URL('../assets/audio/eraser/', import.meta.url)
  const m = JSON.parse(readFileSync(new URL('provenance.json', base), 'utf8'))
  const sha = data => createHash('sha256').update(data).digest('hex')
  assert.equal(m.license, 'CC0-1.0')
  assert.match(m.sourcePage, /123jorre456\/sounds\/46627/)
  assert.equal(m.gain, 1.10)
  assert.equal(sha(readFileSync(new URL(m.inputFile, base))), m.inputSha256)
  const wav = readFileSync(new URL(m.outputFile, base))
  assert.equal(sha(wav), m.outputSha256)
  assert.equal(wav.readUInt16LE(22), 2)
  assert.equal(wav.readUInt32LE(24), 44100)
  assert.equal(wav.readUInt16LE(34), 16)
  assert.equal((wav.length - 44) / (44100 * 4), 1.45)
  assert.deepEqual(wav, readFileSync(new URL(m.approvedPreview, base)))
  const samples = []
  for (let i = 44; i < wav.length; i += 4) samples.push(wav.readInt16LE(i))
  const changes = samples.slice(1).map((value, i) => Math.abs(value - samples[i])).sort((a, b) => a - b)
  assert.ok(Math.abs(samples[0] - samples.at(-1)) <= changes[Math.floor(changes.length * .99)])
  assert.ok(samples.slice(0, 2205).some(value => value !== 0))
  assert.ok(samples.slice(-2205).some(value => value !== 0))
})
