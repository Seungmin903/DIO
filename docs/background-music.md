# 앱 배경음악(BGM)

> 2026-12-06 작성. 곡을 바꾸거나 재생 규칙을 고치면 이 문서도 같은 커밋에서 고친다.

## 결정

| 항목 | 결정 |
|---|---|
| 범위 | 앱 전체에 한 곡. 다이어리마다 다른 곡을 두지 않는다(서버 · DB 변경 없음) |
| 재생 화면 | 앱 전체(보관함 · 편집기 · 내 공간 · 잠금 화면 포함). 시작 화면(인트로)이 끝난 뒤 2초 동안 천천히 키운다 |
| 기본값 | 켬 · 보통 크기. 화면 읽기를 쓰는 기기만 직접 켜기 전까지 끔(아래 '접근성') |
| 곡 | 한 곡 반복(3:12) |
| 저작자 표시 | 하지 않는다. 그래서 **저작자 표시 의무가 없는 CC0 곡만** 쓴다. 앱 안 라이선스 화면(`contentLicenses.json`)에도 싣지 않는다 |
| 저장 | 이 기기에만(`AsyncStorage` 키 `dio.bgm.v1`). 계정과 무관, 게스트도 같다 |

## 곡

### 고른 곡: Morning Coffee — HoliznaCC0

| 항목 | 값 |
|---|---|
| 출처 | <https://freemusicarchive.org/music/holiznacc0/lo-fi-and-chill/morning-coffee/> (앨범 Lo-fi And Chill) |
| 라이선스 | CC0 1.0 Universal — 상업 이용 · 수정 · 배포 자유, 저작자 표시 의무 없음. 2026-12-06 곡 페이지에서 "CC0 1.0 Universal License" 표기를 직접 확인했다. 앨범 설명: "This music is CC0 use how you want!" |
| 원본 | 320kbps MP3, 48kHz, 3:12, -12.2 LUFS, 피크 +0.3 dBTP |
| 앱 파일 | `frontend/assets/audio/bgm-morning-coffee.m4a` — AAC 128kbps 44.1kHz 스테레오, 3:12, 3.1MB, **-20.1 LUFS · 피크 -4.8 dBTP**. 원본에 -7.8dB 를 곱하고 앞뒤 30ms 페이드(이음새 딸깍 방지)만 넣었다. 곡 구조는 바꾸지 않았다 |
| 태그 | Lo-fi Hip-Hop · Lo-fi Instrumental · Instrumental · Chill-out · Minimalism · Easy Listening, 약 86 BPM |

고른 이유:

