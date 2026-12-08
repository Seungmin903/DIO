// 애니메이션 시계에 맞추며 지연된 프레임에서 지나간 소리를 몰아서 재생하지 않는다.
export function createIntroEffects({ play, stop, popAt, letterSlots }) {
  let cancelled = false, popped = false, activeLetter = -1
  const started = new Set()
  return {
    update(time) {
      if (cancelled) return
      if (!popped && time >= popAt) {
        popped = true
        if (time < popAt + 150) void play('intro-pop')
      }
      const index = letterSlots.findIndex(([start, end]) => time >= start && time < end)
      if (index === activeLetter) return
      if (activeLetter !== -1) stop()
      activeLetter = index
      if (index !== -1 && !started.has(index)) {
        started.add(index)
        void play('intro-writing')
      }
    },
    cancel() { cancelled = true; stop() },
  }
}
