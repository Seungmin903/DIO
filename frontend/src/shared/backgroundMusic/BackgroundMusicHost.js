import { useEffect, useRef, useState } from 'react'
import { AppState, Platform } from 'react-native'
import { createBgmController } from './bgmController'
import { useScreenReader } from './bgmEnvironment'
import { bgmGain, bgmShouldPlay } from './bgmPolicy'
import { useBgmSettings } from './bgmSettings'
import { BGM_TRACK } from './bgmTrack'
import { isOtherAudioPlaying } from './otherAudio'

// 다른 앱 소리를 다시 확인하는 간격. iOS 값은 우리 소리를 세지 않아 늘 확인하고, 안드로이드는 우리 BGM 이 멈춰 있을 때만 확인한다.
const OTHER_AUDIO_POLL_MS = 5000

/**
 * 앱 전체 배경음악(한 곡 반복). App.js 맨 위에 하나만 둔다. 화면을 그리지 않는다.
 * ready: 시작 화면(인트로)이 끝났는지.
 *
 * 오디오 세션(docs/background-music.md):
 * - iOS ambient(무음 스위치 · 화면 잠금이 BGM 을 끄고, 다른 앱 소리와 섞이며 멈추게 하지 않는다). 뒤로 가면 expo-audio 가 멈추고 돌아오면 다시 튼다.
 * - 안드로이드는 오디오 포커스를 잡지 않는다(mixWithOthers: 다른 앱 음악을 멈추거나 줄이지 않는다). 미디어 음량이 따로 있는 플랫폼이라
 *   무음 · 진동 모드에서도 튼다(게임 배경음과 같다). 뒤로 가고 돌아올 때는 여기서 직접 멈추고 튼다
 *   (다른 앱 소리를 우리 BGM 이 멈춰 있을 때 확인해야 해서 expo-audio 의 자동 재개를 쓰지 않는다).
 * - 다른 앱이 음악 · 동영상 소리를 내고 있으면 우리 BGM 은 그동안 틀지 않는다(설정값은 바꾸지 않는다).
 * - 웹은 첫 터치 · 키 입력 전에는 브라우저가 소리를 막으므로 그때까지 기다린다. 탭이 가려지면 멈춘다(react-native-web AppState).
 */
export default function BackgroundMusicHost({ ready }) {
  return loadExpoAudio() ? <BackgroundMusic ready={ready} /> : null
}

let expoAudio
/**
 * expo-audio 는 네이티브 모듈(ExpoAudio)이 있는 빌드에서만 불러온다. 이 기능 전에 만든 개발 앱으로 실행해도
 * 불러오는 순간 앱 전체가 멈추지 않고 배경음악만 빠진다(다른 로컬 모듈과 같은 방식).
 */
function loadExpoAudio() {
  if (expoAudio !== undefined) return expoAudio
  if (Platform.OS !== 'web' && !globalThis.expo?.modules?.ExpoAudio) { expoAudio = null; return expoAudio }
  try { expoAudio = require('expo-audio') } catch { expoAudio = null }
  return expoAudio
}

function BackgroundMusic({ ready }) {
  const settings = useBgmSettings()
  const foreground = useForeground()
  const screenReader = useScreenReader()
  // 앱이 켜져 있는 동안 하나만 쓴다(렌더 중에 ref 를 읽지 않도록 useState 로 한 번 만든다)
  const [controller] = useState(() => createBgmController({ createPlayer, configure }))

  const base = { settings, ready: ready && settings.loaded, foreground, screenReader }
  const otherAudio = useOtherAudio({ active: bgmShouldPlay(base), controller })
  const wanted = bgmShouldPlay({ ...base, otherAudio })
  const gestureNeeded = useWebGesture(wanted, controller)
  const play = wanted && !gestureNeeded
  const gain = bgmGain(settings.volume)

  useEffect(() => { controller.update({ play, gain, immediate: !foreground }) }, [controller, play, gain, foreground])
  // 이어폰을 뽑거나 전화가 끝난 뒤 플레이어가 멈춰 있으면 앱으로 돌아올 때 다시 키운다. 안드로이드는 앱 안에 있는 동안에도 5초마다 본다
  // (안드로이드 지침: 조작 버튼이 없는 게임 배경음은 이어폰을 뽑아도 계속 튼다. iOS 는 이어폰을 뽑으면 멈추는 것이 기대 동작이라 돌아올 때만)
  useEffect(() => {
    const resync = () => controller.resync()
    const subscription = AppState.addEventListener('change', next => { if (next === 'active') resync() })
    const timer = Platform.OS === 'android' ? setInterval(resync, OTHER_AUDIO_POLL_MS) : null
    return () => { subscription.remove(); if (timer) clearInterval(timer) }
  }, [controller])
  useEffect(() => () => controller.release(), [controller])
  return null
}

