import { Platform } from 'react-native'

// 다른 앱(음악 · 동영상)이 지금 소리를 내고 있는지(modules/dio-audio-session).
// 모듈이 없는 빌드(예전 개발 앱 · Expo Go · 웹)에서는 알 수 없으므로 false(우리 BGM 을 튼다).
// 안드로이드 값은 우리 소리도 세므로, 우리 BGM 이 멈춰 있을 때만 묻는다(BackgroundMusicHost).
let module
const audioSession = () => {
  if (Platform.OS === 'web') return null
  if (module === undefined) module = globalThis.expo?.modules?.DioAudioSession ?? null
  return module
}

export function isOtherAudioPlaying() {
  try { return audioSession()?.isOtherAudioPlaying?.() === true } catch { return false }
}
