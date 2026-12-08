"""Copy approved pencil/marker loops and derive a sustain loop from approved pen.

Preview originals are preserved. Python + NumPy required.
"""
import hashlib
import json
import wave
from pathlib import Path
import numpy as np

audio = Path(__file__).resolve().parents[1] / 'assets/audio'
base = audio / 'writing'
base.mkdir(exist_ok=True)
records = []
inputs = [
    ('pencil', 'pencil/pencil-sustain-loop.wav', 'pencil/provenance.json'),
    ('ball', 'pen-stroke-selected/pen-stroke-extended-soft-end-1.54s.wav', 'pen-stroke-selected/extended-provenance.json'),
    ('marker', 'sharpie/sharpie-sustain-loop.wav', 'sharpie/provenance.json'),
    ('brush', 'soft-brush/soft-brush-single-stroke-soft-end.wav', 'soft-brush/soft-end-provenance.json'),
]
for name, relative, provenance in inputs:
    source = audio / 'previews' / relative
    details = json.loads((audio / 'previews' / provenance).read_text(encoding='utf-8'))
    data = source.read_bytes()
    expected = details.get('outputSha256') or (next(item['sha256'] for item in details['files'] if item['file'] == source.name) if isinstance(details['files'], list) else details['files'][source.name])
    assert hashlib.sha256(data).hexdigest() == expected
    with wave.open(str(source)) as wav:
        assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) == (1, 2, 44100)
        samples = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').astype(float) / 32767
    note = 'Approved seamless loop copied byte-for-byte'
    if name in ('ball', 'brush'):
        # 승인한 단일 획의 가운데만 되풀이한다. 시작·끝을 반복하여 슥-슥 박자가 생기는 것을 피한다.
        start, end = (0.30, 1.40) if name == 'ball' else (0.20, 3.50)
        samples = samples[round(start * 44100):round(end * 44100)].copy()
        overlap = round(0.08 * 44100)
        angle = np.linspace(0, np.pi / 2, overlap)
        samples[:overlap] = samples[-overlap:] * np.cos(angle) + samples[:overlap] * np.sin(angle)
        samples = samples[:-overlap]
        output = base / f'{name}.wav'
        with wave.open(str(output), 'wb') as wav:
            wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(44100)
            wav.writeframes(np.round(samples * 32767).astype('<i2').tobytes())
        note = 'Approved extended pen middle 0.30-1.40s; 80ms circular equal-power crossfade; onset/tail excluded'
        if name == 'brush':
            note = 'Approved soft-end brush middle 0.20-3.50s; 80ms circular equal-power crossfade; startup/fade and terminal kick excluded'
    else:
        (base / f'{name}.wav').write_bytes(data)
    assert np.max(np.abs(samples)) < 1
    pcm = np.round(samples * 32767).astype(np.int32)
    assert abs(pcm[0] - pcm[-1]) <= np.percentile(np.abs(np.diff(pcm)), 99)
    records.append(dict(file=f'{name}.wav', title=details['title'], author=details['author'],
        sourcePage=details['sourcePage'], license=details['license'], licenseUrl=details.get('licenseUrl', 'https://creativecommons.org/publicdomain/zero/1.0/'),
        inputFile=f'../previews/{relative}', inputSha256=hashlib.sha256(data).hexdigest(),
        sourceProvenance=f'../previews/{provenance}', editNote=note, durationSeconds=len(samples) / 44100,
        outputSha256=hashlib.sha256((base / f'{name}.wav').read_bytes()).hexdigest()))
(base / 'provenance.json').write_text(json.dumps({'sounds': records}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
for record in records: print(record['file'], record['durationSeconds'])
