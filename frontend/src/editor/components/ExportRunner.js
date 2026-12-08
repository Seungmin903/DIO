import { exportWasSaved, allExportsSaved } from '../../shared/soundEffects/effectPolicy.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { colors } from '../../shared/theme'
import PageImageSurface from './PageImageSurface'
import { usePageImageRenderer } from '../hooks/usePageImageRenderer'
import { savePngFile } from '../utils/savePngFile'
import { savePdfFile } from '../utils/savePdfFile'
import { saveGifFile } from '../utils/gifFileIO'
import { generatePdf } from '../utils/pdfExport'
import { createPageGif } from '../utils/createPageGif'
import { pngSaveError } from '../utils/pngFileSave.js'
import { pdfSaveError, pdfSaveMessage } from '../utils/pdfFileSave.js'

const savedMessage = (outcome, what) => outcome.destination === 'photos' ? `${what}를 사진첩에 저장했어요.`
  : outcome.status === 'download-started' ? `${what} 다운로드를 시작했어요.` : `${what}를 저장했어요.`

/**
 * 내보내기를 화면 없이 만든다. 찍을 페이지는 편집 화면 뒤(같은 바탕색으로 가린 곳)에 그려 캡처하고,
 * 다 만들면 바로 저장(웹은 다운로드, 기기는 사진첩·저장 창)한다. 진행은 onProgress, 끝나면 onFinish({ message } | { error }).
 * job: { kind: 'png' | 'gif', snapshot } 또는 { kind: 'pdf', snapshots }. job 이 바뀌거나 사라지면 진행 중인 작업을 멈춘다.
 */
export default function ExportRunner({ job, onProgress, onFinish }) {
  const { renderPageImage, surface } = usePageImageRenderer()
  const screen = useWindowDimensions()
  const [frameJob, setFrameJob] = useState(null)
  const nextId = useRef(0), alive = useRef(true)
  const callbacks = useRef({ onProgress, onFinish })
  callbacks.current = { onProgress, onFinish }

  // GIF 장면 하나를 그려 찍는다 (준비가 끝난 snapshot 을 그대로 쓴다)
  const renderFrame = useCallback((frame, { signal }) => new Promise((resolve, reject) => {
    const id = ++nextId.current
    const done = (fn) => (value) => { if (alive.current) setFrameJob((current) => current?.id === id ? null : current); fn(value) }
    setFrameJob({ id, snapshot: frame, signal, resolve: done(resolve), reject: done(reject), onCaptureStart() {} })
  }), [])

  useEffect(() => {
    alive.current = true
    if (!job) return undefined
    const controller = new AbortController(), { signal } = controller
    const progress = (ratio) => { if (!signal.aborted) callbacks.current.onProgress?.(Math.max(0, Math.min(1, ratio))) }
    const owned = []
    const run = async () => {
      if (job.kind === 'png') {
        progress(0)
        const output = await renderPageImage(job.snapshot, { signal })
        owned.push(output)
        if (signal.aborted) return
        try {
          const outcome = await savePngFile(output, job.snapshot.fileName, { picker: false })
          const message = savedMessage(outcome, 'PNG')
          if (job.snapshot.region && (output.diagnostics?.upscaled || output.diagnostics?.rasterWarnings?.length)) {
            return { message: `${message} 확대된 글씨나 사진이 흐릴 수 있어요.`, saved: exportWasSaved(outcome) }
          }
          return { message, saved: exportWasSaved(outcome) }
        }
        catch (error) { throw new Error(pngSaveError(error)) }
      }
      if (job.kind === 'gif') {
        // 원본 GIF 장면 풀기도 오래 걸릴 수 있어 몫을 넉넉히 준다
        const weights = { decode: [0, 0.25], capture: [0.25, 0.6], encode: [0.85, 0.15] }
        const output = await createPageGif(job.snapshot, { renderFrame, signal, onProgress: ({ phase, done, total }) => progress(weights[phase][0] + weights[phase][1] * (total ? done / total : 0)) })
        owned.push(output)
        try {
          const outcome = await saveGifFile(output, job.snapshot.fileName, { picker: false })
          return { message: savedMessage(outcome, 'GIF'), saved: exportWasSaved(outcome) }
        }
        catch (error) { throw new Error(pngSaveError(error)) }
      }
      // PDF: 페이지가 많으면 여러 파일을 차례로 만든 뒤 차례로 저장한다
      const total = job.snapshots.reduce((sum, s) => sum + s.pages.length, 0)
      let before = 0
      const outputs = []
      for (const snapshot of job.snapshots) {
        const output = await generatePdf(snapshot, { signal, renderPageImage, onProgress: ({ ratio }) => progress(0.95 * (before + ratio * snapshot.pages.length) / total) })
        owned.push(output); outputs.push(output)
        before += snapshot.pages.length
      }
      let outcome
      const outcomes = []
      for (const [index, output] of outputs.entries()) {
        progress(0.95 + 0.05 * index / outputs.length)
        await new Promise(resolve => setTimeout(resolve, 0))
        if (signal.aborted) return

        try { outcome = await savePdfFile(output, { picker: false }) } catch (error) { throw new Error(pdfSaveError(error)) }
        outcomes.push(outcome)
        if (outcome.status === 'cancelled') return { message: pdfSaveMessage(outcome), saved: false }
        progress(0.95 + 0.05 * (index + 1) / outputs.length)
      }
      return { message: outputs.length > 1 ? `PDF ${outputs.length}개 · ${pdfSaveMessage(outcome)}` : pdfSaveMessage(outcome), saved: allExportsSaved(outcomes) }
    }
    run().then((result) => { if (!signal.aborted) callbacks.current.onFinish(result ?? { saved: false }) })
      .catch((error) => { if (!signal.aborted) callbacks.current.onFinish({ error: error?.message || '내보내지 못했어요. 다시 시도해 주세요.' }) })
      .finally(() => owned.forEach((output) => { try { output.dispose() } catch {} }))
    return () => { alive.current = false; controller.abort() }
  }, [job, renderPageImage, renderFrame])

  if (!job) return null
  // 찍는 영역을 페이지보다 크게 둔다. 화면 크기에 맞춰 줄여 그린 뒤 키워 찍으면 흐려진다 (화면 밖은 어차피 가려져 있다)
  const pages = job.snapshots ? job.snapshots.flatMap((s) => s.pages) : [job.snapshot]
  const area = { width: Math.max(screen.width, ...pages.map((p) => p.width)), height: Math.max(screen.height, ...pages.map((p) => p.height)) }
  return <View pointerEvents="none" style={[styles.stage, area]}>
    {surface}
    {frameJob && <PageImageSurface key={frameJob.id} job={frameJob} />}
    {/* 찍는 페이지가 비쳐 보이지 않게 편집 화면 바탕색으로 덮는다 (캡처는 페이지 영역만 찍어서 영향이 없다) */}
    <View style={[StyleSheet.absoluteFill, styles.cover]} />
  </View>
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', left: 0, top: 0 },
  cover: { backgroundColor: colors.surfaceSoft },
})
