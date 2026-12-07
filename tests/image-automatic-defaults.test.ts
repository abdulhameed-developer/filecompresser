import { describe, expect, it, vi } from 'vitest'
import { estimateJpegQuality, inspectImageHeader } from '../workers/image-metadata.mjs'
import { sampleImageStructure } from '../workers/image-canvas.mjs'
import { runImagePipeline } from '../workers/image-pipeline.mjs'

// Actual Pillow-generated 8×6 JPEG, quality 75, 4:2:0. This fixture verifies
// source-container parsing; browser lab outputs cover decoded quality.
const JPEG75 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAGAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCHw54Bs/k5T8qKKK2w9SXJuXkuYYr6rH32f//Z'
const source = () => new File([Uint8Array.from(atob(JPEG75), value => value.charCodeAt(0))], 'own-gradient.jpg', { type: 'image/jpeg' })

// Valid 8×6 JPEG fixtures carrying exact table records read from the measured
// MozJPEG 82 text and 88 full-chroma outputs. These test retention policy only.
const JPEG_RECOMMENDED_TABLES: Record<number, string> = {
  82: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYGBgYGBgYHBwYJCgkKCQ0MCwsMDRQODw4PDhQfExYTExYTHxshGxkbIRsxJiIiJjE4Ly0vOEQ9PURWUVZwcJb/2wBDAQYGBgYGBgYHBwYJCgkKCQ0MCwsMDRQODw4PDhQfExYTExYTHxshGxkbIRsxJiIiJjE4Ly0vOEQ9PURWUVZwcJb/wAARCAAGAAgDAREAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCv4c8A2P7vlO3arwWKlocXCvFuK/d6S6dT/9k=',
  88: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAQEBAQEBAQFBQQGBgYGBgkIBwcICQ0KCgoKCg0UDQ8NDQ8NFBIWEhESFhIgGRcXGSAlHx4fJS0pKS05NjlLS2T/2wBDAQQEBAQEBAQFBQQGBgYGBgkIBwcICQ0KCgoKCg0UDQ8NDQ8NFBIWEhESFhIgGRcXGSAlHx4fJS0pKS05NjlLS2T/wAARCAAGAAgDAREAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCn4L+EOlfuuY+3atMsx8/d3PM8P/EPH/uNJ9Op/9k=',
}

function adapter({ structure = 'continuous-tone', outputBytes = 300, metadataBytes = 0, width = 8, height = 6, detailScores = [.95], flatFraction = NaN, neighbourRms = NaN } = {}) {
  const encode = vi.fn(async (..._parameters: unknown[]) => ({ blob: outputBytes ? new Blob([new Uint8Array(outputBytes)], { type: 'image/jpeg' }) : source(), encoder: 'Policy-only test encoder' }))
  const losslessCandidate = vi.fn(async () => metadataBytes ? { blob: source().slice(0, metadataBytes, 'image/jpeg'), encoder: 'Lossless JPEG metadata cleanup' } : null)
  const close = vi.fn()
  let measurements = 0
  const verify = vi.fn(async () => ({ width: 8, height: 6, hasAlpha: false, alphaEqual: true, blockRgbSsim8: detailScores[measurements++] ?? detailScores.at(-1), compositePsnr: 40 }))
  return { encode, losslessCandidate, close, verify, decode: vi.fn(async () => ({ sourceWidth: width, sourceHeight: height, hasAlpha: false, analyze: () => ({ structure, flatFraction, neighbourRms }), encode, losslessCandidate, close, verify })) }
}

