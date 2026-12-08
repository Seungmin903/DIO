"""Preview only: extend a steady recorded brush texture with overlapping grains."""
import hashlib
import json
import wave
from pathlib import Path

import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import resample_poly

base = Path(__file__).resolve().parents[1] / 'assets/audio/previews/soft-brush'
source = base / 'sources/753283__vrymaa__paintbrush-hairbrush-soft-brush.wav'
with wave.open(str(source)) as wav:
    rate = wav.getframerate()
    assert wav.getnchannels() == 1 and wav.getsampwidth() == 2
    original = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').astype(float) / 32768
# Across the entire original, this 800ms interval has a low 50ms RMS variation.
start, end = 21.95, 22.75
texture = original[round(start * rate):round(end * rate)].copy()
texture = resample_poly(texture, 44100, rate)
rate = 44100
texture -= np.mean(texture)
target = np.sqrt(np.mean(texture ** 2))
envelope = np.sqrt(uniform_filter1d(texture ** 2, round(.08 * rate), mode='reflect') + 1e-15)
gain = uniform_filter1d(np.clip(target / envelope, .7, 1.4), round(.08 * rate), mode='reflect')
texture *= gain
# Actual recording samples, normal-speed forward playback, randomized grain offsets.
# No synthesized noise, reversed grains or pitch shifting.
rng = np.random.default_rng(753283)
length = rate * 8
grain_size = round(.24 * rate)
hop = grain_size // 4
window = np.hanning(grain_size)
output = np.zeros(length + grain_size * 2)
weights = np.zeros_like(output)
for position in range(0, len(output) - grain_size, hop):
    offset = int(rng.integers(0, len(texture) - grain_size))
    grain = texture[offset:offset + grain_size]
    output[position:position + grain_size] += grain * window
    weights[position:position + grain_size] += window
output /= np.maximum(weights, 1e-12)
output = output[grain_size:grain_size + length]
output *= target / np.sqrt(np.mean(output ** 2))
# Gently control slow swells while leaving the fine recorded texture intact.
envelope = np.sqrt(uniform_filter1d(output ** 2, round(.08 * rate), mode='reflect') + 1e-15)
output *= uniform_filter1d(np.clip(target / envelope, .7, 1.4), round(.08 * rate), mode='reflect')

def save(name, samples, fade_ms):
    samples = samples.copy()
    fade = round(fade_ms / 1000 * rate)
    ramp = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
    samples[:fade] *= ramp
    samples[-fade:] *= ramp[::-1]
    assert np.isfinite(samples).all() and np.max(np.abs(samples)) < 1
    pcm = np.round(samples * 32767).astype('<i2')
    assert pcm[0] == pcm[-1] == 0
    with wave.open(str(base / name), 'wb') as wav:
        wav.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        wav.writeframes(pcm.tobytes())

save('soft-brush-steady-source.wav', texture, 10)
save('soft-brush-steady-extended-8s.wav', output, 100)
levels = [20 * np.log10(np.sqrt(np.mean(output[i:i + 2205] ** 2)) + 1e-12)
          for i in range(0, length - 2205, 2205)]
assert max(levels) - min(levels) < 5
manifest = json.loads((base / 'provenance.json').read_text())
manifest.update(clipSeconds=[start, end], method='Forward recorded 240ms grains, randomized offsets, Hann overlap-add at 60ms hops; gentle 80ms envelope leveling',
    randomSeed=753283, synthesizedNoise=False, pitchShift=False, appConnected=False,
    outputDurationSeconds=8, middle50msRmsRangeDb=round(max(levels) - min(levels), 2),
    files={name: hashlib.sha256((base / name).read_bytes()).hexdigest()
           for name in ['soft-brush-steady-source.wav', 'soft-brush-steady-extended-8s.wav']})
for key in ['loopDurationSeconds', 'seamDeltaPcm', 'crossfadeMs', 'note', 'gain']:
    manifest.pop(key, None)
(base / 'steady-provenance.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'sourceSeconds': [start, end], 'durationSeconds': len(output) / rate,
    'rmsRangeDb': manifest['middle50msRmsRangeDb'], 'peak': float(np.max(np.abs(output))),
    'appConnected': False}))
