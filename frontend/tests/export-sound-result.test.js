import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { exportWasSaved, allExportsSaved, decorPlacementEffect, effectVolume } from '../src/shared/soundEffects/effectPolicy.js'
const require = createRequire(import.meta.url), expo = createRequire(require.resolve('expo/package.json'))
const code = expo('@babel/core').transformSync(readFileSync(new URL('../src/editor/components/ExportRunner.js', import.meta.url), 'utf8'), {
  configFile: false, babelrc: false, plugins: [[expo.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }], expo.resolve('@babel/plugin-transform-modules-commonjs')],
}).code
function fixture(kind, statuses, { failure = false } = {}) {
  let cleanup, finish, disposed = 0
  const finished = new Promise(resolve => { finish = resolve })
  const output = () => ({ fileName: 'test.pdf', dispose() { disposed++ } })
  const save = async () => { if (failure) throw Error('disk full'); return { status: statuses.shift(), fileName: 'test.pdf' } }
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)(id => {
    if (id === 'react') return { useCallback: fn => fn, useRef: value => ({ current: value }), useState: () => [null, () => {}], useEffect: fn => { cleanup = fn() } }
    if (id === 'react-native') return { View: 'view', StyleSheet: { create: x => x }, useWindowDimensions: () => ({ width: 100, height: 100 }) }
    if (id === 'react/jsx-runtime') return require(id)
    if (id.endsWith('/effectPolicy.js')) return { exportWasSaved, allExportsSaved }
    if (id.endsWith('/theme')) return { colors: {} }
    if (id.endsWith('/usePageImageRenderer')) return { usePageImageRenderer: () => ({ renderPageImage: async () => output(), surface: null }) }
    if (id.endsWith('/savePngFile')) return { savePngFile: save }
    if (id.endsWith('/savePdfFile')) return { savePdfFile: save }
    if (id.endsWith('/gifFileIO')) return { saveGifFile: save }
    if (id.endsWith('/pdfExport')) return { generatePdf: async () => output() }
    if (id.endsWith('/createPageGif')) return { createPageGif: async () => output() }
    if (id.endsWith('/pngFileSave.js')) return { pngSaveError: () => 'failed' }
    if (id.endsWith('/pdfFileSave.js')) return { pdfSaveError: () => 'failed', pdfSaveMessage: outcome => outcome.status }
    return { __esModule: true, default: 'surface' }
  }, mod, mod.exports)
  const snapshot = { pages: [{ width: 100, height: 100 }], width: 100, height: 100 }
  const job = kind === 'pdf' ? { kind, snapshots: [snapshot, snapshot] } : { kind, snapshot }
  mod.exports.default({ job, onFinish: finish })
  return { finished, cleanup: () => cleanup(), get disposed() { return disposed } }
}
for (const kind of ['png', 'gif', 'pdf']) {
  for (const status of ['saved', 'cancelled', 'share-finished', 'download-started']) {
    test(`${kind}: ${status} 결과를 저장 성공과 구분한다`, async () => {
      const ui = fixture(kind, [status, status])
      const result = await ui.finished
      assert.equal(result.saved, status === 'saved')
      ui.cleanup()
    })
  }
  test(`${kind}: 실패하면 완료 신호를 보내지 않는다`, async () => {
    const ui = fixture(kind, [], { failure: true })
    const result = await ui.finished
    assert.equal(result.error, 'failed'); assert.notEqual(result.saved, true)
    ui.cleanup()
  })
}
test('PDF 여러 개 중 뒤의 파일을 취소하면 전체 완료가 아니다', async () => {
  const ui = fixture('pdf', ['saved', 'cancelled'])
  assert.equal((await ui.finished).saved, false)
  ui.cleanup()
})
test('내보내기 작업 취소 뒤 저장이 끝나도 완료 콜백은 호출하지 않는다', async () => {
  const ui = fixture('png', ['saved']); ui.cleanup()
  const result = await Promise.race([ui.finished, new Promise(resolve => setTimeout(() => resolve('cancelled'), 20))])
  assert.equal(result, 'cancelled')
})
test('사진·테이프·메모지 부착음은 구분하고 일반 위젯에는 추가하지 않는다', () => {
  for (const [kind, effect] of [['photo', 'photo-place'], ['frame', 'photo-place'], ['tape', 'tape-place'], ['memo', 'paper-place'], ['sticker', 'sticker-place']]) assert.equal(decorPlacementEffect({ kind }), effect)
  assert.equal(decorPlacementEffect({ kind: 'sticker', widget: 'dday' }), 'photo-place')
  for (const style of ['label', 'ticket', 'stamp']) assert.equal(decorPlacementEffect({ widget: 'dday', style }), 'photo-place')
  assert.equal(decorPlacementEffect({ kind: 'sticker', widget: 'unknown' }), null)
  assert.equal(allExportsSaved([]), false)
})

test('부착음만 15% 낮추고 인트로·넘김·저장·버튼 음량은 유지한다', () => {
  for (const name of ['sticker-place', 'photo-place', 'tape-place', 'paper-place']) assert.equal(effectVolume(name), 0.3825)
  for (const name of ['intro-pop', 'intro-writing', 'page-turn', 'diary-open', 'page-add', 'save-complete', 'button-click']) assert.equal(effectVolume(name), 0.45)
})
