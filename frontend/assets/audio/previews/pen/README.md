# 볼펜용 펜 연속음 청취 후보

앱에 연결하지 않은 편집 후보. 원본: [Pen on Paper — AfterDarkAnimation](https://freesound.org/people/AfterDarkAnimation/sounds/796145/), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). 사용자 원본을 sources/에 그대로 복사했으며 입력 폴더는 수정하지 않았다.

- `pen-sustain-loop.wav`: 0.64초 반복용. 실제 재생 시작·정지에는 볼륨 페이드 필요.
- `pen-sustain-preview-8s.wav`: 반복 청취용 8초, 앞뒤 40ms 페이드.

무음·획 시작과 끝을 제외한 가운데 마찰 구간을 40ms equal-power 크로스페이드로 연결했다. 마지막과 처음도 연결한다. 시간차 레이어·속도 변경·추가 합성은 사용하지 않았다. 구간별 음량 및 40ms RMS 기반 음량 차이를 완만하게 보정했다. 대역 필터 180–5000Hz, 목표 RMS -37dBFS, 피크 상한 -20dBFS. 자세한 구간·해시·처리 설정은 provenance.json에 있다.

검증: mono / 44.1kHz / PCM16, 20ms RMS -39.41~-35.58dBFS, 클리핑 없음. 반복 경계 변화가 일반 샘플 변화의 99백분위수 이하. 재생성 바이트 일치 및 사용자 원본 해시 일치 확인. 수치 검증이며 실제 반복감·질감은 청취 확인이 필요하다.

재생성: `python frontend/scripts/prepare-writing-loops.py --ffmpeg <FFmpeg 경로>` (NumPy·SciPy 필요). 기존 마커·앱 음원과 코드는 수정하지 않았다. 커밋·푸시 없음.
