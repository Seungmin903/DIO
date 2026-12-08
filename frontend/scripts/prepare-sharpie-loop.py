"""Prepare preview-only sustained Sharpie audio from the user's CC0 original.

Requires Python, NumPy, SciPy and FFmpeg. Existing app effects are not modified.
"""
import argparse
import hashlib
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfiltfilt

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--ffmpeg', default='ffmpeg')
args = parser.parse_args()
base = Path(__file__).resolve().parents[1] / 'assets/audio/previews/sharpie'
source = base / 'sources/850820__sadiquecat__sharpie-straight-lines.wav'
rate = 44100
data = subprocess.check_output([args.ffmpeg, '-v', 'error', '-i', str(source),
    '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
audio = np.frombuffer(data, dtype='<f4').astype(np.float64)
audio = sosfiltfilt(butter(2, [180, 5500], fs=rate, btype='bandpass', output='sos'), audio)
# 큰 획의 가운데만 사용한다. 획 시작·끝의 부풀음과 펜을 떼는 소리는 제외한다.
clips = [[5.12, 5.46], [7.00, 7.46], [9.44, 9.90], [15.00, 15.33]]
overlap = round(0.08 * rate)
angle = np.linspace(0, np.pi / 2, overlap)
fade_out, fade_in = np.cos(angle), np.sin(angle)
target = 10 ** (-35 / 20)
parts = []
for start, end in clips:
    part = audio[round(start * rate):round(end * rate)].copy()
    part *= target / np.sqrt(np.mean(part ** 2))
    # 같은 획 안의 큰 음량 차이를 완만하게 줄여 슥-슥 박자가 생기지 않게 한다.
    envelope = np.sqrt(uniform_filter1d(part ** 2, size=round(0.05 * rate), mode='reflect') + 1e-12)
    gain = uniform_filter1d(np.clip(target / envelope, 0.5, 2), size=round(0.05 * rate), mode='reflect')
    parts.append(part * gain)
loop = parts[0]
for part in parts[1:]:
    join = loop[-overlap:] * fade_out + part[:overlap] * fade_in
    loop = np.concatenate([loop[:-overlap], join, part[overlap:]])
loop[:overlap] = loop[-overlap:] * fade_out + loop[:overlap] * fade_in
loop = loop[:-overlap]
loop -= np.mean(loop)
loop *= target / np.sqrt(np.mean(loop ** 2))
loop *= min(1, 0.1 / np.max(np.abs(loop)))

def save(name, samples):
    pcm = np.round(np.clip(samples, -1, 1) * 32767).astype('<i2')
    with wave.open(str(base / name), 'wb') as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(rate)
        output.writeframes(pcm.tobytes())
    return pcm

pcm = save('sharpie-sustain-loop.wav', loop)
preview = np.tile(loop, int(np.ceil(8 * rate / len(loop))))[:8 * rate].copy()
fade = round(0.04 * rate)
preview[:fade] *= np.linspace(0, 1, fade)
preview[-fade:] *= np.linspace(1, 0, fade)
save('sharpie-sustain-preview-8s.wav', preview)
window = round(0.02 * rate)
levels = [20 * np.log10(np.sqrt(np.mean(loop[i:i + window] ** 2)) + 1e-12)
    for i in range(0, len(loop) - window + 1, window)]
seam = abs(int(pcm[0]) - int(pcm[-1]))
assert min(levels) > -42, 'Unexpected quiet gap'
assert max(levels) - min(levels) < 7, 'Excessive repeated volume swells'
assert np.max(np.abs(pcm.astype(np.int32))) < 32767, 'Clipping'
assert seam <= np.percentile(np.abs(np.diff(pcm.astype(np.int32))), 99), 'Loop seam'
manifest = {
    'title': 'Sharpie Straight lines', 'author': 'Sadiquecat',
    'sourcePage': 'https://freesound.org/people/Sadiquecat/sounds/850820/',
    'license': 'CC0-1.0', 'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'originalFilename': source.name, 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'clipsSeconds': clips, 'crossfadeMs': 80, 'crossfade': 'equal-power, including circular join',
    'bandpassHz': [180, 5500], 'envelopeWindowMs': 50, 'envelopeGainRange': [0.5, 2],
    'targetRmsDbfs': -35, 'peakCeiling': 0.1, 'sampleRate': rate, 'channels': 1, 'bitDepth': 16,
    'loopDurationSeconds': len(loop) / rate, 'previewDurationSeconds': 8,
    'minimum20msRmsDbfs': round(min(levels), 2), 'maximum20msRmsDbfs': round(max(levels), 2),
    'seamDeltaPcm': seam, 'appConnected': False,
    'files': {name: hashlib.sha256((base / name).read_bytes()).hexdigest()
        for name in ['sharpie-sustain-loop.wav', 'sharpie-sustain-preview-8s.wav']},
}
(base / 'provenance.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({key: manifest[key] for key in ['loopDurationSeconds', 'minimum20msRmsDbfs', 'maximum20msRmsDbfs', 'seamDeltaPcm']}, indent=2))
