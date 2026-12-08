"""Loop the approved 4.6-5.0s CC0 pen stroke for preview only.

Requires NumPy, SciPy and FFmpeg. Does not update app playback or app assets.
"""
import argparse
import hashlib
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.ndimage import uniform_filter1d

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--ffmpeg', default='ffmpeg')
args = parser.parse_args()
base = Path(__file__).resolve().parents[1] / 'assets/audio/previews/pen-stroke-selected'
selection = json.loads((base / 'provenance.json').read_text(encoding='utf-8'))
source = base / 'sources' / selection['originalFilename']
assert hashlib.sha256(source.read_bytes()).hexdigest() == selection['sourceSha256']
rate = 44100
data = subprocess.check_output([args.ffmpeg, '-v', 'error', '-i', str(source),
    '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
audio = np.frombuffer(data, dtype='<f4').astype(np.float64)
start, end = selection['selectionSeconds']
clip = audio[round(start * rate):round(end * rate)].copy()
# 확인용 파일의 앞뒤 페이드를 다시 반복하지 않고 원본 선택 구간을 연결한다.
# 앞의 약한 부분은 직전 획의 끝과 겹쳐 주기적인 무음 틈을 없앤다.
overlap = round(0.18 * rate)
angle = np.linspace(0, np.pi / 2, overlap)
clip[:overlap] = clip[-overlap:] * np.cos(angle) + clip[:overlap] * np.sin(angle)
loop = clip[:-overlap]
loop -= np.mean(loop)
target = 10 ** (-35 / 20)
loop *= target / np.sqrt(np.mean(loop ** 2))
# 원형 창으로 음량을 완만하게 맞춰 재생 경계에도 같은 처리가 적용되게 한다.
window = round(0.02 * rate)
envelope = np.sqrt(uniform_filter1d(loop ** 2, size=window, mode='wrap') + 1e-12)
gain = uniform_filter1d(np.clip(target / envelope, 0.5, 3), size=window, mode='wrap')
loop *= gain
loop = 0.06 * np.tanh(loop / 0.06)
loop -= np.mean(loop)
loop *= target / np.sqrt(np.mean(loop ** 2))
loop *= min(1, 0.1 / np.max(np.abs(loop)))

def save(name, samples):
    pcm = np.round(samples * 32767).astype('<i2')
    with wave.open(str(base / name), 'wb') as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(pcm.tobytes())
    return pcm

pcm = save('pen-stroke-sustain-loop.wav', loop)
preview = np.tile(loop, int(np.ceil(8 * rate / len(loop))))[:8 * rate].copy()
fade = round(0.04 * rate)
preview[:fade] *= np.linspace(0, 1, fade)
preview[-fade:] *= np.linspace(1, 0, fade)
preview_pcm = save('pen-stroke-sustain-preview-8s.wav', preview)
window = round(0.02 * rate)
levels = [20 * np.log10(np.sqrt(np.mean(loop[i:i + window] ** 2)) + 1e-12)
    for i in range(0, len(loop) - window + 1, window)]
seam = abs(int(pcm[0]) - int(pcm[-1]))
assert min(levels) > -42, 'Quiet gap'
assert max(levels) - min(levels) < 6, 'Excessive recurring volume swell'
assert np.max(np.abs(pcm.astype(np.int32))) < 32767, 'Clipping'
assert seam <= np.percentile(np.abs(np.diff(pcm.astype(np.int32))), 99), 'Loop seam'
assert len(preview_pcm) == 8 * rate and preview_pcm[0] == preview_pcm[-1] == 0
manifest = {
    **{key: selection[key] for key in ['title', 'author', 'sourcePage', 'license', 'licenseUrl', 'originalFilename', 'sourceSha256', 'selectionSeconds']},
    'crossfadeMs': 180, 'crossfade': 'circular equal-power', 'envelopeWindowMs': 20,
    'envelopeGainRange': [0.5, 3], 'softPeakControl': '0.06 * tanh(sample / 0.06)',
    'targetRmsDbfs': -35, 'peakCeiling': 0.1,
    'filtersApplied': False, 'speedChanged': False, 'additionalSources': False,
    'sampleRate': rate, 'channels': 1, 'bitDepth': 16,
    'loopDurationSeconds': len(loop) / rate, 'previewDurationSeconds': 8,
    'minimum20msRmsDbfs': round(min(levels), 2), 'maximum20msRmsDbfs': round(max(levels), 2),
    'seamDeltaPcm': seam, 'appConnected': False,
    'files': {name: hashlib.sha256((base / name).read_bytes()).hexdigest()
        for name in ['pen-stroke-sustain-loop.wav', 'pen-stroke-sustain-preview-8s.wav']},
}
(base / 'loop-provenance.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({key: manifest[key] for key in ['loopDurationSeconds', 'minimum20msRmsDbfs', 'maximum20msRmsDbfs', 'seamDeltaPcm']}, indent=2))
