// Each pulse means this input actually erased new content, not merely touched an old ID.
export function createEraserController({ createPlayer, canPlay = () => true, schedule = setTimeout, cancel = clearTimeout }) {
  let player = null, playing = false, released = false, timer = null
  const stop = () => {
    if (timer != null) cancel(timer)
    timer = null
    if (playing) { try { player?.pause() } catch {} }
    playing = false
  }
  return {
    prepare() {
      if (released || player) return
      try { player = createPlayer(); player.loop = true; player.volume = 1 } catch {}
    },
    update(changed) {
      if (!changed || released || !canPlay()) { stop(); return }
      try {
        if (!(player?.currentStatus?.isLoaded ?? player?.isLoaded)) { stop(); return }
        if (!playing) { player.play(); playing = true }
        if (timer != null) cancel(timer)
        // No move events arrive when held still. Do not let the loop continue indefinitely.
        timer = schedule(stop, 60)
      } catch { stop() }
    },
    stop,
    release() { stop(); released = true; try { player?.remove() } catch {}; player = null },
  }
}
