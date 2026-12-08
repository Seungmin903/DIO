import { useEffect, useMemo, useRef } from 'react'
import { AccessibilityInfo, AppState, Platform } from 'react-native'
import { createWritingController } from './writingController.js'

const sources = {
  pencil: require('../../../assets/audio/writing/pencil.wav'),
  ball: require('../../../assets/audio/writing/ball.wav'),
  marker: require('../../../assets/audio/writing/marker.wav'),
  brush: require('../../../assets/audio/writing/brush.wav'),
}

export function useWritingSounds() {
  const controller = useRef(null)
  useEffect(() => {
    let audio, disposed = false, configured = false, screenReader = true
    try {
      if (Platform.OS !== 'web' && !globalThis.expo?.modules?.ExpoAudio) return undefined
      audio = require('expo-audio')
    } catch { return undefined }
    const current = createWritingController({
      canPlay: () => !disposed && configured && !screenReader && AppState.currentState === 'active',
      createPlayer: name => audio.createAudioPlayer(sources[name]),
    })
    controller.current = current
    current.prepare()
    Promise.resolve().then(() => audio.setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: Platform.OS === 'android' }))
      .then(() => { configured = true }).catch(() => {})
    AccessibilityInfo.isScreenReaderEnabled().then(value => { screenReader = value }).catch(() => {})
    const accessibility = AccessibilityInfo.addEventListener('screenReaderChanged', value => { screenReader = value; if (value) current.stop() })
    const state = AppState.addEventListener('change', value => { if (value !== 'active') current.stop() })
    return () => {
      disposed = true; accessibility.remove(); state.remove(); current.release()
      if (controller.current === current) controller.current = null
    }
  }, [])
  return useMemo(() => ({
    begin: (...args) => controller.current?.begin(...args),
    move: (...args) => controller.current?.move(...args),
    end: (...args) => controller.current?.end(...args),
    stop: () => controller.current?.stop(),
  }), [])
}