async function unknownQualitySource() {
  const bytes = new Uint8Array(await source().arrayBuffer())
  const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
  bytes[dqt + 6]++
  return new File([bytes, new Uint8Array(1000)], 'policy-input.jpg', { type: 'image/jpeg' })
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

  it.each([['continuous-tone', .80], ['flat-edges', .82], ['mixed-detail', .88]])('selects one measured-policy encode for %s', async (structure, quality) => {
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

  it.each([[1200, 1000, .80], [1201, 1000, .80], [2000, 3999, .80], [2000, 4000, .80]])('keeps the measured normal JPEG quality across %s×%s', async (width, height, quality) => {
    // Container/adapter policy boundary, not a real large decoded photograph.
    // The real 33-fixture browser replay independently verifies actual outputs.
    const bytes = new Uint8Array(await source().arrayBuffer())
    const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
    bytes[dqt + 6]++
    const frame = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 192)
    const view = new DataView(bytes.buffer)
    view.setUint16(frame + 5, height); view.setUint16(frame + 7, width)
    const input = new File([bytes, new Uint8Array(1000)], 'policy-boundary.jpg', { type: 'image/jpeg' })
    const codec = adapter({ width, height })
    // The intentionally non-image fake output is refused after selecting and
    // calling the encoder; no output-integrity assertion is bypassed.
    await expect(runImagePipeline(input, { mode: 'recommended' }, codec)).rejects.toMatchObject({ code: 'unsupported-image' })
    expect(codec.encode).toHaveBeenCalledExactlyOnceWith('jpeg', quality, 2)
  })

  it.each([
    [.83593899, true], [.87990608, true], [.91903016, false],
    [.95121126, false], [.91579663, false], [.91155471, false],
  ] as const)('uses measured RGB detail %s instead of an input-only texture guess', async (score, protectedDetail) => {
    const bytes = new Uint8Array(await source().arrayBuffer())
    const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
    bytes[dqt + 6]++
    const input = new File([bytes, new Uint8Array(1000)], 'detail-boundary.jpg', { type: 'image/jpeg' })
    const codec = adapter({ outputBytes: 0, detailScores: [score, .95] })
    const result = await runImagePipeline(input, { mode: 'recommended' }, codec)
    expect(codec.encode.mock.calls).toEqual(protectedDetail ? [['jpeg', .80, 2], ['jpeg', .90, 2, { preserveChroma: true }]] : [['jpeg', .80, 2]])
    expect(codec.decode).toHaveBeenCalledOnce()
    expect(codec.verify).toHaveBeenCalledTimes(protectedDetail ? 2 : 1)
    expect(result.inspection).toMatchObject({ qualityUsed: protectedDetail ? .90 : .80, blockRgbSsim8: protectedDetail ? .95 : score })
    // Adapter scores are the policy fixture, not image-quality claims. Actual
    // saved browser files and independent measurements bind the real cohort.
  })

  it.each([
    [.826664, 8.82474, true], [.89025, 6.41751, true], [.853404, 8.34711, true],
    [.687378, 14.12629, true], [.597351, 18.33327, false], [.586333, 17.94739, false], [.683805, 9.80158, true],
    [.65, 15, true], [.649999, 15, false], [.65, 15.00001, false], [NaN, 8, false], [.8, NaN, false],
  ] as const)('bounds the smaller first JPEG trial using source variation %s/%s', async (flatFraction, neighbourRms, eligible) => {
    // Measured source variation selects a trial, not a quality verdict. The
    // separate real-output screen must still admit its decoded RGB detail.
    const codec = adapter({ outputBytes: 0, flatFraction, neighbourRms, detailScores: [.95] })
    const result = await runImagePipeline(await unknownQualitySource(), { mode: 'recommended' }, codec)
    expect(codec.encode).toHaveBeenCalledExactlyOnceWith('jpeg', eligible ? .75 : .80, 2)
    expect(result.inspection).toMatchObject({ qualityUsed: eligible ? .75 : .80, encodeAttempts: 1, blockRgbSsim8: .95 })
    expect(codec.verify).toHaveBeenCalledOnce()
  })

  it.each([
    [[.945], [.75]], [[.94499, .95], [.75, .80]], [[.94373344, .95], [.75, .80]], [[.901009, .91903], [.75, .80]],
    [[.90, .89, .96], [.75, .80, .90]],
  ] as const)('requires the stricter decoded screen before keeping the smaller JPEG trial %j', async (scores, qualities) => {
    const codec = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8, detailScores: [...scores] })
    const progress = vi.fn()
    const result = await runImagePipeline(await unknownQualitySource(), { mode: 'recommended' }, codec, { progress })
    expect(codec.encode.mock.calls).toEqual(qualities.map(quality => quality === .90 ? ['jpeg', quality, 2, { preserveChroma: true }] : ['jpeg', quality, 2]))
    expect(codec.verify).toHaveBeenCalledTimes(qualities.length)
    expect(codec.decode).toHaveBeenCalledOnce()
    expect(result.inspection).toMatchObject({ qualityUsed: qualities.at(-1), blockRgbSsim8: scores.at(-1) })
    expect(progress.mock.calls.map(([, message]) => message).join(' ')).not.toMatch(/quality\s+\d|RGB|SSIM|block/i)
  })

  it.each([
    [.687378, 14.12629, .96373863, [.75]],
    [.683805, 9.80158, .94373344, [.75, .80]],
    [.826664, 8.82474, .94658696, [.75]],
  ] as const)('separates source trial eligibility from the stricter decoded admission screen %s/%s/%s', async (flatFraction, neighbourRms, smallerScore, qualities) => {
    const codec = adapter({ outputBytes: 0, flatFraction, neighbourRms, detailScores: [smallerScore, .95] })
    const result = await runImagePipeline(await unknownQualitySource(), { mode: 'recommended' }, codec)
    expect(codec.encode.mock.calls).toEqual(qualities.map(quality => ['jpeg', quality, 2]))
    expect(result.inspection).toMatchObject({ qualityUsed: qualities.at(-1) })
    // These hash-bound cohort measurements only define policy regressions;
    // independently decoded actual browser downloads establish image quality.
  })

  it.each(['larger', 'failed'] as const)('continues the normal JPEG path when the smaller trial is %s', async failure => {
    const codec = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8 })
    if (failure === 'failed') codec.encode.mockRejectedValueOnce(new Error('Controlled smaller-trial failure'))
    else codec.encode.mockResolvedValueOnce({ blob: new Blob([source(), new Uint8Array(4000)], { type: 'image/jpeg' }), encoder: 'Policy-only test encoder' })
    const result = await runImagePipeline(await unknownQualitySource(), { mode: 'recommended' }, codec)
    expect(codec.encode.mock.calls).toEqual([['jpeg', .75, 2], ['jpeg', .80, 2]])
    expect(codec.verify).toHaveBeenCalledOnce()
    expect(result.inspection).toMatchObject({ qualityUsed: .80, encodeAttempts: 2 })
  })

  it('keeps the source when all bounded smooth JPEG trials fail decoded quality', async () => {
    const codec = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8, detailScores: [.91, .89, .89] })
    const input = await unknownQualitySource()
    const result = await runImagePipeline(input, { mode: 'recommended' }, codec)
    expect(codec.encode).toHaveBeenCalledTimes(3)
    expect(result.outcome).toBe('unchanged')
    expect(await result.blob.arrayBuffer()).toEqual(await input.arrayBuffer())
  })

  it('cancels the optional smaller JPEG trial without starting another encode', async () => {
    const codec = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8 })
    let cancelled = false
    codec.encode.mockImplementation(async () => { cancelled = true; return { blob: source(), encoder: 'Policy-only test encoder' } })
    await expect(runImagePipeline(await unknownQualitySource(), { mode: 'recommended' }, codec, { cancelled: () => cancelled })).rejects.toMatchObject({ code: 'cancelled' })
    expect(codec.encode).toHaveBeenCalledOnce()
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it('keeps recognized source scans and advanced requests outside the smaller trial', async () => {
    const retained = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8 })
    const sourceResult = await runImagePipeline(source(), { mode: 'recommended' }, retained)
    expect(sourceResult.outcome).toBe('unchanged')
    expect(retained.encode).not.toHaveBeenCalled()
    const fixed = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8 })
    await runImagePipeline(await unknownQualitySource(), { mode: 'balanced' }, fixed)
    expect(fixed.encode).toHaveBeenCalledExactlyOnceWith('jpeg', .82, 2)
    const explicit = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8 })
    await runImagePipeline(await unknownQualitySource(), { mode: 'recommended', quality: .84 }, explicit)
    expect(explicit.encode).toHaveBeenCalledExactlyOnceWith('jpeg', .84, 2)
    const target = adapter({ outputBytes: 0, flatFraction: .8, neighbourRms: 8 })
    const result = await runImagePipeline(await unknownQualitySource(), { mode: 'target', targetSize: 800 }, target)
    expect(result.blob.size).toBeLessThanOrEqual(800)
    expect(target.encode.mock.calls.every(([, quality]) => quality !== .75)).toBe(true)
  })

  it('retains the exact original when both JPEG detail measurements fail', async () => {
    const bytes = new Uint8Array(await source().arrayBuffer())
    const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
    bytes[dqt + 6]++
    const input = new File([bytes, new Uint8Array(1000)], 'keep-source.jpg', { type: 'image/jpeg' })
    const codec = adapter({ outputBytes: 0, detailScores: [.85, .89] })
    const result = await runImagePipeline(input, { mode: 'recommended' }, codec)
    expect(result.outcome).toBe('unchanged')
    expect(await result.blob.arrayBuffer()).toEqual(await input.arrayBuffer())
    expect(codec.encode).toHaveBeenCalledTimes(2)
    expect(codec.verify).toHaveBeenCalledTimes(2)
  })

  it.each(['larger', 'failed'] as const)('keeps original JPEG bytes when the detail rescue is %s', async failure => {
    const bytes = new Uint8Array(await source().arrayBuffer())
    const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
    bytes[dqt + 6]++
    const input = new File([bytes, new Uint8Array(1000)], 'recover-source.jpg', { type: 'image/jpeg' })
    const codec = adapter({ outputBytes: 0, detailScores: [.85, .95] })
    codec.encode.mockResolvedValueOnce({ blob: source(), encoder: 'Policy-only test encoder' })
    if (failure === 'failed') codec.encode.mockRejectedValueOnce(new Error('Controlled detail-rescue encoder failure'))
    else codec.encode.mockResolvedValueOnce({ blob: new Blob([source(), new Uint8Array(4000)], { type: 'image/jpeg' }), encoder: 'Policy-only test encoder' })
    const result = await runImagePipeline(input, { mode: 'recommended' }, codec)
    expect(result.outcome).toBe('unchanged')
    expect(await result.blob.arrayBuffer()).toEqual(await input.arrayBuffer())
    expect(codec.encode).toHaveBeenCalledTimes(2)
    expect(codec.verify).toHaveBeenCalledOnce()
  })

  it('cancels JPEG detail recovery without delivering an intermediate file', async () => {
    const bytes = new Uint8Array(await source().arrayBuffer())
    const dqt = bytes.findIndex((byte, offset) => byte === 255 && bytes[offset + 1] === 219)
    bytes[dqt + 6]++
    const input = new File([bytes, new Uint8Array(1000)], 'cancel-source.jpg', { type: 'image/jpeg' })
    const codec = adapter({ outputBytes: 0, detailScores: [.85, .95] })
    let cancelled = false, attempts = 0
    codec.encode.mockImplementation(async () => { if (++attempts === 2) cancelled = true; return { blob: source(), encoder: 'Policy-only test encoder' } })
    await expect(runImagePipeline(input, { mode: 'recommended' }, codec, { cancelled: () => cancelled })).rejects.toMatchObject({ code: 'cancelled' })
    expect(codec.close).toHaveBeenCalledOnce()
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

  it.each([['flat-edges', 82], ['mixed-detail', 88]] as const)('retains recognized %s output at its selected automatic setting without another encode', async (structure, quality) => {
    const bytes = Uint8Array.from(atob(JPEG_RECOMMENDED_TABLES[quality]), value => value.charCodeAt(0))
    const input = new File([bytes], 'already-recommended.jpg', { type: 'image/jpeg' })
    expect(await inspectImageHeader(input)).toMatchObject({ jpegQualityEstimate: quality, jpegQualityEstimateKind: 'exact-mozjpeg-3-luma' })
    const codec = adapter({ structure })
    const result = await runImagePipeline(input, { mode: 'recommended' }, codec)
    expect(result.outcome).toBe('unchanged')
    expect(await result.blob.arrayBuffer()).toEqual(await input.arrayBuffer())
    expect(codec.encode).not.toHaveBeenCalled()
    expect(result.inspection).toMatchObject({ sourceQualityEstimate: quality, encodeAttempts: 0 })
    expect(result.targetNote).toContain(`setting of ${quality} or below`)
  })

  it('preserves the recognized JPEG edge-setting generation guard in Recommended format mode', async () => {
    const bytes = Uint8Array.from(atob(JPEG_RECOMMENDED_TABLES[82]), value => value.charCodeAt(0))
    const input = new File([bytes], 'already-recommended.jpg', { type: 'image/jpeg' })
    const codec = adapter({ structure: 'flat-edges' })
    const result = await runImagePipeline(input, { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode).not.toHaveBeenCalled()
    expect(await result.blob.arrayBuffer()).toEqual(bytes.buffer)
    expect(result.inspection).toMatchObject({ sourceQualityEstimate: 82, encodeAttempts: 0 })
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
