// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Blob, File } from 'node:buffer'
import { createHash } from 'node:crypto'
import { unzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFileQueue, type FileQueue } from '@/lib/useFileQueue'
import { getTool } from '@/lib/tools'
import { downloadBlob, prepareDownloadZip } from '@/lib/downloads'
import { formatBytes, savingsLabel } from '@/lib/format'
import type { ImageInspection } from '@/lib/types'

// These deterministic containers exercise byte transport, not codec quality.
// The independent browser benchmark decodes and measures real encoded images.
function jpegBytes(length: number) {
  const bytes = new Uint8Array(length)
  for (let i = 0; i < length; i++) bytes[i] = i % 251
  bytes.set([255, 216, 255, 192, 0, 17, 8, 0, 100, 0, 200, 3, 1, 17, 0, 2, 17, 1, 3, 17, 1, 255, 218])
  bytes.set([255, 217], length - 2)
  return bytes
}
const hash = async (blob: globalThis.Blob) => createHash('sha256').update(new Uint8Array(await blob.arrayBuffer())).digest('hex')
const inspection: ImageInspection = {
  inputWidth: 200, inputHeight: 100, outputWidth: 200, outputHeight: 100,
  inputFormat: 'jpeg', outputFormat: 'jpeg', elapsedMs: 1,
  encoder: 'Controlled transport fixture', metadataNote: 'Transport fixture; no codec-quality claim.',
}
class TransportWorker {
  static instances: TransportWorker[] = []
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: (() => void) | null = null
  terminate = vi.fn()
  postMessage = vi.fn()
  constructor() { TransportWorker.instances.push(this) }
  finish(blob: globalThis.Blob) {
    const { jobId } = this.postMessage.mock.calls.at(-1)![0]
    this.onmessage?.({ data: { jobId, type: 'result', result: { blob, inspection, outcome: 'reduced' } } } as MessageEvent)
  }
}
let root: Root, container: HTMLDivElement, queue: FileQueue
function Harness() { queue = useFileQueue(getTool('jpg-compressor')!); return null }
beforeEach(async () => {
  vi.stubGlobal('File', File); vi.stubGlobal('Blob', Blob)
  vi.stubGlobal('Worker', TransportWorker)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div'); document.body.append(container)
  root = createRoot(container)
  await act(async () => root.render(<Harness />))
})
afterEach(async () => {
  await act(async () => root.unmount())
  window.dispatchEvent(new Event('pagehide'))
  container.remove(); TransportWorker.instances = []
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers()
})

describe('exact image bytes across upload, queue, worker and downloads', () => {
  it('keeps the selected 2,140,123-byte File unchanged through dispatch, result storage, individual download and ZIP extraction', async () => {
    const original = new File([jpegBytes(2_140_123)], 'original.jpg', { type: 'image/jpeg' }) as unknown as globalThis.File
    const output = new Blob([jpegBytes(315_137)], { type: 'image/jpeg' }) as unknown as globalThis.Blob
    const originalHash = await hash(original), outputHash = await hash(output)
    await act(async () => { queue.addFiles([original]); await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(queue.items[0].status).toBe('queued')
    expect(queue.items[0].file).toBe(original)
    expect(queue.items[0].originalSize).toBe(2_140_123)
    expect(formatBytes(queue.items[0].originalSize)).toBe('2.04 MB')
    await act(async () => {
      queue.runAll()
      await vi.waitFor(() => expect(TransportWorker.instances).toHaveLength(1))
    })
    const worker = TransportWorker.instances[0]
    const request = worker.postMessage.mock.calls[0][0]
    expect(request.file).toBe(original)
    expect(request.file.size).toBe(2_140_123)
    expect(await hash(request.file)).toBe(originalHash)
    await act(async () => { worker.finish(output); await new Promise(resolve => setTimeout(resolve, 0)) })
    const item = queue.items[0]
    expect(item.status).toBe('completed')
    expect(item.file).toBe(original)
    expect(item.originalSize).toBe(2_140_123)
    expect(item.artifact?.sourceBytes).toBe(2_140_123)
    expect(item.result?.blob).toBe(output)
    expect(item.outputSize).toBe(315_137)
    expect(queue.resultItems[0].originalSize).toBe(2_140_123)
    expect(queue.resultItems[0].outputSize).toBe(315_137)
    expect(savingsLabel(item.originalSize, item.outputSize!)).toBe('85.3% smaller')
    expect(await hash(item.file)).toBe(originalHash)

    const createUrl = vi.fn().mockReturnValue('blob:exact-output')
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: createUrl, revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.useFakeTimers()
    downloadBlob(item.result!.blob, item.result!.filename)
    expect(createUrl).toHaveBeenCalledExactlyOnceWith(output)
    expect(await hash(createUrl.mock.calls[0][0])).toBe(outputHash)
    vi.runOnlyPendingTimers(); vi.useRealTimers()

    const zip = await prepareDownloadZip(queue.resultItems)
    const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()))
    expect(Object.keys(entries)).toEqual(['original-compressed.jpg'])
    expect(entries['original-compressed.jpg'].byteLength).toBe(315_137)
    expect(createHash('sha256').update(entries['original-compressed.jpg']).digest('hex')).toBe(outputHash)
    expect(await hash(original)).toBe(originalHash)
  })

  it('calculates savings from integer bytes even when both rounded MB labels are identical', () => {
    expect(formatBytes(2_140_123)).toBe('2.04 MB')
    expect(formatBytes(2_140_122)).toBe('2.04 MB')
    expect(savingsLabel(2_140_123, 2_140_122)).toBe('<0.1% smaller')
    expect(savingsLabel(2_140_122, 2_140_123)).toBe('<0.1% larger')
    expect(savingsLabel(2_140_123, 2_140_123)).toBe('0% reduction')
    expect(formatBytes(1_048_576)).toBe('1.00 MB')
    expect(formatBytes(1_000_000)).toBe('976.6 KB')
  })
})
