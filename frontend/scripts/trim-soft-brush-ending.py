"""Remove the terminal transient from the four-second brush preview only."""
import hashlib
import json
import wave
from pathlib import Path
import numpy as np

base = Path(__file__).resolve().parents[1] / 'assets/audio/previews/soft-brush'
source = base / 'soft-brush-single-stroke-stretched-4s.wav'
with wave.open(str(source)) as wav:
    rate = wav.getframerate()
    assert wav.getnchannels() == 1 and wav.getsampwidth() == 2
    original = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').copy()
# The sharp terminal burst occurs around 3.86-3.94s; omit its lead-in as well.
output = original[:round(3.74 * rate)].astype(float)
fade = round(.12 * rate)
output[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
pcm = np.round(output).astype('<i2')
assert np.array_equal(pcm[:-fade], original[:len(pcm) - fade])
assert pcm[-1] == 0 and abs(int(pcm[-1]) - int(pcm[-2])) <= 1
assert np.max(np.abs(pcm.astype(np.int32))) < 32767
name = 'soft-brush-single-stroke-soft-end.wav'
with wave.open(str(base / name), 'wb') as wav:
    wav.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
    wav.writeframes(pcm.tobytes())
manifest = json.loads((base / 'stretched-provenance.json').read_text())
manifest.update(inputFile=source.name, inputSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
    edit='Keep 0-3.74s, apply 120ms cosine-squared fade; remove original end burst',
    appConnected=False, files=[dict(file=name, durationSeconds=len(pcm) / rate,
    sha256=hashlib.sha256((base / name).read_bytes()).hexdigest())])
(base / 'soft-end-provenance.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print(f'{name}: {len(pcm) / rate:.2f}s; prefix identical; tail zero; no clipping')
