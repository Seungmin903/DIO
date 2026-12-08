// 재생 실패는 편집 동작으로 전파하지 않는다. 빠른 연속 입력은 겹쳐 쌓지 않는다.
export function createEffectController({ createPlayer, now = Date.now, canPlay = () => true, isReady = () => true, schedule = setTimeout, cancel = clearTimeout, maxWaitMs = 350, readyWaitMs = maxWaitMs, firstPlayDirect = false }) {
  const players = new Map(), busy = new Set(), last = new Map()
  const started = new Set()
  const pending = new Set()
  let released = false, generation = 0
  const valid = token => !released && token === generation && canPlay()
  const ready = player => isReady() && (player.currentStatus?.isLoaded ?? player.isLoaded)
  const waitReady = (player, token) => new Promise(resolve => {
    let timer, elapsed = 0, done = false
    const finish = result => { if (done) return; done = true; if (timer != null) cancel(timer); pending.delete(abort); resolve(result) }
    const abort = () => finish(false)
    const tick = () => {
      try {
        if (!valid(token)) return finish(false)
        if (ready(player)) return finish(true)
        if (elapsed >= readyWaitMs) return finish(false)
        const delay = Math.min(20, readyWaitMs - elapsed)
        elapsed += delay; timer = schedule(tick, delay)
      } catch { finish(false) }
    }
    pending.add(abort); tick()
  })
  const seek = player => new Promise(resolve => {
    let timer, done = false
    const finish = result => { if (done) return; done = true; if (timer != null) cancel(timer); pending.delete(abort); resolve(result) }
    const abort = () => finish(false)
    pending.add(abort)
    timer = schedule(abort, maxWaitMs)
    try { Promise.resolve(player.seekTo(0)).then(() => finish(true), abort) } catch { abort() }
  })
  const abortPending = () => { for (const abort of [...pending]) abort() }
  return {
    prepare(name) {
      if (released || players.has(name)) return
      try { players.set(name, createPlayer(name)) } catch {}
    },
    async play(name) {
      const allowed = canPlay()
      if (released || !allowed || busy.has(name) || now() - (last.get(name) ?? -Infinity) < 90) return false
      busy.add(name)
      const requestGeneration = generation
      try {
        let player = players.get(name)
        if (!player) { player = createPlayer(name); players.set(name, player) }
        // Android의 isLoaded는 재생 완료(STATE_ENDED) 때 false가 된다.
        // 완료된 음원도 로드된 것으로 보고 처음으로 되감아 다시 재생한다.
        if (!ready(player) && !await waitReady(player, requestGeneration)) return false
        if (!valid(requestGeneration)) return false
        // A fresh player already starts at zero. Avoid putting the first local WAV back into buffering.
        if (!firstPlayDirect || started.has(name)) {
          player.pause()
          if (!await seek(player) || !valid(requestGeneration)) return false
        }
        player.play()
        started.add(name)
        last.set(name, now())
        return true
      } catch { return false }
      finally { busy.delete(name) }
    },
    pause() { generation++; abortPending(); for (const player of players.values()) { try { player.pause() } catch {} } },
    release() {
      released = true
      abortPending()
      for (const player of players.values()) { try { player.remove() } catch {} }
      players.clear()
      started.clear()
    },
  }
}
