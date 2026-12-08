"""Rebuild the selected CC0 effects. Python 3 + FFmpeg; no downloads."""
import argparse, array, hashlib, io, json, subprocess, sys, wave
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--ffmpeg', default='ffmpeg')
args = parser.parse_args()
base = Path(__file__).resolve().parents[1] / 'assets/audio/effects'
manifest_path = base / 'provenance.json'
manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
settings = manifest['processing']
rate = settings['sampleRate']
outputs = []
for record in manifest['sounds']:
    source = base / record['inputFile']
    if hashlib.sha256(source.read_bytes()).hexdigest() != record['inputSha256']:
        raise ValueError('Source hash mismatch: ' + record['file'])
    decoded = subprocess.check_output([args.ffmpeg, '-v', 'error', '-i', str(source), '-ac', '1', '-ar', str(rate),
        '-af', f"highpass=f={settings['highpassHz']},lowpass=f={settings['lowpassHz']}", '-f', 'f32le', '-'])
    samples = array.array('f'); samples.frombytes(decoded)
    if sys.byteorder != 'little': samples.byteswap()
    selected = []
    for start, end in record['clipsSeconds']:
        first, last = round(start * rate), round(end * rate)
        if not 0 <= first < last <= len(samples): raise ValueError('Invalid trim: ' + record['file'])
        selected.extend(samples[first:last])
    peak = max(abs(value) for value in selected)
    if not peak: raise ValueError('Silent effect: ' + record['file'])
    gain = min(settings['maxGain'], settings['peakCeiling'] / peak) * record.get('volumeScale', 1)
    attack, release = round(rate * settings['fadeInMs'] / 1000), round(rate * settings['fadeOutMs'] / 1000)
    result = array.array('h', (round(value * gain * 32767 * min(1, i / attack, (len(selected) - 1 - i) / release)) for i, value in enumerate(selected)))
    if sys.byteorder != 'little': result.byteswap()
    memory = io.BytesIO()
    with wave.open(memory, 'wb') as output:
        output.setnchannels(1); output.setsampwidth(2); output.setframerate(rate); output.writeframes(result.tobytes())
    data = memory.getvalue()
    record['gain'] = round(gain, 6)
    record['outputDurationSeconds'] = len(selected) / rate
    record['outputSha256'] = hashlib.sha256(data).hexdigest()
    outputs.append((base / record['file'], data))
for path, data in outputs: path.write_bytes(data)
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
for record in manifest['sounds']: print(record['file'], round(record['outputDurationSeconds'], 3), 'seconds')