function createPlayer() {
  return loadExpoAudio().createAudioPlayer(BGM_TRACK, { updateInterval: 1000 })
}

function configure() {
  loadExpoAudio().setAudioModeAsync(Platform.OS === 'android' ? {
    playsInSilentMode: true,
    interruptionMode: 'mixWithOthers',
    shouldPlayInBackground: true, // 뒤로 가고 돌아오는 처리를 여기서 맡는다(앱이 뒤로 가면 useForeground 가 바로 멈춘다)
  } : {
    playsInSilentMode: false, // iOS ambient: 무음 스위치를 따른다
    interruptionMode: 'mixWithOthers',
    allowsRecording: false,
    shouldPlayInBackground: false, // iOS 는 무음 스위치를 따르면 뒤에서 틀 수 없다(expo-audio 가 함께 켜는 것을 막는다)
  }).catch(() => {})
}

/** 앱이 화면 앞에 있는지(웹은 탭이 보이는지). iOS 의 'inactive'(제어 센터 · 앱 전환 중)는 앞으로 본다. */
function useForeground() {
  const read = state => state !== 'background'
  const [foreground, setForeground] = useState(() => read(AppState.currentState))
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(read(state)))
    return () => subscription.remove()
  }, [])
  return foreground
}

/**
 * 다른 앱(음악 · 동영상)이 소리를 내고 있는지. active(우리 BGM 을 틀어도 되는 상태)가 될 때와 앱으로 돌아올 때 확인하고, 이후 5초마다 다시 본다.
 * 안드로이드 값은 우리 소리도 세므로 우리 BGM 이 나는 동안에는 이전 값을 그대로 둔다.
 */
function useOtherAudio({ active, controller }) {
  // checked: 이번에 틀 수 있게 된 뒤 한 번이라도 확인했는지. 확인 전에는 틀지 않는다(다른 앱 음악 위에서 잠깐이라도 커지지 않게)
  const [state, setState] = useState({ checked: false, playing: false })
  useEffect(() => {
    if (!active) return undefined
    const save = playing => setState(current => (current.checked && current.playing === playing ? current : { checked: true, playing }))
    const check = () => {
      // 우리 BGM 이 나는 중이면 안드로이드 값은 우리 소리를 센다. 소리가 난다는 건 직전 확인에서 다른 앱 소리가 없었다는 뜻이다
      if (Platform.OS === 'android' && controller.isSounding()) { setState(current => (current.checked ? current : { checked: true, playing: false })); return }
      save(isOtherAudioPlaying())
    }
    check()
    const timer = setInterval(check, OTHER_AUDIO_POLL_MS)
    // iOS 제어 센터에서 다른 앱 음악을 끄고 돌아오면 'inactive' → 'active' 다. 그때 바로 다시 본다
    const subscription = AppState.addEventListener('change', next => { if (next === 'active') check() })
    return () => { clearInterval(timer); subscription.remove(); setState({ checked: false, playing: false }) }
  }, [active, controller])
  return active && (!state.checked || state.playing)
}

/** 웹: 첫 터치 · 키 입력 전에는 소리를 낼 수 없다. 그 몸짓 안에서 플레이어를 한 번 틀어 두고(prime) 이후 정상으로 튼다. */
function useWebGesture(wanted, controller) {
  const [needed, setNeeded] = useState(Platform.OS === 'web')
  const wantedRef = useRef(wanted)
  useEffect(() => { wantedRef.current = wanted }, [wanted])
  useEffect(() => {
    if (!needed || typeof window === 'undefined') return undefined
    const events = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']
    const unlock = () => {
      if (wantedRef.current) controller.prime()
      events.forEach(name => window.removeEventListener(name, unlock, true))
      setNeeded(false)
    }
    events.forEach(name => window.addEventListener(name, unlock, true))
    return () => events.forEach(name => window.removeEventListener(name, unlock, true))
  }, [needed, controller])
  return needed
}
