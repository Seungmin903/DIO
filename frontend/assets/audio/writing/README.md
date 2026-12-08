# 필기 효과음

재생 음량 상한은 연필 0.30303, 볼펜 계열 0.25974, 형광펜 0.21645, 붓펜 0.36이다. 붓펜을 기준으로 나머지 세 계열의 재생 음량을 최초 대비 20%, 이후 7.5%, 이후 2.5%씩 낮췄다(최초 대비 총 27.85% 감소). WAV 원음은 유지한다.

사용자가 청취하고 선택한 CC0 음원의 앱용 반복 파일이다. UI와 문서 저장 형식은 변경하지 않는다.

| 파일 | 도구 | 원본 | 앱용 길이 |
| --- | --- | --- | --- |
| pencil.wav | 연필 | [Pencil stroke slow soft — Trtle.T](https://freesound.org/people/Trtle.T/sounds/809937/) | 2.24초 |
| ball.wav | 볼펜·캘리펜·점선(둥근 점 포함)·잉크펜 | [pen stroke.mp3 — sirrealist2](https://freesound.org/people/sirrealist2/sounds/278193/) | 1.02초 |
| brush.wav | 붓펜 | [Paintbrush Hairbrush - Soft brush — Vrymaa](https://freesound.org/people/Vrymaa/sounds/753283/) | 3.22초 |
| marker.wav | 형광펜 | [Sharpie Straight lines — Sadiquecat](https://freesound.org/people/Sadiquecat/sounds/850820/) | 1.27초 |

모두 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). CC0 원문은 ../effects/CC0-1.0.txt. 원본·편집본의 출처·구간·해시는 provenance.json과 거기서 참조하는 previews/ 이력에 보관한다.

연필·마커는 승인된 반복용 WAV를 바이트 그대로 복사한다. 볼펜은 사용자가 확정한 ‘끝 킥 소리 제거’ 1.54초 파일의 지속음 0.30–1.40초를 80ms 원형 크로스페이드로 연결한다. 원본 짧은 획 여러 개를 이어 만든 예전 볼펜 후보는 사용하지 않는다. 승인된 볼펜 편집본의 가운데는 원본 스펙트럼에 맞춰 절차적으로 합성한 마찰음이며 생성형 AI 모델은 사용하지 않았다. 단일 획의 시작·끝을 매번 반복하지 않는다.

재생성: `python frontend/scripts/prepare-writing-effects.py` (NumPy 필요). 같은 파일명의 WAV만 교체할 수 있으며 출처와 해시도 함께 갱신한다.

움직임이 있는 동안만 반복 재생하고 정지·획 종료 시 음량을 낮춰 멈춘다. 방향이 바뀌면 음량을 낮춰 짧은 필기의 리듬을 반영한다. 오디오 갱신은 최대 25fps이고 입력 이벤트마다 플레이어 생성·seek·재시작을 하지 않는다. 이동 거리·방향은 화면 좌표 기준이라 확대 배율에 따라 소리 반응이 달라지지 않는다. 취소·도구 변경·페이지 이탈·백그라운드·화면 읽기·언마운트에는 정지한다. 긴 직선/글씨의 의미를 분류하거나 새 획마다 별도의 소리를 합성하는 기능은 아니다. 실제 필기 리듬·음량·루프 경계는 기기 청취로 확인한다.

붓펜은 사용자가 확정한 3.74초 끝소리 제거본에서 0.20–3.50초를 사용한다. 시작·끝 페이드를 제외하고 80ms 원형 크로스페이드로 연결한다. 원본 9.35–10.55초의 한 획을 피치 유지 시간 확장한 편집본이며 세부 이력은 previews/soft-brush/soft-end-provenance.json에 기록한다. 지우개와 미지원 도구는 소리를 내지 않는다.
