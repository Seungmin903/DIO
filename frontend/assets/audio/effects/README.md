# DIO 효과음 출처와 편집

이 폴더의 11개 WAV는 사용자와 선택한 Freesound CC0 음원으로 교체했다. 합성 임시 효과음은 현재 앱에서 사용하지 않는다.

| 앱 파일 | 음원 / 제작자 | 편집 후 길이 |
| --- | --- | --- |
| `diary-open.wav` | [Opening a book](https://freesound.org/people/mateusboga/sounds/614081/) — mateusboga | 0.580초 |
| `page-turn.wav` | [Page Turn Free](https://freesound.org/people/AardsReal/sounds/842183/) — AardsReal | 0.360초 |
| `page-add.wav` | [paper flip 3.wav](https://freesound.org/people/gynation/sounds/82379/) — gynation | 0.360초 |
| `sticker-place.wav` | [Sticky Note.mp3](https://freesound.org/people/Keegan_Miner/sounds/474580/) — Keegan_Miner | 0.260초 |
| `tape-place.wav` | [brush.wav](https://freesound.org/people/Reitanna/sounds/332666/) — Reitanna | 0.370초 |
| `photo-place.wav` | [Card slide](https://freesound.org/people/BapttX/sounds/843344/) — BapttX | 0.310초 |
| `paper-place.wav` | [UI Hover Soft Air](https://freesound.org/people/Qvantor/sounds/878239/) — Qvantor | 0.157초 |
| `button-click.wav` | [UI Button Click](https://freesound.org/people/benzix2/sounds/467951/) — benzix2 | 0.123초 |
| `intro-pop.wav` | [BubblePopping](https://freesound.org/people/Sess8it/sounds/762781/) — Sess8it | 0.353초 |
| `intro-writing.wav` | [Writing with pencil 2](https://freesound.org/people/fthgurdy/sounds/376705/) — fthgurdy | 0.240초 |
| `save-complete.wav` | [Paper Scrawling](https://freesound.org/people/jackyyang09/sounds/476840/) — jackyyang09 | 0.418초 |

## 출처·라이선스

전부 CC0 1.0. 공식 법률 원문은 `CC0-1.0.txt`, 라이선스 링크는 https://creativecommons.org/publicdomain/zero/1.0/ 이다. CC0는 상업 이용·편집·재배포를 허용하며 저작자 표시를 요구하지 않지만, 추적을 위해 제작자와 출처를 보관한다.

`provenance.json`에 원본 페이지, 제작자, CC0 라이선스, 원본 파일명, 입력 및 출력 SHA256, 절단 구간, 처리 설정을 기록했다. 사용자가 Freesound에서 다운로드해 제공한 **원본 WAV 8개, 원본 MP3 2개(Sticky Note, BubblePopping), 원본 OGG 1개(UI Button Click)**를 `sources/`에 파일명·내용 그대로 복사했다. 사용자 제공 폴더는 수정하지 않는다. 복사본은 사용자 원본과 SHA256이 일치한다. 원본 다운로드 파일이 MP3인 스티커는 WAV로 변환하지만 추가 음질이 생긴다고 간주하지 않는다. 공개 HQ 미리듣기 MP3는 현재 입력 및 앱 파일에 사용하지 않는다.

과거 HQ 미리듣기를 사용한 버전은 로컬 검증 폴더에만 보존한다. 이전 마테 원본도 이력 보존을 위해 sources/에 남겨두며 재생성 입력은 manifest의 11개만 사용한다. 원본 입력은 `sources/`, 앱에 사용되는 편집본은 이 폴더 바로 아래 11개 WAV다.

`Paper Scrawling`은 제작자가 CC0 두 음원을 합친 작품이다. 상위 출처도 CC0를 확인하여 manifest에 기록했다: `Scribble` — Tomoyo Ichijouji (211247), `Pencil Tapping` — HarryPeeks (339951).

## 편집과 교체

원본은 FFmpeg에서 float32로 디코딩해 처리한 뒤 최종 44.1kHz / 16-bit / mono PCM WAV로 저장한다. 65Hz 하이패스와 11kHz 로우패스, 피크 상한 0.38, 증폭 최대 4배. 시작 5ms와 끝 18ms 페이드로 절단 경계 클릭을 줄였다. 스티커는 긴 떼기 대신 마지막 부착 동작을 선택하고, 사진은 앞 접촉음을 제외한 미끄러짐 구간을 사용한다. 타이밍은 파형 기반으로 골랐으며 실기기 청취 검수는 별도 필요하다.

같은 경로·파일명의 WAV만 바꾸면 재생 코드는 그대로다. 교체 시 출처와 manifest도 갱신한다. 재생성은 Python 3 및 FFmpeg로 `python frontend/scripts/prepare-editor-sounds.py --ffmpeg <실행파일 경로>`. 이 명령은 선택한 원본 WAV/MP3로 앱용 WAV를 덮어쓴다. 과거 `generate-editor-sounds.mjs`는 CC0 manifest가 있으면 실행을 차단하여 합성음으로 덮어쓰지 않는다.

원본 교체일: 2026-12-08. 입력 폴더: 사용자가 제공한 wav_for_dio. CC0 원문과 상위 합성 출처는 그대로 유지한다.

테이프는 사용자 지정에 따라 brush.wav의 초반 0.00–0.37초만 사용하고 뒤의 큰 마찰음을 제외했다. 공통 처리 후 음량 배율 60%(-4.44dB)를 유지했다. `provenance.json`의 volumeScale에 기록하며 재생성에도 유지한다.

인트로는 등장 효과선(360ms)에 팝을 한 번 재생하며, D·I·O의 기존 쓰기 시간 칸에 맞춰 필기음을 각각 시작·정지한다. 건너뛰기·화면 종료·백그라운드에서는 정지하며 지나간 팝을 뒤늦게 재생하지 않는다. 버튼 클릭음은 다이어리 생성 최종 확정·이메일 초대 보내기·최종 초대 수락에만 연결했다.

버튼은 짧은 원본 전체(0.123초)를 사용하며 공통 처리 후 음량 배율 25%로 낮췄다. 앱에 하나의 플레이어를 두어 화면 전환에도 클릭음이 끊기지 않게 한다. 입력 검사에 통과한 확정 동작에만 재생한다. 일반 버튼·네비게이션·편집 도구·로그인·취소·프로필 수정에는 클릭음을 내지 않는다. 종이 넘김·부착음·인트로 소리는 유지한다. 원본 OGG도 WAV로 변환하며 원본보다 음질이 향상된 것으로 간주하지 않는다.

부착음(sticker-place, photo-place, tape-place, paper-place)은 앱 재생 음량 0.3825로 기존 0.45 대비 15% 낮춘다. 디데이 부착은 photo-place를 공유한다. 다른 효과음은 기존 재생 음량을 유지하고 WAV 파일·출처 해시는 변경하지 않는다.

Android에서는 android/의 무음 꼬리 추가본 11종을 사용한다. 실제 소리의 PCM과 재생 음량은 같고 파일 끝에만 무음을 붙여 1.1초로 맞춘다. 원본을 교체하면 `prepare-android-placement-sounds.py`도 실행한다. iOS·웹 및 반복 필기/지우개 음원은 기존 파일을 사용한다.
