# 형광펜 연속음 청취 후보

앱에 연결하지 않은 편집 후보다. 기존 필기·종이·부착·인트로 효과음은 변경하지 않았다.

- `highlighter-loop.wav`: 1.46초 반복용, 시작·끝을 원형 크로스페이드로 연결. 실제 사용 시 재생 시작·정지의 짧은 볼륨 페이드가 필요하다.
- `highlighter-preview-8s.wav`: 같은 루프를 이어 들을 수 있는 8초 파일. 시작·끝에 40ms 페이드 적용.

원본은 [1_Highlighter.wav — 15GPanskaZacekSamuel](https://freesound.org/people/15GPanskaZacekSamuel/sounds/461809/), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). 사용자가 다운로드한 원본을 `sources/`에 그대로 복사했다. 원본 폴더는 수정하지 않는다.

원본 0.82–1.36초, 2.90–3.40초, 0.96–1.35초, 3.08–3.43초를 사용한다. 180–5000Hz 대역 필터로 저음 접촉음과 날카로운 고역을 줄이고, 구간별 RMS를 맞춘 뒤 80ms equal-power 크로스페이드로 연결했다. 잔여 짧은 멈춤은 동일 녹음의 0.37초 시간차 레이어(40%)로 채웠다. 최종 RMS -35dBFS, 피크 상한 -20dBFS로 작은 질감을 목표로 했다. 추가 합성음은 사용하지 않았다.

출처·입출력 해시와 처리 설정은 `provenance.json`에 기록한다. 재생성: `python frontend/scripts/prepare-highlighter-loop.py --ffmpeg <FFmpeg 실행파일>` (NumPy·SciPy 필요).

검증: PCM16 / mono / 44.1kHz, 클리핑 없음, 20ms 창 최저 RMS -43.46dBFS, 반복 경계의 샘플 변화가 일반 구간 변화의 99백분위수 이하. 수치 검증이며 실제 청취에 대한 보장은 아니다. 최종 질감·반복감은 미리듣기로 확인한다. 커밋·푸시하지 않았다.
