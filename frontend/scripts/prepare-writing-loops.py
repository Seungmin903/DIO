"""Prepare preview-only pencil and pen loops from user-supplied CC0 originals.

Requires NumPy, SciPy and FFmpeg. No app assets or playback code are changed.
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
rate = 44100
root = Path(__file__).resolve().parents[1] / 'assets/audio/previews'
settings = [
    dict(name='pencil', filename='809937__trtlet__pencil-stroke-slow-soft.wav',
        title='Pencil stroke slow soft', author='Trtle.T', soundId=809937,
        clips=[[7.28, 8.70], [9.06, 9.62], [10.66, 11.16]], overlapMs=80, lowpassHz=6500, rmsDbfs=-36),
    dict(name='pen', filename='796145__afterdarkanimation__pen-on-paper.wav',
        title='Pen on Paper', author='AfterDarkAnimation', soundId=796145,
        clips=[[3.70, 3.94], [5.42, 5.60], [8.92, 9.10], [12.28, 12.48]], overlapMs=40, lowpassHz=5000, rmsDbfs=-37),
]

for config in settings:
    name = config['name']
    base = root / name
    source = base / 'sources' / config['filename']
    data = subprocess.check_output([args.ffmpeg, '-v', 'error', '-i', str(source),
        '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
    audio = np.frombuffer(data, dtype='<f4').astype(np.float64)
    audio = sosfiltfilt(butter(2, [180, config['lowpassHz']], fs=rate, btype='bandpass', output='sos'), audio)
    overlap = round(config['overlapMs'] * rate / 1000)
    angle = np.linspace(0, np.pi / 2, overlap)
    fade_out, fade_in = np.cos(angle), np.sin(angle)
    target = 10 ** (config['rmsDbfs'] / 20)
    parts = []
    for start, end in config['clips']:
        part = audio[round(start * rate):round(end * rate)].copy()
        part *= target / np.sqrt(np.mean(part ** 2))
        # 획 가운데의 질감을 유지하며 불규칙한 음량 차이를 완만하게 줄인다.
        window = round(0.04 * rate)
        envelope = np.sqrt(uniform_filter1d(part ** 2, size=window, mode='reflect') + 1e-12)
        gain = uniform_filter1d(np.clip(target / envelope, 0.4, 3), size=window, mode='reflect')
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

    def save(filename, samples):
        pcm = np.round(np.clip(samples, -1, 1) * 32767).astype('<i2')
        with wave.open(str(base / filename), 'wb') as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(rate)
            wav.writeframes(pcm.tobytes())
        return pcm

    loop_name = f'{name}-sustain-loop.wav'
    preview_name = f'{name}-sustain-preview-8s.wav'
    pcm = save(loop_name, loop)
    preview = np.tile(loop, int(np.ceil(8 * rate / len(loop))))[:8 * rate].copy()
    fade = round(0.04 * rate)
    preview[:fade] *= np.linspace(0, 1, fade)
    preview[-fade:] *= np.linspace(1, 0, fade)
    save(preview_name, preview)
    window = round(0.02 * rate)
    levels = [20 * np.log10(np.sqrt(np.mean(loop[i:i + window] ** 2)) + 1e-12)
        for i in range(0, len(loop) - window + 1, window)]
    seam = abs(int(pcm[0]) - int(pcm[-1]))
    assert min(levels) > -44, 'Unexpected quiet gap: ' + name
    assert max(levels) - min(levels) < 7, 'Excessive volume swells: ' + name
    assert np.max(np.abs(pcm.astype(np.int32))) < 32767, 'Clipping'
    assert seam <= np.percentile(np.abs(np.diff(pcm.astype(np.int32))), 99), 'Loop seam: ' + name
    assert len(preview) == 8 * rate
    manifest = {
        'title': config['title'], 'author': config['author'],
        'sourcePage': f"https://freesound.org/people/{config['author']}/sounds/{config['soundId']}/",
        'license': 'CC0-1.0', 'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
        'originalFilename': source.name, 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'clipsSeconds': config['clips'], 'crossfadeMs': config['overlapMs'],
        'crossfade': 'equal-power, including circular join', 'bandpassHz': [180, config['lowpassHz']],
        'envelopeWindowMs': 40, 'envelopeGainRange': [0.4, 3], 'targetRmsDbfs': config['rmsDbfs'],
        'peakCeiling': 0.1, 'sampleRate': rate, 'channels': 1, 'bitDepth': 16,
        'loopDurationSeconds': len(loop) / rate, 'previewDurationSeconds': 8,
        'minimum20msRmsDbfs': round(min(levels), 2), 'maximum20msRmsDbfs': round(max(levels), 2),
        'seamDeltaPcm': seam, 'appConnected': False,
        'files': {filename: hashlib.sha256((base / filename).read_bytes()).hexdigest()
            for filename in [loop_name, preview_name]},
    }
    (base / 'provenance.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(name, json.dumps({key: manifest[key] for key in ['loopDurationSeconds', 'minimum20msRmsDbfs', 'maximum20msRmsDbfs', 'seamDeltaPcm']}))
