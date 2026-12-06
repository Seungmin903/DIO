import { useEffect, useState } from 'react'
import { AccessibilityInfo, Platform } from 'react-native'

/**
 * 화면 읽기(VoiceOver · TalkBack)가 켜져 있는지. 켜져 있고 사용자가 직접 켠 적이 없으면 배경음악을 틀지 않는다(음성 안내와 겹치지 않게).
 * 웹은 늘 false: 브라우저는 화면 읽기 사용을 알려 주지 않고, react-native-web 의 isScreenReaderEnabled 는 언제나 true 를 돌려준다
 * (그대로 쓰면 웹에서는 배경음악이 한 번도 나지 않는다).
 */
export function useScreenReader() {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    if (Platform.OS === 'web') return undefined
    let alive = true
    AccessibilityInfo.isScreenReaderEnabled?.().then(value => { if (alive) setEnabled(value === true) }).catch(() => {})
    const subscription = AccessibilityInfo.addEventListener?.('screenReaderChanged', value => setEnabled(value === true))
    return () => { alive = false; subscription?.remove?.() }
  }, [])
  return enabled
}

let adjustable
/** 배경음악 크기를 바꿀 수 있는 환경인지. iOS 사파리(웹)는 자바스크립트로 음량을 바꿀 수 없어(늘 1) 크기 설정을 숨긴다. */
export function bgmVolumeAdjustable() {
  if (Platform.OS !== 'web') return true
  if (adjustable !== undefined) return adjustable
  try {
    const probe = new globalThis.Audio()
    probe.volume = 0.5
    adjustable = Math.abs(probe.volume - 0.5) < 0.01
  } catch { adjustable = true }
  return adjustable
}
