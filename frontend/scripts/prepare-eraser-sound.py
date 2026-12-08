"""Reproduce the approved longer CC0 eraser loop without changing gain."""
import hashlib
import json
import shutil
import wave
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly

base = Path(__file__).resolve().parents[1] / 'assets/audio/eraser'
(base / 'sources').mkdir(parents=True, exist_ok=True)
original = Path('C:/Users/25key/Documents/wav_for_dio/46627__123jorre456__erasing-with-eraser-on-paper.wav')
source = base / 'sources' / original.name
shutil.copyfile(original, source)
with wave.open(str(source)) as wav:
    rate = wav.getframerate()
    assert wav.getnchannels() == 2 and wav.getsampwidth() == 2
    samples = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').reshape(-1, 2).astype(float) / 32768
start, end = .5, 2.0
samples = resample_poly(samples[round(start * rate):round(end * rate)], 147, 160, axis=0)
rate = 44100
gain = 1.10
samples *= gain
overlap = round(.05 * rate)
ramp = np.linspace(0, 1, overlap)[:, None]
loop = samples[:-overlap].copy()
loop[:overlap] = samples[-overlap:] * (1 - ramp) + samples[:overlap] * ramp
samples = loop
assert np.isfinite(samples).all() and np.max(np.abs(samples)) < 1
pcm = np.round(samples * 32768).astype('<i2')
assert np.all(np.abs(pcm[0].astype(int) - pcm[-1].astype(int)) <= np.percentile(np.abs(np.diff(pcm.astype(int), axis=0)), 99, axis=0))
with wave.open(str(base / 'eraser.wav'), 'wb') as wav:
    wav.setparams((2, 2, rate, 0, 'NONE', 'not compressed'))
    wav.writeframes(pcm.tobytes())
manifest = dict(title='erasing with eraser on paper.wav', author='123jorre456',
    sourcePage='https://freesound.org/people/123jorre456/sounds/46627/',
    license='CC0-1.0', licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',
    inputFile=f'sources/{source.name}', inputSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
    outputFile='eraser.wav', outputSha256=hashlib.sha256((base / 'eraser.wav').read_bytes()).hexdigest(),
    selectionSeconds=[start, end], durationSeconds=len(samples) / rate,
    gain=gain, channels=2, sampleRate=rate, bitDepth=16, crossfadeMs=50,
    approvedPreview='../previews/eraser/eraser-long-loop-1.45s.wav',
    edit='Approved 1.45s loop: original 0.5-2.0s, same 10 percent gain, 50ms circular linear crossfade; no normalization, compression or appended silence')
approved = base / manifest['approvedPreview']
assert (base / 'eraser.wav').read_bytes() == approved.read_bytes()
assert source.read_bytes() == original.read_bytes()
(base / 'provenance.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print(json.dumps(manifest, indent=2))
