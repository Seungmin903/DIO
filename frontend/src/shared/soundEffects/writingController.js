// 입력 이벤트에서는 좌표·목표 음량만 계산한다. 네이티브 오디오 갱신은 25fps로 제한한다.
export const writingSoundFor = kind => ({ pencil: 'pencil', ball: 'ball', calligraphy: 'ball', dashed: 'ball', dotted: 'ball', glass: 'ball', taperBrush: 'brush', highlighter: 'marker' })[kind] ?? null
const limits = { pencil: 0.30303, ball: 0.25974, marker: 0.21645, brush: 0.36 }

export function createWritingController({ createPlayer, canPlay = () => true, now = Date.now, schedule = setTimeout, cancel = clearTimeout }) {
  const players = new Map()
  let released = false, drawing = false, timer = null, tool = null, previous = null, direction = null
  let movingAt = -Infinity, desired = 0, volume = 0, playing = null
  const pausePlayer = name => {
    if (!name) return
    try { const player = players.get(name); if (player) { player.volume = 0; player.pause() } } catch {}
  }
  const stop = () => {
    if (timer != null) cancel(timer)
    timer = null
    pausePlayer(playing)
    playing = null; tool = null; previous = null; direction = null; desired = 0; volume = 0; drawing = false
  }
  const frame = () => {
    timer = null
    if (released || !canPlay()) { stop(); return }
    if (now() - movingAt > 80) desired = 0
    // 로딩이 늦어도 펜을 뗀 뒤 새로운 재생을 시작하지 않는다.
    if (desired === 0 && !playing) { volume = 0; return }
    volume += (desired - volume) * 0.7
    if (volume < 0.002 && desired === 0) {
      pausePlayer(playing); playing = null; volume = 0
      return
    }
    try {
      const player = players.get(tool)
      if (player && (player.currentStatus?.isLoaded ?? player.isLoaded)) {
        player.volume = volume
        if (playing !== tool) { pausePlayer(playing); player.play(); playing = tool }
      }
    } catch { stop(); return }
    timer = schedule(frame, 40)
  }
  return {
    prepare() {
      if (released) return
      for (const name of Object.keys(limits)) {
        if (players.has(name)) continue
        try {
          const player = createPlayer(name)
          player.loop = true; player.volume = 0
          players.set(name, player)
        } catch {}
      }
    },
    begin(kind, point) {
      stop()
      if (released || !canPlay()) return
      tool = writingSoundFor(kind)
      drawing = Boolean(tool)
      previous = tool ? point : null
    },
    move(point, { inside = true } = {}) {
      if (released || !tool || !drawing) return
      if (!canPlay()) { stop(); return }
      if (!inside) { previous = null; direction = null; desired = 0; return }
      if (!previous) { previous = point; return }
      const dx = point.x - previous.x, dy = point.y - previous.y
      const distance = Math.hypot(dx, dy)
      if (!Number.isFinite(distance) || distance < 0.75) return
      const elapsed = Math.max(1, Math.min(100, point.time - previous.time || 16))
      const nextDirection = { x: dx / distance, y: dy / distance }
      const turn = direction ? Math.acos(Math.max(-1, Math.min(1, direction.x * nextDirection.x + direction.y * nextDirection.y))) / Math.PI : 0
      const speed = Math.min(1, distance / elapsed / 1.2)
      // 긴 획은 일정하게, 짧은 필기의 방향 전환에는 음량을 낮춰 마찰 리듬을 만든다.
      desired = limits[tool] * (0.35 + 0.65 * Math.sqrt(speed)) * (1 - 0.65 * turn)
      previous = point; direction = nextDirection; movingAt = now()
      if (timer == null) frame()
    },
    end({ cancelled = false } = {}) {
      drawing = false; previous = null; direction = null; desired = 0
      if (cancelled) { stop(); return }
      if (playing && timer == null) frame()
    },
    stop,
    release() {
      stop(); released = true
      for (const player of players.values()) { try { player.remove() } catch {} }
      players.clear()
    },
  }
}
