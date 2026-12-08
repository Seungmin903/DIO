"""Create a preview-only CC0 highlighter loop; does not modify app effects.

Requires Python, NumPy, SciPy and FFmpeg. Run from any directory with --ffmpeg.
"""
import argparse
import hashlib
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfiltfilt

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--ffmpeg', default='ffmpeg')
args = parser.parse_args()
base = Path(__file__).resolve().parents[1] / 'assets/audio/previews/highlighter'
source = base / 'sources/461809__15gpanskazaceksamuel__1_highlighter.wav'
rate = 44100
decoded = subprocess.check_output([args.ffmpeg, '-v', 'error', '-i', str(source),
    '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
audio = np.frombuffer(decoded, dtype='<f4').astype(np.float64)
# 날카로운 고역을 줄이고, 펜이 닿고 떨어질 때의 강한 접촉음은 구간 선택으로 뺀다.
audio = sosfiltfilt(butter(2, [180, 5000], fs=rate, btype='bandpass', output='sos'), audio)
clips = [[0.82, 1.36], [2.90, 3.40], [0.96, 1.35], [3.08, 3.43]]
overlap = round(0.08 * rate)
angle = np.linspace(0, np.pi / 2, overlap)
fade_out, fade_in = np.cos(angle), np.sin(angle)
parts = []
for start, end in clips:
    part = audio[round(start * rate):round(end * rate)].copy()
    rms = np.sqrt(np.mean(part ** 2))
    part *= 10 ** (-34 / 20) / rms
    parts.append(part)
loop = parts[0]
for part in parts[1:]:
    join = loop[-overlap:] * fade_out + part[:overlap] * fade_in
    loop = np.concatenate([loop[:-overlap], join, part[overlap:]])
# 마지막 구간과 첫 구간도 같은 80ms 크로스페이드로 연결한다.
loop[:overlap] = loop[-overlap:] * fade_out + loop[:overlap] * fade_in
loop = loop[:-overlap]
# 펜이 잠깐 멈춘 작은 틈은 같은 녹음의 시간차 레이어로 채운다.
loop = loop + 0.4 * np.roll(loop, round(0.37 * rate))
loop -= np.mean(loop)
loop *= 10 ** (-35 / 20) / np.sqrt(np.mean(loop ** 2))
loop *= min(1, 0.1 / np.max(np.abs(loop)))

def save(name, samples):
    pcm = np.round(np.clip(samples, -1, 1) * 32767).astype('<i2')
    with wave.open(str(base / name), 'wb') as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(pcm.tobytes())
    return pcm

pcm = save('highlighter-loop.wav', loop)
preview = np.tile(loop, int(np.ceil(8 * rate / len(loop))))[:8 * rate].copy()
fade = round(0.04 * rate)
preview[:fade] *= np.linspace(0, 1, fade)
preview[-fade:] *= np.linspace(1, 0, fade)
save('highlighter-preview-8s.wav', preview)

# 무음 틈·클리핑·루프 경계를 수치로 검증한다.
window = round(0.02 * rate)
levels = [20 * np.log10(np.sqrt(np.mean(loop[i:i + window] ** 2)) + 1e-12)
    for i in range(0, len(loop) - window + 1, window)]
seam = abs(int(pcm[0]) - int(pcm[-1]))
adjacent = np.abs(np.diff(pcm.astype(np.int32)))
assert min(levels) > -45, 'Unexpected quiet gap'
assert np.max(np.abs(pcm.astype(np.int32))) < 32767, 'Clipping'
assert seam <= np.percentile(adjacent, 99), 'Loop seam exceeds ordinary sample changes'
assert len(preview) == 8 * rate
manifest = {
    'title': '1_Highlighter.wav', 'author': '15GPanskaZacekSamuel',
    'sourcePage': 'https://freesound.org/people/15GPanskaZacekSamuel/sounds/461809/',
    'license': 'CC0-1.0', 'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'originalFilename': source.name, 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'clipsSeconds': clips, 'crossfadeMs': 80, 'crossfade': 'equal-power, including circular join',
    'sampleRate': rate, 'channels': 1, 'bitDepth': 16, 'bandpassHz': [180, 5000],
    'segmentTargetRmsDbfs': -34, 'peakCeiling': 0.1,
    'offsetLayer': {'offsetSeconds': 0.37, 'gain': 0.4}, 'outputTargetRmsDbfs': -35,
    'loopDurationSeconds': len(loop) / rate, 'previewDurationSeconds': 8,
    'minimum20msRmsDbfs': round(min(levels), 2), 'seamDeltaPcm': seam,
    'files': {name: hashlib.sha256((base / name).read_bytes()).hexdigest()
        for name in ['highlighter-loop.wav', 'highlighter-preview-8s.wav']},
    'appConnected': False,
}
(base / 'provenance.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({key: manifest[key] for key in ['loopDurationSeconds', 'previewDurationSeconds', 'minimum20msRmsDbfs', 'seamDeltaPcm']}, indent=2))
