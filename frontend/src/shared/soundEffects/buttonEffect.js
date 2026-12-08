// 핵심 확정 동작만 앱 하나의 플레이어를 공유한다.
const confirmationActions = new Set(['diary-create', 'invite-send', 'invite-accept'])
export function createButtonEffectBus() {
  let listener = null
  return {
    attach(play) { listener = play; return () => { if (listener === play) listener = null } },
    confirm(action) {
      if (!confirmationActions.has(action)) return
      try { Promise.resolve(listener?.('button-click')).catch(() => {}) } catch {}
    },
  }
}
export const buttonEffects = createButtonEffectBus()
