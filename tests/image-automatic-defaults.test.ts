import { describe, expect, it, vi } from 'vitest'
import { estimateJpegQuality, inspectImageHeader } from '../workers/image-metadata.mjs'
import { sampleImageStructure } from '../workers/image-canvas.mjs'
import { runImagePipeline } from '../workers/image-pipeline.mjs'

// Actual Pillow-generated 8×6 JPEG, quality 75, 4:2:0. This fixture verifies
// source-container parsing; browser lab outputs cover decoded quality.
const JPEG75 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAGAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCHw54Bs/k5T8qKKK2w9SXJuXkuYYr6rH32f//Z'
const source = () => new File([Uint8Array.from(atob(JPEG75), value => value.charCodeAt(0))], 'own-gradient.jpg', { type: 'image/jpeg' })

function adapter({ structure = 'continuous-tone', outputBytes = 300, metadataBytes = 0 } = {}) {
  const encode = vi.fn(async () => ({ blob: outputBytes ? new Blob([new Uint8Array(outputBytes)], { type: 'image/jpeg' }) : source(), encoder: 'Policy-only test encoder' }))
  const losslessCandidate = vi.fn(async () => metadataBytes ? { blob: source().slice(0, metadataBytes, 'image/jpeg'), encoder: 'Lossless JPEG metadata cleanup' } : null)
  const close = vi.fn()
  return { encode, losslessCandidate, close, decode: vi.fn(async () => ({ sourceWidth: 8, sourceHeight: 6, hasAlpha: false, analyze: () => ({ structure }), encode, losslessCandidate, close, verify: async () => ({ width: 8, height: 6, hasAlpha: false }) })) }
}

describe('Automatic source-aware image policy', () => {
  it('recognizes a real standard-table JPEG without pretending custom tables carry a universal percentage', async () => {
    expect(await inspectImageHeader(source())).toMatchObject({ format: 'jpeg', width: 8, height: 6, jpegQualityEstimate: 75, jpegQualityEstimateKind: 'exact-annex-k-luma' })
    expect(estimateJpegQuality(Array(64).fill(17))).toBeUndefined()
    expect(estimateJpegQuality([0])).toBeUndefined()
    const bytes = new Uint8Array(await source().arrayBuffer())
    const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
    bytes[dqt + 6]++
    expect((await inspectImageHeader(new File([bytes], 'custom.jpg'))).jpegQualityEstimate).toBeUndefined()
  })

  it.each([['continuous-tone', .78], ['flat-edges', .82], ['mixed-detail', .88]])('selects one measured-policy encode for %s', async (structure, quality) => {
    const bytes = new Uint8Array(await source().arrayBuffer())
    const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
    bytes[dqt + 6]++ // custom/unknown source table; no source quality shortcut
    const input = new File([bytes, new Uint8Array(1000)], 'custom-table.jpg', { type: 'image/jpeg' })
    const codec = adapter({ structure, outputBytes: 0 })
    const result = await runImagePipeline(input, { mode: 'recommended' }, codec)
    expect(codec.encode).toHaveBeenCalledOnce()
    expect(codec.encode.mock.calls[0]).toEqual(structure === 'mixed-detail' ? ['jpeg', quality, 2, { preserveChroma: true }] : ['jpeg', quality, 2])
    expect(result.inspection).toMatchObject({ sampledStructure: structure, qualityUsed: quality, encodeAttempts: 1 })
  })

  it('recognizes the shipped MozJPEG table-3 family for repeat-generation protection', async () => {
    // Actual JPEG encoding carrying the published table-3 luma scaled to 78.
    const bytes = Uint8Array.from(atob('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcHBwcHBwgJCQgLDAsMCxAPDg4PEBkSExITEhklFxsXFxsXJSEoIR4hKCE7LykpLztFOjc6RVNKSlNpY2mJibj/2wBDARQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAGAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCDQfBVn8nK/lRRRV05PlWo8HXrexj+8l/Vj//Z'), value => value.charCodeAt(0))
    expect(await inspectImageHeader(new Blob([bytes]))).toMatchObject({ jpegQualityEstimate: 78, jpegQualityEstimateKind: 'exact-mozjpeg-3-luma' })
  })

  it('does not add a lossy generation to an existing recognized low-quality JPEG', async () => {
    const codec = adapter()
    const result = await runImagePipeline(source(), { mode: 'recommended' }, codec)
    expect(result.outcome).toBe('unchanged')
    expect(await result.blob.arrayBuffer()).toEqual(await source().arrayBuffer())
    expect(result.inspection).toMatchObject({ sourceQualityEstimate: 75, encodeAttempts: 0 })
    expect(codec.encode).not.toHaveBeenCalled()
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it('retains the existingTarget Size search even for recognized low-quality JPEGs', async () => {
    const codec = adapter()
    // The fake encoder intentionally returns non-image bytes. Reaching final
    // container rejection proves Automatic's retention did not bypass Target.
    await expect(runImagePipeline(source(), { mode: 'target', targetSize: 400 }, codec)).rejects.toMatchObject({ code: 'unsupported-image' })
    expect(codec.encode).toHaveBeenCalled()
  })

  it('does not run source-retention policy for an explicit advanced preset', async () => {
    const codec = adapter()
    await expect(runImagePipeline(source(), { mode: 'balanced' }, codec)).rejects.toMatchObject({ code: 'unsupported-image' })
    expect(codec.encode).toHaveBeenCalledWith('jpeg', .82, 2)
  })
})

describe('Bounded structural image measurements', () => {
  it('identifies flatsharp pixels without semantic image claims or modifying them', () => {
    const pixels = new Uint8ClampedArray(128 * 128 * 4)
    for (let pixel = 0; pixel < 128 * 128; pixel++) { const value = pixel % 128 < 64 ? 0 : 255; pixels.set([value, value, value, 255], pixel * 4) }
    const original = pixels.slice()
    const measured = sampleImageStructure(pixels, 128, 128)
    expect(measured.structure).toBe('flat-edges')
    expect(measured.sampledColors).toBe(2)
    expect(measured.samples).toBeLessThanOrEqual(16384)
    expect(pixels).toEqual(original)
  })

  it('keeps sampling bounded for extreme aspect ratios and observes cancellation', () => {
    const pixels = new Uint8ClampedArray(200000 * 4).fill(255)
    expect(sampleImageStructure(pixels, 200000, 1).samples).toBeLessThanOrEqual(16384)
    expect(() => sampleImageStructure(pixels, 200000, 1, () => true)).toThrow('cancelled')
  })
})
