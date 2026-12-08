"""Prepare preview-only audio from the selected CC0 Soft brush 8-10s interval."""
import hashlib
import json
import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np

frontend = Path(__file__).resolve().parents[1]
base = frontend / 'assets/audio/previews/soft-brush'
sources = base / 'sources'
sources.mkdir(parents=True, exist_ok=True)
original = Path('C:/Users/25key/Documents/wav_for_dio/753283__vrymaa__paintbrush-hairbrush-soft-brush.wav')
source = sources / original.name
shutil.copyfile(original, source)
ffmpeg = frontend / '.sound-effects-export/tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
rate = 44100
decoded = subprocess.check_output([str(ffmpeg), '-v', 'error', '-i', str(source),
    '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
selected = np.frombuffer(decoded, dtype='<f4').astype(float)[8 * rate:10 * rate].copy()
assert len(selected) == 2 * rate
# Preserve the recorded texture. Only reduce volume if louder than the existing previews.
gain = min(1.0, 10 ** (-35 / 20) / np.sqrt(np.mean(selected ** 2)))
selected *= gain

def save(name, samples):
    assert np.isfinite(samples).all() and np.max(np.abs(samples)) < 1
    with wave.open(str(base / name), 'wb') as output:
        output.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        output.writeframes(np.round(samples * 32767).astype('<i2').tobytes())

clip = selected.copy()
fade = round(.01 * rate)
clip[:fade] *= np.linspace(0, 1, fade)
clip[-fade:] *= np.linspace(1, 0, fade)
save('soft-brush-8-10s.wav', clip)
# Circular linear crossfade avoids the boost of an equal-power join for correlated noise.
overlap = round(.12 * rate)
blend = np.linspace(0, 1, overlap)
loop = selected[:-overlap].copy()
loop[:overlap] = selected[-overlap:] * (1 - blend) + selected[:overlap] * blend
save('soft-brush-loop.wav', loop)
preview = np.tile(loop, int(np.ceil(8 * rate / len(loop))))[:8 * rate].copy()
fade = round(.04 * rate)
preview[:fade] *= np.linspace(0, 1, fade)
preview[-fade:] *= np.linspace(1, 0, fade)
save('soft-brush-preview-8s.wav', preview)
pcm = np.round(loop * 32767).astype(np.int32)
seam = abs(int(pcm[0]) - int(pcm[-1]))
assert seam <= max(2, np.percentile(np.abs(np.diff(pcm)), 99))
files = ['soft-brush-8-10s.wav', 'soft-brush-loop.wav', 'soft-brush-preview-8s.wav']
manifest = dict(title='Paintbrush Hairbrush - Soft brush', author='Vrymaa',
    sourcePage='https://freesound.org/people/Vrymaa/sounds/753283/',
    license='CC0-1.0', licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',
    sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
    clipSeconds=[8, 10], gain=gain, crossfadeMs=120,
    note='Original recording only; no synthesis, time stretching, equalization or silence removal.',
    loopDurationSeconds=len(loop) / rate, seamDeltaPcm=seam, appConnected=False,
    files={name: hashlib.sha256((base / name).read_bytes()).hexdigest() for name in files})
assert source.read_bytes() == original.read_bytes()
(base / 'provenance.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print(json.dumps(manifest, indent=2))
