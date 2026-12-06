import { useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { BGM_STORAGE_KEY, DEFAULT_BGM_SETTINGS, normalizeBgmSettings, parseBgmSettings } from './bgmPolicy'

// 배경음악 설정(내 공간 → 설정 → 소리). 기기에 저장된다(계정과 무관, 게스트도 같다).
// 저장값을 읽기 전에는 기본값(켬 · 보통)이고, 읽은 뒤 loaded 가 true 가 된다. 재생은 loaded 뒤에 시작한다(끈 사람에게 첫 몇 초가 들리지 않게).

const listeners = new Set()
let settings = { ...DEFAULT_BGM_SETTINGS }
let loaded = false
let touched = false
let snapshot = { ...settings, loaded }
const notify = () => {
  snapshot = { ...settings, loaded }
  listeners.forEach(listener => listener())
}

try {
  AsyncStorage.getItem(BGM_STORAGE_KEY).then(raw => {
    if (!touched) settings = parseBgmSettings(raw)
  }).catch(() => {}).finally(() => { loaded = true; notify() })
} catch { loaded = true; snapshot = { ...settings, loaded } /* 저장소를 못 읽으면 기본값 */ }

const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener) }

export const getBgmSettings = () => snapshot

/** patch: { enabled?, volume? }. 사용자가 직접 바꾼 값이므로 chosen 을 켠다. */
export const setBgmSettings = patch => {
  touched = true
  loaded = true
  settings = normalizeBgmSettings({ ...settings, ...patch, chosen: true })
  notify()
  try { AsyncStorage.setItem(BGM_STORAGE_KEY, JSON.stringify(settings)).catch(() => {}) } catch { /* 저장 실패는 이번 실행에서만 유지 */ }
}

/** { enabled, volume, chosen, loaded } */
export const useBgmSettings = () => useSyncExternalStore(subscribe, getBgmSettings, getBgmSettings)
