// 배경음악(BGM) 규칙. react-native 를 불러오지 않는 순수 함수만 둔다(node --test 로 바로 검사한다).
// 근거와 결정은 docs/background-music.md 에 있다.

/**
 * 배경음악 크기 세 단계(내 공간 → 설정 → 소리). gain 은 플레이어 음량(0~1)이고 기기 미디어 음량 위에 한 번 더 곱해진다.
 * 곡은 -20 LUFS 로 맞춰 두었다(모바일 게임 전체 믹스 기준 -16 LUFS 보다 한 단계 낮은 배경 깔개). 단계 사이는 약 5~6dB 라 귀로 구별된다.
 * 크게 1.0(-20 LUFS) · 보통 0.6(약 -24) · 작게 0.3(약 -30).
 */
export const BGM_VOLUMES = Object.freeze([
  Object.freeze({ id: 'low', label: '작게', gain: 0.3 }),
  Object.freeze({ id: 'medium', label: '보통', gain: 0.6 }),
  Object.freeze({ id: 'high', label: '크게', gain: 1 }),
])

/**
 * enabled: 배경음악을 틀지(처음 켜면 켜져 있다).
 * volume: BGM_VOLUMES 의 id.
 * chosen: 사용자가 소리 설정을 직접 바꾼 적이 있는지. 화면 읽기(스크린 리더)를 쓰는 기기에서 기본값으로 소리를 내지 않기 위해 둔다.
 */
export const DEFAULT_BGM_SETTINGS = Object.freeze({ enabled: true, volume: 'medium', chosen: false })

export const BGM_STORAGE_KEY = 'dio.bgm.v1'

export function normalizeBgmSettings(value) {
  return {
    enabled: typeof value?.enabled === 'boolean' ? value.enabled : DEFAULT_BGM_SETTINGS.enabled,
    volume: BGM_VOLUMES.some(level => level.id === value?.volume) ? value.volume : DEFAULT_BGM_SETTINGS.volume,
    chosen: value?.chosen === true,
  }
}

/** 저장된 글(JSON)을 설정으로 읽는다. 비었거나 깨졌으면 기본값이다. */
export function parseBgmSettings(raw) {
  if (!raw) return { ...DEFAULT_BGM_SETTINGS }
  try { return normalizeBgmSettings(JSON.parse(raw)) } catch { return { ...DEFAULT_BGM_SETTINGS } }
}

export const bgmGain = volume => (BGM_VOLUMES.find(level => level.id === volume) ?? BGM_VOLUMES[1]).gain

/**
 * 지금 배경음악 소리를 내야 하는지.
 * ready: 시작 화면(인트로)이 끝났다.
 * foreground: 앱이 화면 앞에 있다(웹은 탭이 보인다).
 * screenReader: 화면 읽기가 켜져 있다. 직접 켠 적(chosen)이 없으면 소리를 내지 않는다(음성 안내와 겹치지 않게).
 * otherAudio: 다른 앱이 음악 · 동영상 소리를 내고 있다. 그 위에 겹쳐 틀지 않는다.
 * gestureNeeded: 웹 브라우저가 아직 첫 터치 · 키 입력을 받지 않아 소리를 막고 있다.
 */
export function bgmShouldPlay({ settings, ready, foreground, screenReader = false, otherAudio = false, gestureNeeded = false }) {
  if (!bgmSwitchOn(settings, screenReader) || !ready || !foreground || otherAudio || gestureNeeded) return false
  return true
}

/** 설정 화면 '배경음악' 스위치에 보일 값. 화면 읽기를 쓰는 기기에서 직접 켠 적이 없으면 꺼져 있다(실제로 소리가 나지 않으므로). */
export function bgmSwitchOn(settings, screenReader = false) {
  const current = normalizeBgmSettings(settings)
  return current.enabled && (current.chosen || !screenReader)
}

/**
 * 배경음악 페이드 시간(ms). 처음 틀 때는 천천히(1.5~2초), 앱으로 돌아올 때는 조금 빠르게, 끌 때는 짧게(0.3~0.5초) 줄인다.
 * replayGap: 멈춘 직후 다시 틀 때 둘 간격. iOS 에서 멈추고 100ms 안에 다시 틀면 소리 없이 멈추는 문제가 있다(expo/expo#53110).
 */
export const BGM_FADE_MS = Object.freeze({ start: 2000, resume: 800, stop: 400, volume: 300, replayGap: 150 })

/**
 * from → to 로 음량을 옮기는 단계 값(마지막은 정확히 to). 50ms 간격이면 귀에 계단이 들리지 않는다.
 * 등간격(선형) 대신 제곱 곡선을 써서, 귀가 크기를 느끼는 방식(로그)에 가깝게 작은 소리 쪽을 천천히 지난다.
 */
export function fadeSteps(from, to, durationMs, stepMs = 50) {
  const count = Math.max(1, Math.round(durationMs / stepMs))
  const steps = []
  for (let index = 1; index <= count; index++) {
    const t = index / count
    const eased = to >= from ? t * t : 1 - (1 - t) * (1 - t)
    steps.push(index === count ? to : from + (to - from) * eased)
  }
  return steps
}
