import { BGM_FADE_MS, fadeSteps } from './bgmPolicy'

/**
 * 배경음악 플레이어 하나를 앱 전체에서 다룬다(react-native 없이 검사할 수 있게 플레이어 · 시계 · 타이머를 밖에서 받는다).
 * createPlayer(): expo-audio AudioPlayer 처럼 play() · pause() · remove() · addListener() · volume · loop · playing 을 가진 객체.
 * configure(): 처음 틀기 직전에 한 번 부르는 오디오 세션 설정(setAudioModeAsync).
 *
 * update({ play, gain, immediate })
 *  - play 가 켜지면 처음에는 천천히(start), 다시 틀 때는 조금 빠르게(resume) 키운다. 켜진 채 gain 만 바뀌면 짧게 옮긴다.
 *  - 끄면 짧게 줄인 뒤 멈춘다. immediate(앱이 뒤로 갔을 때)면 줄이지 않고 바로 멈추고 음량을 0 으로 둔다:
 *    뒤에서는 타이머가 늦게 돌고, 운영체제가 앱으로 돌아올 때 플레이어를 스스로 다시 틀어도 0 에서 시작해 갑자기 커지지 않는다.
 * resync(): 틀려는 중인데 플레이어가 멈춰 있으면(이어폰을 뽑았을 때 · 전화 뒤) 다시 0 에서 키운다. 앱으로 돌아올 때 부른다.
 * guard(): 틀지 않으려는 중인데 플레이어가 소리를 내면(운영체제가 스스로 다시 튼 경우) 멈춘다. 플레이어 상태가 바뀔 때마다 부른다.
 * release(): 플레이어를 풀고 처음 상태로 돌린다. 다음 update 에서 새 플레이어를 만든다(개발 중 effect 재실행에도 다시 쓸 수 있게).
 */
export function createBgmController({
  createPlayer, configure = () => {},
  setTimer = setInterval, clearTimer = clearInterval, later = setTimeout, cancel = clearTimeout, now = () => Date.now(),
  stepMs = 50,
}) {
  let player = null
  let statusSubscription = null
  let fade = null
  let pending = null // 멈춘 직후라 잠깐 미룬 play
  let pausedAt = -Infinity
  let intent = false // 소리를 내려는 중인지(키우는 중 포함)
  let priming = false // 웹 첫 몸짓에서 틀어 둔 상태. 곧 update 가 이어받으므로 guard 가 멈추지 않는다(몸짓 안의 play 가 끊기면 사파리가 허락하지 않는다)
  let started = false // 한 번이라도 틀었는지: 처음 틀 때만 길게 키운다
  let target = 0
  let volume = 0

  const ensurePlayer = () => {
    if (player) return player
    try { configure() } catch { /* 세션 설정 실패: 기본 세션으로 튼다 */ }
    player = createPlayer()
    player.loop = true
    player.volume = 0
    try { statusSubscription = player.addListener?.('playbackStatusUpdate', guard) ?? null } catch { statusSubscription = null }
    return player
  }
  const stopFade = () => {
    if (fade == null) return
    clearTimer(fade)
    fade = null
  }
  const cancelPending = () => {
    if (pending == null) return
    cancel(pending)
    pending = null
  }
  const setVolume = value => {
    volume = value
    if (player) player.volume = value
  }
  const rampTo = (to, durationMs, done) => {
    stopFade()
    target = to
    if (volume === to) { done?.(); return }
    const steps = fadeSteps(volume, to, durationMs, stepMs)
    fade = setTimer(() => {
      setVolume(steps.shift())
      if (steps.length) return
      stopFade()
      done?.()
    }, stepMs)
  }
  const pauseNow = () => {
    stopFade()
    cancelPending()
    setVolume(0)
    target = 0
    pausedAt = now()
    try { player?.pause() } catch { /* 이미 풀린 플레이어 */ }
  }
  // 0 에서 gain 까지 키우며 튼다. 멈춘 지 얼마 안 됐으면 그만큼 미룬다
  const startFromSilence = (gain, durationMs) => {
    cancelPending()
    const wait = BGM_FADE_MS.replayGap - (now() - pausedAt)
    if (wait > 0) {
      pending = later(() => { pending = null; if (intent && player) startFromSilence(gain, durationMs) }, wait)
      return
    }
    setVolume(0)
    try { player.play() } catch { return }
    rampTo(gain, durationMs)
  }
  function guard() {
    if (!intent && !priming && player?.playing && fade == null) pauseNow()
  }

  return {
    update({ play, gain, immediate = false }) {
      priming = false
      if (play) {
        ensurePlayer()
        if (!intent) {
          intent = true
          startFromSilence(gain, started ? BGM_FADE_MS.resume : BGM_FADE_MS.start)
          started = true
        } else if (target !== gain) {
          if (pending != null) { cancelPending(); startFromSilence(gain, BGM_FADE_MS.resume) } else rampTo(gain, BGM_FADE_MS.volume)
        }
        return
      }
      if (!intent) {
        if (immediate || player?.playing) pauseNow()
        return
      }
      intent = false
      if (immediate || pending != null) { pauseNow(); return }
      rampTo(0, BGM_FADE_MS.stop, () => { if (!intent) pauseNow() })
    },
    resync() {
      if (!intent || !player || player.playing || pending != null) return
      startFromSilence(target || volume, BGM_FADE_MS.resume)
    },
    /** 웹: 브라우저가 소리를 허락하는 첫 터치 · 키 입력 안에서 플레이어를 한 번 틀어 둔다(사파리는 몸짓 안에서 부른 play 만 허락한다). 음량 0 이라 들리지 않는다. */
    prime() {
      const audio = ensurePlayer()
      if (intent) return
      setVolume(0)
      priming = true
      try { audio.play() } catch { priming = false /* 허락되지 않으면 다음 몸짓에서 다시 */ }
    },
    guard,
    /** 우리 소리가 나고 있는지(안드로이드 '다른 앱 소리' 확인은 이때 하지 않는다) */
    isSounding: () => Boolean(player?.playing) && (intent || fade != null),
    release() {
      stopFade()
      cancelPending()
      try { statusSubscription?.remove?.() } catch { /* 이미 풀림 */ }
      try { player?.remove() } catch { /* 이미 풀림 */ }
      statusSubscription = null
      player = null
      intent = false
      priming = false
      target = 0
      volume = 0
    },
  }
}
