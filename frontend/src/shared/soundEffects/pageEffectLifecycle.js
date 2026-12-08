// 파일 로딩 때문에 첫 열기 소리가 유실되지 않게 짧게 재시도한다.
// 취소 뒤에는 타이머를 해제하고 새 재생 요청을 보내지 않는다.
export function deferOpeningEffect(play, { schedule = setTimeout, cancel = clearTimeout, attempts = 12 } = {}) {
  let stopped = false, timer, remaining = attempts
  const attempt = async () => {
    if (stopped) return
    const played = await play('diary-open')
    if (!stopped && !played && --remaining > 0) timer = schedule(attempt, 80)
  }
  void attempt()
  return () => { stopped = true; if (timer != null) cancel(timer) }
}

// 로컬 추가·복제는 reducer 반영과 디스크 저장 모두 확인한다.
export function createPageAdditionEffect() {
  let pending = null
  return {
    begin(pages, count = 1) { pending = { ids: new Set(pages.map(page => page.id)), count } },
    cancel() { pending = null },
    update(pages, status) {
      if (!pending) return false
      if (status === 'error' || status === 'load-error') { pending = null; return false }
      const added = pages.filter(page => !pending.ids.has(page.id)).length
      if (added < pending.count || status !== 'saved') return false
      pending = null
      return true
    },
  }
}
