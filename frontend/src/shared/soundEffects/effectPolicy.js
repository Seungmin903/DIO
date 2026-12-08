// 다운로드 시작이나 공유 창 종료는 실제 저장 성공이 아니다.
export const exportWasSaved = outcome => outcome?.status === 'saved'
export const allExportsSaved = outcomes => outcomes.length > 0 && outcomes.every(exportWasSaved)
export function decorPlacementEffect(item) {
  if (item?.widget === 'dday') return 'photo-place'
  if (item?.kind === 'tape') return 'tape-place'
  if (item?.kind === 'memo') return 'paper-place'
  if (item?.kind === 'photo' || item?.kind === 'frame') return 'photo-place'
  if (item?.kind === 'sticker' && !item.widget) return 'sticker-place'
  return null
}

// Only attachment sounds are reduced; navigation, intro and completion sounds keep their level.
export const effectVolume = name => ['sticker-place', 'photo-place', 'tape-place', 'paper-place'].includes(name) ? 0.45 * 0.85 : 0.45