- **타깃과 맞는 장르.** 타깃 조사([앱 감성 리뉴얼 02](./앱%20감성%20리뉴얼/02%20타깃%20조사.md))의 키워드는 다정함 · 쉼 · 손맛 · 아날로그(LP · 디카) · 카페 다꾸다. 로파이는 가사가 뚜렷하지 않아 작업 · 공부 배경음으로 MZ세대가 많이 듣고([서울신문 2020-09-28](https://www.seoul.co.kr/news/newsView.php?id=20200928019002)), 작업 · 공부 플레이리스트 상위 100개 중 20%가 로파이다([Preply 2024](https://preply.com/en/blog/music-for-productivity-spotify-analysis)). 도트 캐릭터 + 느긋한 음악 조합은 스타듀 밸리류 '편안한 몰입'과 같은 결이다([인사이트 2026-03-11](https://www.insight.co.kr/news/546164)).
- **오래 그려도 거슬리지 않는다.** 디자인 원칙 "화면은 조용하게, 꾸민 내용이 주인공"에 맞춰, 음량 변화 폭이 작은 곡(LRA 4.1)을 골랐다.
- **한 곡 반복이 자연스럽다.** 처음 4초 동안 부드럽게 커지고 마지막 10초 동안 자연스럽게 작아진다. 끝에서 처음으로 넘어가면 '곡이 다시 시작'되는 숨 고르기가 되고, 이음새가 딱 붙지 않아도 티가 나지 않는다.
- **3분 목표에 가장 가깝다**(3:12, 3.1MB).

> **한계:** 후보는 페이지 태그와 측정값(아래 표)으로 골랐고 사람이 귀로 들어 보지는 않았다. 머지 전에 팀이 실기기에서 직접 듣고 확정한다. 마음에 들지 않으면 아래 후보로 바꾼다('곡 바꾸기').

### 후보 비교

5곡 모두 곡 페이지에서 CC0 표기를 확인했다(2026-12-06). 수치는 원본을 측정한 값이다. LRA(음량 변화 폭)는 작을수록 고르다. 밝기는 스펙트럼 중심 주파수로, 낮을수록 따뜻하다.

| 곡 | 길이 | LRA | 시작 · 끝 | 밝기 | 판단 |
|---|---|---|---|---|---|
| **Morning Coffee** (HoliznaCC0) | 3:12 | 4.1 | 4초 페이드 인 · 10초 페이드 아웃 | 1236Hz | **채택** |
| [Faded in the Sunlight](https://freemusicarchive.org/music/holiznacc0/summer-air-lo-fi/faded-in-the-sunlight/) (HoliznaCC0) | 2:58 | 7.2 | 조용한 도입 약 12초, 앞뒤 무음 1.2초 | 1233Hz | 2순위. 제목이 '햇살 책상'과 맞지만 기복이 커 배경으로는 더 눈에 띈다 |
| [A cup of tea](https://opengameart.org/content/lofi-compilation) (TAD, OpenGameArt) | 2:49 | 1.9 | 처음과 끝 음량이 비슷함(반복용에 가까움) | 1411Hz | 3순위. 피아노, 가장 고름. 원본 160kbps, 조금 밝다 |
| [Creature Comforts](https://freemusicarchive.org/music/holiznacc0/lo-fi-and-chill/creature-comforts/) (HoliznaCC0) | 2:55 | 5.3 | 바로 크게 시작함 | 958Hz | 반복할 때 시작이 갑작스럽다 |
| [Ocean Breeze](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/ocean-breeze-lofi-ukulele-peaceful-mp3/) (HoliznaCC0) | 3:18 | 4.3 | 끝이 2초 만에 끊김 | 1294Hz | '연주곡' 태그가 없어 목소리가 있을 수 있다 |

뺀 곳: **Mixkit**(음악을 게임에 쓰지 못함), **FreePD**(문을 닫음), **Pixabay**(저작자 표시는 필요 없고 FAQ상 앱에 넣는 것도 허용된다. 다만 일부 곡이 Content ID 에 등록돼 있고, 내려받기를 확인하지 못해 뒤로 미뤘다), **YouTube 오디오 보관함 · Uppbeat 무료 · Bensound 무료 · Incompetech**(유튜브 전용이거나 저작자 표시가 필요함).

### 작곡이 필요한가

라이선스 때문이라면 필요 없다. CC0 는 저작자 표시를 요구하지 않는다. 다만 CC0 곡은 누구나 쓸 수 있어 다른 앱 · 영상에서도 들릴 수 있다. 브랜드 전용 곡이 필요해지면 그때 작곡을 맡긴다. Content ID 등록 여부는 확인하지 못했다. 사용자가 앱 화면을 녹화해 올렸다가 제3자의 잘못된 저작권 주장이 걸리면, 이 문서의 CC0 확인 기록으로 이의를 제기한다.

### 곡 바꾸기

1. 후보를 -20 LUFS(피크 -1 dBTP 이하)로 맞추고 앞뒤 30ms 페이드를 넣은 AAC 128kbps `.m4a` 로 만든다. ffmpeg 예시: `ffmpeg -i in.mp3 -af "volume=<-20 - 원본LUFS>dB,afade=t=in:d=0.03,afade=t=out:st=<길이-0.03>:d=0.03" -c:a aac -b:a 128k -ar 44100 -movflags +faststart out.m4a`. 원본 LUFS 는 `ffmpeg -i in.mp3 -af ebur128=peak=true -f null -` 로 잰다.
2. `frontend/assets/audio/` 에 넣고 `src/shared/backgroundMusic/bgmTrack.js` 의 `require` 와 주석을 바꾼다.
3. 이 문서의 '고른 곡' 표를 고친다(출처 URL · 라이선스 확인 날짜). `tests/background-music.test.js` 의 파일 이름도 바꾼다.

## 재생 규칙

| 상황 | iOS | 안드로이드 | 웹 |
|---|---|---|---|
| 오디오 세션 | `ambient`(`playsInSilentMode: false` + `mixWithOthers`) | 오디오 포커스를 요청하지 않음(`mixWithOthers`) | `<audio>` 요소(expo-audio) |
| 무음 · 진동 | 무음 스위치가 켜져 있으면 나지 않음 | **소리가 남.** 미디어 음량이 벨소리와 따로 있는 플랫폼이고, 게임 배경음도 그렇다. 방해 금지 '완전 무음'이면 시스템이 끈다 | — |
| 다른 앱 음악이 이미 나옴 | 틀지 않음(`secondaryAudioShouldBeSilencedHint`, 5초마다 다시 확인) | 틀지 않음(`isMusicActive`, 우리 BGM 이 멈춰 있을 때만 확인) | 알 수 없음(튼다) |
| 다른 앱 음악을 멈추게 하나 | 아니오 | 아니오 | — |
| 앱이 뒤로 감 | 멈춤(expo-audio). 돌아오면 0 에서 0.8초 동안 키움 | 바로 멈춤(앱 코드). 돌아오면 다른 앱 소리를 확인한 뒤 0.8초 동안 키움 | 탭이 가려지면 멈춤 |
| 전화 · 알람 | 끊긴 뒤 다시 틂 | 통화 화면이 앞으로 오면 멈추고 돌아오면 다시 틂 | — |
| 이어폰을 뽑음 | 멈춤. 앱으로 돌아올 때 다시 틂(애플 지침: 이어폰을 뽑으면 바로 멈춘다) | 멈춘 뒤 5초 안에 다시 틂(안드로이드 지침: 조작 버튼이 없는 게임 배경음은 계속 튼다) | — |
| 첫 재생 | 인트로 뒤 2초 동안 키움 | 같음 | 첫 터치 · 키 입력 뒤(브라우저 자동 재생 정책) |
| 끄기 · 크기 바꾸기 | 0.4초 동안 줄이고 멈춤 · 0.3초 동안 옮김 | 같음 | 같음. iOS 사파리는 음량을 바꿀 수 없어 페이드 없이 멈추고 크기 줄은 숨긴다 |

- **백그라운드 재생은 하지 않는다.** expo-audio 설정 플러그인은 기본값이 백그라운드 재생 켬(`enableBackgroundPlayback: true`)이라, 그대로 두면 iOS 에 백그라운드 오디오 모드가, 안드로이드에 포그라운드 서비스 권한이 붙는다. 앱 심사 2.5.4(백그라운드 서비스는 본래 목적에만)와 구글 플레이 정책(자동으로 나오는 게임 배경음은 미디어 재생 포그라운드 서비스 대상이 아님)에 걸리므로 `false` 로 껐다. 마이크 권한도 끈다(`microphonePermission: false` · `recordAudioAndroid: false`). 안드로이드에는 설치 때 자동으로 허용되는 `MODIFY_AUDIO_SETTINGS` 하나만 더해진다(`npx expo config --type introspect` 로 확인).
- **크기 세 단계.** 곡이 -20 LUFS 이므로 크게 1.0(-20) · 보통 0.6(약 -24) · 작게 0.3(약 -30)이다. 모바일 게임 전체 믹스 기준(-16 LUFS ±2, [GANG IESD](https://www.audiogang.org/wp-content/uploads/2015/04/IESD-Mix-Ref-Levels-v03.02.pdf))보다 낮은 배경 깔개 수준이다. 기기 미디어 음량 위에 곱해진다.
- **멈춘 직후 다시 틀 때 150ms 기다린다.** iOS 에서 멈추고 100ms 안에 다시 틀면 소리 없이 멈추는 문제가 있다([expo/expo#53110](https://github.com/expo/expo/issues/53110)).
- **반복 이음새.** expo-audio 는 iOS 에서 `AVQueuePlayer` 로 다음 곡을 미리 대기시키고(iOS 이음새 문제 [#42880](https://github.com/expo/expo/issues/42880)은 2026-02 해결), 안드로이드는 ExoPlayer 반복을 쓴다. 사파리 `<audio loop>` 는 이음새가 붙지 않는다([WebKit 230553](https://bugs.webkit.org/show_bug.cgi?id=230553)). 고른 곡은 끝과 처음이 모두 조용해 어느 쪽이든 티가 나지 않는다.

근거: [Apple HIG 오디오](https://developer.apple.com/design/human-interface-guidelines/playing-audio)(게임 배경음은 무음 스위치를 따른다 · 필요 없으면 다른 앱 음악을 멈추게 하지 않는다), [`ambient`](https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/ambient), [`secondaryAudioShouldBeSilencedHint`](https://developer.apple.com/documentation/avfaudio/avaudiosession/secondaryaudioshouldbesilencedhint)(ambient 게임은 다른 앱 음악이 나오는 동안 배경음을 끈다), [안드로이드 오디오 포커스](https://developer.android.com/media/optimize/audio-focus), [안드로이드 출력 기기 변경](https://developer.android.com/media/platform/output), [Chrome 자동 재생 정책](https://developer.chrome.com/blog/autoplay), [WebKit 자동 재생 정책](https://webkit.org/blog/7734/auto-play-policy-changes-for-macos/), [expo-audio](https://docs.expo.dev/versions/latest/sdk/audio/)(설치 버전 58.0.12 소스로도 확인).

## 설정

- 위치: 내 공간 설정(폰은 마이페이지 안, 태블릿은 좌측 바 `설정`)의 `편집` 아래 · `앱 정보` 위 `소리` 구역. 모양은 [디자인 가이드](./디자인%20가이드.md) 내 공간 '소리' 항목.
- 줄: `배경음악`(스위치) + 켰을 때만 `배경음악 크기`(작게 · 보통 · 크게). 바꾸면 바로 들린다.
- 다른 서비스: 대부분 설정 화면에 배경음악과 효과음을 **따로** 두고, 간단한 앱은 켬 · 끔, 게임은 슬라이더를 쓴다. 예: Township(설정에 Music · Sound 스위치), Cozy Grove(Music · SFX · UI 음량), 호보니치 테초(BGM · 효과음 스위치), ZEP(내 설정 › 기타 › 배경 음악 볼륨, 내 기기에만 적용). Finch · Toca Life 는 앱 안 설정 없이 기기 음량만 쓴다. DIO 는 앱 설정 줄 문법(스위치 · 값 고르기)에 맞춰 슬라이더 대신 세 단계를 골랐다. 효과음이 생기면 같은 구역에 `효과음` 줄을 따로 둔다.

## 접근성

- **끌 수 있다**(WCAG 2.2 [1.4.2 Audio Control](https://www.w3.org/WAI/WCAG22/Understanding/audio-control.html), 레벨 A): 3초 넘게 자동으로 나오는 소리는 멈추거나 따로 음량을 조절할 방법이 있어야 한다. 기기 음량을 줄이는 것은 해당하지 않는다. 설정의 켬 · 끔과 크기가 그 방법이다. WCAG2ICT 는 앱에도 이 기준을 그대로 적용한다.
- **화면 읽기 사용자**: 배경음이 음성 안내를 덮는 것이 1.4.2 의 이유다. 그래서 VoiceOver · TalkBack 이 켜진 기기는 사용자가 직접 켜기 전까지 틀지 않고, 설정 스위치도 꺼져 보인다. 직접 켜면 그 뒤로는 튼다. **웹은 적용하지 않는다**: 브라우저는 화면 읽기 사용을 알려 주지 않고 react-native-web 의 `isScreenReaderEnabled` 는 늘 `true` 를 돌려줘, 그대로 쓰면 웹에서는 한 번도 나지 않는다(브라우저 확인 중 발견).
- 소리만으로 정보를 전하지 않는다(애플 접근성 지침).

## 코드

| 파일 | 하는 일 |
|---|---|
| `frontend/src/shared/backgroundMusic/BackgroundMusicHost.js` | App.js 맨 위에 하나. 앱 상태 · 화면 읽기 · 다른 앱 소리 · 웹 첫 몸짓을 보고 틀지 정한다 |
| `bgmController.js` | 플레이어 하나와 페이드 · 멈춤 · 다시 틀기(`update` · `resync` · `guard` · `prime` · `release`) |
| `bgmPolicy.js` | 기본값 · 크기 · 틀지 말아야 할 조건 · 페이드 시간(순수 함수) |
| `bgmSettings.js` | 기기 저장 설정(`useBgmSettings` · `setBgmSettings`) |
| `bgmEnvironment.js` | 화면 읽기 감지, 웹 음량 조절 가능 여부 |
| `otherAudio.js` + `frontend/modules/dio-audio-session` | 다른 앱 소리 확인(iOS `secondaryAudioShouldBeSilencedHint` · 안드로이드 `isMusicActive`). 모듈이 없는 빌드에서는 false |
| `bgmTrack.js` | 곡 파일 하나 |
| `frontend/src/diary/components/SoundSetting.js` | 설정 `소리` 구역 |
| `frontend/tests/background-music.test.js` | 규칙 · 페이드 · 멈춤 · 다시 틀기 · 설정 위치 · 권한 검사(`pnpm test:bgm`) |

## 출시 전 할 일

1. **개발 앱 · 출시 앱을 새로 빌드한다.** `expo-audio` 와 로컬 모듈 `dio-audio-session` 은 네이티브 코드라 JS 업데이트로는 들어가지 않는다. 예전 개발 앱으로 실행해도 앱은 정상으로 돌고 배경음악만 나지 않는다(`ExpoAudio` 네이티브 모듈이 있을 때만 불러온다). 팀원도 새 개발 앱을 깔아야 들린다.
2. **로컬 모듈을 실제로 빌드해 본다.** 이 작업은 Windows 에서 해서 Swift · Kotlin 을 컴파일해 보지 못했다(각 함수 하나짜리 코드다). iOS(macOS) · 안드로이드 빌드가 통과하는지 확인한다. 실패하면 `modules/dio-audio-session` 만 빼도 BGM 은 돈다(다른 앱 음악 위에 겹치는 것만 막지 못한다).
3. **오픈소스 고지를 다시 만든다.** `pnpm-lock.yaml` 이 바뀌어 `pnpm licenses:check:android` · `licenses:check:web` 이 "License catalog is stale" 로 멈춘다. [third-party-distribution.md](./third-party-distribution.md) 절차로 다시 만든다. 새로 들어간 것은 `expo-audio`(MIT)와 그 의존성, 로컬 모듈(앱 코드)이다. 곡은 CC0 라 고지 대상이 아니다.
4. **곡을 귀로 확인한다.** 위 '한계' 참고.

## 확인한 것(2026-12-06)

- `pnpm test:bgm`(`node --test tests/background-music.test.js`) 16개 통과. 전체 프론트 테스트 3,692개 중 실패 26개는 바꾸기 전 커밋에서도 같은 26개가 실패한다(이번 변경과 무관, 별도 워크트리에서 비교).
- `npx expo export --platform web` 성공, 곡 파일이 번들 에셋에 들어간다. `npx expo config --type introspect` 로 마이크 권한 · 백그라운드 오디오 모드 · 포그라운드 서비스가 없는 것을 확인했다.
- **Chrome(웹 개발 서버)에서 실제 재생:** 첫 클릭 전에는 play 호출 0번 → 클릭 뒤 플레이어 1개(`loop: true`, 191.95초)가 0 에서 0.6 까지 커짐 → 탭 가림 신호에 바로 멈춤(음량 0) → 다시 보이면 0.8초 동안 0.6 까지 → 설정 `소리` 구역이 `편집` 과 `앱 정보` 사이에 보이고, 끄면 멈추고 크기 줄이 사라짐 → 다시 켜고 `크게` 를 고르면 1.0 → 새로고침 뒤에도 유지. 콘솔 오류 없음.
- **확인하지 못한 것:** iOS · 안드로이드 실기기(이 PC 에 Xcode · Android SDK 가 없다), 사파리, 곡을 귀로 듣기. 아래 점검표로 확인한다.

## 실기기 점검표

| # | 확인 | 기대 |
|---|---|---|
| 1 | 앱 첫 실행 | 인트로가 끝나고 2초 동안 커진다 |
| 2 | 3분 12초 지나기 | 끝에서 처음으로 끊김 · 딸깍 없이 넘어간다 |
| 3 | iOS 무음 스위치 켬 | 나지 않는다. 끄면 들린다 |
| 4 | 안드로이드 진동 모드 | 난다(미디어 음량을 따른다) |
| 5 | 스포티파이 · 유튜브 뮤직을 틀고 앱 열기 | 그 음악은 그대로, BGM 은 나지 않는다. 그 음악을 멈추면 5초 안에 BGM 이 커진다 |
| 6 | BGM 이 나는 중 홈으로 나갔다 오기 | 나가면 멈추고, 돌아오면 0.8초 동안 커진다 |
| 7 | 전화 받고 끊기 | 통화 중 멈추고 끝나면 다시 난다 |
| 8 | 이어폰을 꽂고 듣다 뽑기 | iOS 는 멈추고 앱을 다시 열면 난다. 안드로이드는 5초 안에 스피커로 다시 난다 |
| 9 | 설정 › 소리 › 배경음악 끄기 · 켜기 · 크기 | 0.4초 동안 줄며 멈추고, 켜면 커지고, 크기가 바로 바뀐다. 앱을 다시 켜도 유지된다 |
| 10 | VoiceOver · TalkBack 켜고 첫 실행 | 나지 않고 스위치가 꺼져 보인다. 직접 켜면 난다 |
| 11 | 웹(Chrome · Safari) | 처음 클릭 뒤에 나고, 탭을 바꾸면 멈추고 돌아오면 난다. iOS 사파리는 크기 줄이 없다 |
| 12 | 앱 잠금 화면 · 편집기 · 사진 고르기 | 앱 안에서는 계속 난다. 안드로이드 사진 선택기 · 공유 창은 앱이 뒤로 간 것이라 멈췄다 돌아온다 |

## 알려진 한계 · 다음 결정

- **홈 화면 빠른 끄기 버튼은 넣지 않았다.** WCAG 기법 G170(멈춤 조작을 처음 닿는 곳 가까이)과 애플 접근성 지침(자동 재생 소리는 찾기 쉬운 조작과 함께)은 첫 화면 가까이에 끄는 버튼을 권한다. 반면 조사한 서비스들은 모두 설정 화면에 두었고, 홈에 소리 버튼을 둔 사례는 찾지 못했다. 디자인 원칙(콘텐츠 밖 장식은 한 화면 1~2개)과도 부딪쳐 디자인 결정으로 남긴다.
- 안드로이드는 **우리 BGM 이 나는 동안** 다른 앱이 음악을 새로 틀면 알아채지 못한다(알림 창에서 스포티파이를 튼 경우). 둘이 겹치고, 앱을 나갔다 오면 정리된다. 오디오 포커스를 잡으면 알 수 있지만, 그러면 BGM 이 다른 앱 음악을 멈추게 해 지침에 어긋난다.
- 안드로이드는 앱을 보는 중에 전화가 와서 **벨이 울리는 동안**은 BGM 이 함께 난다(포커스를 잡지 않은 앱은 시스템이 줄여 주지 않는다). 받으면 통화 화면이 앞으로 와서 멈춘다.
- iOS 다른 앱 소리 확인은 5초마다 보므로 최대 5초 겹칠 수 있다(애플 알림 `silenceSecondaryAudioHintNotification` 으로 바로 받을 수 있지만 모듈을 작게 두려고 쓰지 않았다).
