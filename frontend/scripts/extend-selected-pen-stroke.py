"""Extend the approved pen stroke by synthesizing only its middle texture.

NumPy/SciPy DSP, not a generative AI model. Preserve attack; remove tail impact.
Preview only; no app integration.
"""
import hashlib
import json
import wave
from pathlib import Path

import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import welch

base = Path(__file__).resolve().parents[1] / 'assets/audio/previews/pen-stroke-selected'
source = base / 'pen-stroke-4.6-5.0.wav'
with wave.open(str(source), 'rb') as wav:
    rate = wav.getframerate()
    assert wav.getnchannels() == 1 and wav.getsampwidth() == 2
    original_pcm = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').copy()
original = original_pcm.astype(np.float64) / 32767
# 원본 가운데의 안정된 마찰음에서 주파수별 에너지 분포를 추정한다.
texture = original[round(0.17 * rate):round(0.34 * rate)]
frequencies, power = welch(texture, fs=rate, nperseg=1024, noverlap=768)
power = uniform_filter1d(power, size=5, mode='nearest')
length = round(1.35 * rate)
bins = np.fft.rfftfreq(length, 1 / rate)
amplitude = np.sqrt(np.interp(bins, frequencies, power))
amplitude[0] = 0
# 같은 파형을 되풀이하지 않고, 원본의 스펙트럼을 가진 새로운 마찰 질감을 만든다.
rng = np.random.default_rng(278193)
noise = rng.normal(size=length)
synthetic = np.fft.irfft(np.fft.rfft(noise) * amplitude, n=length)
target_rms = np.sqrt(np.mean(texture ** 2))
synthetic *= target_rms / np.sqrt(np.mean(synthetic ** 2))

prefix = original[:round(0.27 * rate)]
overlap = round(0.08 * rate)
angle = np.linspace(0, np.pi / 2, overlap)
fade_out, fade_in = np.cos(angle), np.sin(angle)

def join(left, right):
    bridge = left[-overlap:] * fade_out + right[:overlap] * fade_in
    return np.concatenate([left[:-overlap], bridge, right[overlap:]])

extended = join(prefix, synthetic)
# 원본 끝의 접촉음 대신 합성 마찰음 자체를 80ms 동안 부드럽게 줄인다.
ending = round(0.08 * rate)
extended[-ending:] *= np.cos(np.linspace(0, np.pi / 2, ending)) ** 2
assert np.max(np.abs(extended)) < 1, 'Clipping'
pcm = np.round(extended * 32767).astype('<i2')
# 처음 190ms는 원본 샘플 그대로 유지한다. 원본의 끝 접촉음은 사용하지 않는다.
attack = len(prefix) - overlap
tail = 0
assert np.array_equal(pcm[:attack], original_pcm[:attack])
assert pcm[0] == pcm[-1] == 0
assert len(pcm) == round(1.54 * rate)
output = base / 'pen-stroke-extended-soft-end-1.54s.wav'
with wave.open(str(output), 'wb') as wav:
    wav.setnchannels(1)
    wav.setsampwidth(2)
    wav.setframerate(rate)
    wav.writeframes(pcm.tobytes())

# 가운데에 기존의 슥-슥 박자에 해당하는 큰 무음 틈이 없는지 확인한다.
window = round(0.04 * rate)
levels = [20 * np.log10(np.sqrt(np.mean(synthetic[i:i + window] ** 2)) + 1e-12)
    for i in range(0, len(synthetic) - window + 1, window)]
assert max(levels) - min(levels) < 4, 'Unwanted rhythmic volume changes'
selection = json.loads((base / 'provenance.json').read_text(encoding='utf-8'))
manifest = {
    **{key: selection[key] for key in ['title', 'author', 'sourcePage', 'license', 'licenseUrl', 'selectionSeconds']},
    'inputFile': source.name, 'inputSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'outputFile': output.name, 'outputSha256': hashlib.sha256(output.read_bytes()).hexdigest(),
    'method': 'Source-conditioned stochastic spectral texture synthesis in middle only, not an AI model',
    'textureSampleSecondsWithinSelection': [0.17, 0.34], 'syntheticMiddleSeconds': 1.35,
    'crossfadeMs': 80, 'randomSeed': 278193, 'welchWindowSamples': 1024,
    'welchOverlapSamples': 768, 'powerSmoothingBins': 5,
    'preservedAttackSeconds': attack / rate, 'preservedTailSeconds': tail / rate,
    'ending': 'Original tail omitted; synthetic friction fades out over 80ms with cosine-squared envelope',
    'outputDurationSeconds': len(pcm) / rate, 'sampleRate': rate, 'channels': 1, 'bitDepth': 16,
    'middle40msRmsRangeDb': round(max(levels) - min(levels), 2),
    'appConnected': False,
}
(base / 'extended-provenance.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({key: manifest[key] for key in ['outputDurationSeconds', 'preservedAttackSeconds', 'preservedTailSeconds', 'middle40msRmsRangeDb']}, indent=2))
