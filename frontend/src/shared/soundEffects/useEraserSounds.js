import { useEffect, useMemo, useRef } from 'react'
import { AccessibilityInfo, AppState, Platform } from 'react-native'
import { createEraserController } from './eraserController.js'

const source = require('../../../assets/audio/eraser/eraser.wav')
const ERASER_AUDIO_ENABLED = true

export function useEraserSounds() {
  const controller = useRef(null)
  useEffect(() => {
    if (!ERASER_AUDIO_ENABLED) return undefined
    let audio, disposed = false, configured = false, screenReader = true
    try {
      if (Platform.OS !== 'web' && !globalThis.expo?.modules?.ExpoAudio) return undefined
      audio = require('expo-audio')
    } catch { return undefined }
    const current = createEraserController({
      canPlay: () => !disposed && configured && !screenReader && AppState.currentState === 'active',
      createPlayer: () => audio.createAudioPlayer(source),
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
  return useMemo(() => ({ update: changed => controller.current?.update(changed), stop: () => controller.current?.stop() }), [])
}
