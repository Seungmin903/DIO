import { existsSync } from 'node:fs'
if (existsSync(new URL('../assets/audio/effects/provenance.json', import.meta.url))) {
  throw new Error('CC0 effects are installed. Rebuild with scripts/prepare-editor-sounds.py; synthetic generation would overwrite the selected audio.')
}
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// 외부 샘플 없이 고정 시드 잡음과 사인파로 합성한다. 같은 명령으로 같은 WAV를 만든다.
const directory = fileURLToPath(new URL('../assets/audio/effects/', import.meta.url))
mkdirSync(directory, { recursive: true })
const rate = 44100
for (const [name, duration, seed] of [['page-turn', 0.28, 817], ['sticker-place', 0.12, 818], ['photo-place', 0.14, 819], ['tape-place', 0.20, 820], ['paper-place', 0.18, 821], ['save-complete', 0.32, 822], ['diary-open', 0.36, 823], ['page-add', 0.24, 824]]) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
  let random = seed, low = 0
  const count = Math.round(rate * duration)
  const wav = Buffer.alloc(44 + count * 2)
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(count * 2, 40)
  for (let i = 0; i < count; i++) {
    const t = i / rate, progress = i / (count - 1)
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    const noise = random / 2147483648 - 1
    low += 0.22 * (noise - low)
    const envelope = Math.sin(Math.PI * progress) ** 2
    const sample = name === 'save-complete'
      ? 0.18 * envelope * (Math.sin(2 * Math.PI * 660 * t) + 0.45 * Math.sin(2 * Math.PI * 990 * t))
      : name === 'tape-place' || name === 'paper-place' || name === 'diary-open' || name === 'page-add'
      ? (noise - low) * envelope * (name === 'tape-place' ? 0.16 : 0.10)
      : name === 'page-turn'
      ? (noise - low) * envelope * (0.12 + 0.08 * Math.sin(progress * Math.PI))
      : (0.22 * Math.sin(2 * Math.PI * (420 * t - 900 * t * t)) * Math.exp(-36 * t) + low * 0.18) * envelope
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), 44 + i * 2)
  }
  writeFileSync(`${directory}/${name}.wav`, wav)
}
