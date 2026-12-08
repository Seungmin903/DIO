"""Preview only: stretch one brush stroke without repeating recorded segments."""
import hashlib
import json
import subprocess
import wave
from pathlib import Path
import numpy as np
from scipy.ndimage import uniform_filter1d

frontend = Path(__file__).resolve().parents[1]
base = frontend / 'assets/audio/previews/soft-brush'
source = base / 'sources/753283__vrymaa__paintbrush-hairbrush-soft-brush.wav'
ffmpeg = frontend / '.sound-effects-export/tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
rate = 44100
raw = subprocess.check_output([str(ffmpeg), '-v', 'error', '-i', str(source),
    '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
original = np.frombuffer(raw, dtype='<f4').astype(float)
start, end = 9.35, 10.55
stroke = original[round(start * rate):round(end * rate)].copy()
stroke -= stroke.mean()
target = np.sqrt(np.mean(stroke ** 2))

def level(samples):
    envelope = np.sqrt(uniform_filter1d(samples ** 2, round(.08 * rate), mode='reflect') + 1e-15)
    gain = uniform_filter1d(np.clip(target / envelope, .25, 4), round(.08 * rate), mode='reflect')
    return samples * gain

stroke = level(stroke)
records = []
for seconds in [4, 8]:
    tempo = (end - start) / seconds
    options = f'rubberband=tempo={tempo}:pitch=1:transients=smooth:detector=soft:phase=independent:window=long:smoothing=on'
    raw = subprocess.check_output([str(ffmpeg), '-v', 'error', '-f', 'f32le', '-ar', str(rate),
        '-ac', '1', '-i', '-', '-af', options, '-f', 'f32le', '-'], input=stroke.astype('<f4').tobytes())
    output = np.frombuffer(raw, dtype='<f4').astype(float).copy()
    assert len(output) > rate * (seconds - .2)
    output = level(output)
    output *= target / np.sqrt(np.mean(output ** 2))
    fade = round(.10 * rate)
    ramp = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
    output[:fade] *= ramp
    output[-fade:] *= ramp[::-1]
    assert np.isfinite(output).all() and np.max(np.abs(output)) < 1
    name = f'soft-brush-single-stroke-stretched-{seconds}s.wav'
    with wave.open(str(base / name), 'wb') as wav:
        wav.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        wav.writeframes(np.round(output * 32767).astype('<i2').tobytes())
    records.append(dict(file=name, durationSeconds=len(output) / rate, filter=options,
        sha256=hashlib.sha256((base / name).read_bytes()).hexdigest()))
manifest = dict(title='Paintbrush Hairbrush - Soft brush', sourcePage='https://freesound.org/people/Vrymaa/sounds/753283/', author='Vrymaa',
    license='CC0-1.0', sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
    selectionSeconds=[start, end], method='Rubber Band pitch-preserving time stretch of one original stroke; no repeated clips; 80ms envelope leveling; 100ms start/end fades',
    appConnected=False, files=records)
(base / 'stretched-provenance.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print(json.dumps(records, indent=2))
