import { useEffect, useRef, useCallback, useMemo } from 'react'
import { AccessibilityInfo, AppState, Platform } from 'react-native'
import { createEffectController } from './effectController.js'
import { buttonEffects } from './buttonEffect.js'
import { effectVolume } from './effectPolicy.js'

const sources = {
  'page-turn': require('../../../assets/audio/effects/page-turn.wav'),
  'sticker-place': require('../../../assets/audio/effects/sticker-place.wav'),
  'photo-place': require('../../../assets/audio/effects/photo-place.wav'),
  'tape-place': require('../../../assets/audio/effects/tape-place.wav'),
  'paper-place': require('../../../assets/audio/effects/paper-place.wav'),
  'save-complete': require('../../../assets/audio/effects/save-complete.wav'),
  'diary-open': require('../../../assets/audio/effects/diary-open.wav'),
  'page-add': require('../../../assets/audio/effects/page-add.wav'),
  'intro-pop': require('../../../assets/audio/effects/intro-pop.wav'),
  'intro-writing': require('../../../assets/audio/effects/intro-writing.wav'),
  'button-click': require('../../../assets/audio/effects/button-click.wav'),
}
const androidPlacementSources = {
  'sticker-place': require('../../../assets/audio/effects/android/sticker-place.wav'),
  'photo-place': require('../../../assets/audio/effects/android/photo-place.wav'),
  'tape-place': require('../../../assets/audio/effects/android/tape-place.wav'),
  'paper-place': require('../../../assets/audio/effects/android/paper-place.wav'),
  'button-click': require('../../../assets/audio/effects/android/button-click.wav'),
  'intro-writing': require('../../../assets/audio/effects/android/intro-writing.wav'),
  'intro-pop': require('../../../assets/audio/effects/android/intro-pop.wav'),
  'page-turn': require('../../../assets/audio/effects/android/page-turn.wav'),
  'page-add': require('../../../assets/audio/effects/android/page-add.wav'),
  'save-complete': require('../../../assets/audio/effects/android/save-complete.wav'),
  'diary-open': require('../../../assets/audio/effects/android/diary-open.wav'),
}
const editorNames = Object.keys(sources).filter(name => !name.startsWith('intro-') && name !== 'button-click')
const introNames = ['intro-pop', 'intro-writing']
const buttonNames = ['button-click']

function useSoundControls(names, scopeKey) {
  const controller = useRef(null)
  useEffect(() => {
    let disposed = false, screenReader = null, configured = false
    let audio
    try {
      if (Platform.OS !== 'web' && !globalThis.expo?.modules?.ExpoAudio) return undefined
      audio = require('expo-audio')
    } catch { return undefined }
    // BGM과 같은 mixWithOthers를 사용하고 배경 재생 설정은 덮어쓰지 않는다.
    const current = createEffectController({
      canPlay: () => !disposed && screenReader !== true && AppState.currentState === 'active',
      isReady: () => configured && screenReader !== null,
      firstPlayDirect: names === editorNames && Platform.OS !== 'android',
      readyWaitMs: names === editorNames ? 1500 : 350,
      createPlayer: name => {
        const source = Platform.OS === 'android' ? androidPlacementSources[name] ?? sources[name] : sources[name]
        const player = audio.createAudioPlayer(source, { downloadFirst: names === editorNames })
        player.volume = effectVolume(name)
        return player
      },
    })
    controller.current = current
    Promise.resolve().then(() => audio.setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: Platform.OS === 'android' }))
      .then(() => { configured = true }).catch(() => {})
    AccessibilityInfo.isScreenReaderEnabled().then(value => { screenReader = value }).catch(() => {})
    const accessibility = AccessibilityInfo.addEventListener('screenReaderChanged', value => { screenReader = value; if (value) current.pause() })
    const state = AppState.addEventListener('change', value => { if (value !== 'active') current.pause() })
    // 짧은 효과음을 미리 준비하고 화면을 닫을 때 모두 해제한다.
    for (const name of names) current.prepare(name)
    return () => { disposed = true; accessibility.remove(); state.remove(); current.release(); if (controller.current === current) controller.current = null }
  }, [names, scopeKey])
  const play = useCallback(name => controller.current?.play(name) ?? Promise.resolve(false), [])
  const stop = useCallback(() => controller.current?.pause(), [])
  return useMemo(() => ({ play, stop }), [play, stop])
}

export function useInteractionSounds(scopeKey) { return useSoundControls(editorNames, scopeKey).play }
export function useIntroSounds() { return useSoundControls(introNames) }
export function useButtonSoundHost() {
  const { play } = useSoundControls(buttonNames)
  useEffect(() => buttonEffects.attach(play), [play])
}
export const useEditorSounds = useInteractionSounds
