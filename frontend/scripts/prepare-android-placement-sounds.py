"""Append silence only to work around Android short-clip first-play silence."""
import hashlib
import json
import wave
from pathlib import Path

base = Path(__file__).resolve().parents[1] / 'assets/audio/effects'
target = base / 'android'
target.mkdir(exist_ok=True)
records = []
for name in ['sticker-place', 'photo-place', 'tape-place', 'paper-place',
             'button-click', 'intro-writing', 'intro-pop', 'page-turn',
             'page-add', 'save-complete', 'diary-open']:
    source = base / f'{name}.wav'
    with wave.open(str(source)) as wav:
        channels, width, rate, frames, _, _ = wav.getparams()
        pcm = wav.readframes(frames)
    length = round(1.1 * rate)
    assert frames < length
    padded = pcm + bytes((length - frames) * channels * width)
    output = target / source.name
    with wave.open(str(output), 'wb') as wav:
        wav.setparams((channels, width, rate, 0, 'NONE', 'not compressed'))
        wav.writeframes(padded)
    assert padded[:len(pcm)] == pcm and not any(padded[len(pcm):])
    records.append(dict(file=source.name, inputFile=f'../{source.name}',
        inputSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
        outputSha256=hashlib.sha256(output.read_bytes()).hexdigest(),
        audibleDurationSeconds=frames / rate, containerDurationSeconds=length / rate))
(target / 'provenance.json').write_text(json.dumps(dict(
    method='Append digital silence to 1.1s; original PCM prefix byte-identical; no onset delay or gain change',
    sourceProvenance='../provenance.json', license='CC0-1.0',
    reference='https://github.com/expo/expo/issues/42814', sounds=records), indent=2) + '\n', encoding='utf-8')
print(f'Prepared {len(records)} Android files: 1.1s each, original PCM unchanged, zero-only tail')
