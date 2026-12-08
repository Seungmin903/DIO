"""Preview only: use a longer original eraser stroke without adding silence."""
import hashlib
import json
import wave
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly

audio = Path(__file__).resolve().parents[1] / 'assets/audio'
base = audio / 'previews/eraser'
base.mkdir(parents=True, exist_ok=True)
app = audio / 'eraser/eraser.wav'
app_hash = hashlib.sha256(app.read_bytes()).hexdigest()
source = audio / 'eraser/sources/46627__123jorre456__erasing-with-eraser-on-paper.wav'
source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
with wave.open(str(source)) as wav:
    original_rate = wav.getframerate()
    assert wav.getnchannels() == 2 and wav.getsampwidth() == 2
    original = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').reshape(-1, 2).astype(float) / 32768
start, end = .5, 2.0
samples = resample_poly(original[round(start * original_rate):round(end * original_rate)], 147, 160, axis=0) * 1.1
rate = 44100

def save(name, data, fade_ms=0):
    data = data.copy()
    if fade_ms:
        fade = round(fade_ms / 1000 * rate)
        ramp = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
        data[:fade] *= ramp[:, None]
        data[-fade:] *= ramp[::-1, None]
    assert np.isfinite(data).all() and np.max(np.abs(data)) < 1
    with wave.open(str(base / name), 'wb') as wav:
        wav.setparams((2, 2, rate, 0, 'NONE', 'not compressed'))
        wav.writeframes(np.round(data * 32768).astype('<i2').tobytes())

save('eraser-long-stroke-1.5s.wav', samples, 15)
# Only overlap the join; do not synthesize, stretch, normalize or append silence.
overlap = round(.05 * rate)
ramp = np.linspace(0, 1, overlap)[:, None]
loop = samples[:-overlap].copy()
loop[:overlap] = samples[-overlap:] * (1 - ramp) + samples[:overlap] * ramp
save('eraser-long-loop-1.45s.wav', loop)
preview = np.tile(loop, (int(np.ceil(6 * rate / len(loop))), 1))[:6 * rate]
save('eraser-long-preview-6s.wav', preview, 40)
pcm = np.round(loop * 32768).astype(np.int32)
seam = np.abs(pcm[0] - pcm[-1])
assert np.all(seam <= np.percentile(np.abs(np.diff(pcm, axis=0)), 99, axis=0))
window = round(.05 * rate)
levels = [20 * np.log10(np.sqrt(np.mean(loop[i:i + window] ** 2)) + 1e-12) for i in range(0, len(loop) - window + 1, window)]
assert max(levels) - min(levels) < 12
details = json.loads((audio / 'eraser/provenance.json').read_text(encoding='utf-8'))
files = ['eraser-long-stroke-1.5s.wav', 'eraser-long-loop-1.45s.wav', 'eraser-long-preview-6s.wav']
manifest = {key: details[key] for key in ['title', 'author', 'sourcePage', 'license', 'licenseUrl']}
manifest.update(inputFile='../../eraser/sources/' + source.name, inputSha256=source_hash,
    selectionSeconds=[start, end], gain=1.1, crossfadeMs=50,
    method='Longer original recording, stereo resampling, same 1.1 gain as current app; circular linear crossfade only for loop; no appended silence or synthesis',
    appConnected=False, minimum50msRmsDbfs=round(min(levels), 2), maximum50msRmsDbfs=round(max(levels), 2),
    files={name: hashlib.sha256((base / name).read_bytes()).hexdigest() for name in files})
(base / 'provenance.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
assert hashlib.sha256(app.read_bytes()).hexdigest() == app_hash
assert hashlib.sha256(source.read_bytes()).hexdigest() == source_hash
print(json.dumps(dict(strokeSeconds=len(samples) / rate, loopSeconds=len(loop) / rate,
    previewSeconds=len(preview) / rate, rmsRangeDb=round(max(levels) - min(levels), 2),
    seamDeltaPcm=seam.tolist(), appUnchanged=True)))
