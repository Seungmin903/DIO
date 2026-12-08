# 마커 긴 획 연속음 후보

사용자가 선택한 [Sharpie Straight lines — Sadiquecat](https://freesound.org/people/Sadiquecat/sounds/850820/)의 큰 ‘스윽’ 구간만 편집한 청취 후보다. 라이선스는 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). 사용자 제공 원본은 `sources/`에 바이트 그대로 복사했다.

- `sharpie-sustain-loop.wav`: 1.27초 원형 반복용. 실제 재생 시작·정지 시 볼륨 페이드 필요.
- `sharpie-sustain-preview-8s.wav`: 반복 청취용 8초, 앞뒤 40ms 페이드.

구간: 5.12–5.46초, 7.00–7.46초, 9.44–9.90초, 15.00–15.33초. 강한 획 중간의 지속음을 사용하고 펜이 닿고 떨어지는 부분과 무음을 제외했다. 구간 안의 음량 차이는 50ms RMS 기반으로 완만하게 줄이고 80ms equal-power 크로스페이드로 연결했다. 마지막과 처음도 연결한다. 이전 형광펜 버전과 달리 시간차 레이어를 겹치지 않았다.

180–5500Hz 필터, 최종 RMS -35dBFS, 피크 상한 -20dBFS. 큰 획의 질감은 쓰되 재생 음량은 작게 했다. 결과는 mono / 44.1kHz / PCM16 WAV. 출처·처리 설정·해시는 `provenance.json`에 있다.

재생성: `python frontend/scripts/prepare-sharpie-loop.py --ffmpeg <FFmpeg 경로>` (NumPy·SciPy 필요).

수치 검증: 20ms RMS -36.10~-34.12dBFS(약 1.98dB 차이), 클리핑 없음, 반복 경계 샘플 변화가 일반 샘플 변화의 99백분위수 이하. 청취 검수는 별도 필요하다. 앱 연결·기존 음원 변경·커밋·푸시 없음.
