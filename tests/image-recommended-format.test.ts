import { describe, expect, it, vi } from 'vitest'
import { imageBlockRgbSimilarity, imageBlockSimilarity } from '../workers/image-canvas.mjs'
import { ImagePipelineError, inspectImageHeader } from '../workers/image-metadata.mjs'
import { pngDecodedSamplesEqual } from '../workers/image-png.mjs'
import { recommendedFormatQualityAccepted, runImagePipeline } from '../workers/image-pipeline.mjs'

// These valid container headers exercise the policy boundary with an explicit
// adapter. They do not pretend to be decoded photographic quality evidence.
function png(size = 1000, bitDepth = 8, profile: boolean | { name: string; payload: Uint8Array }[] = false) {
  const chunk = (name: string, payload: Uint8Array) => {
    const bytes = new Uint8Array(payload.length + 12)
    new DataView(bytes.buffer).setUint32(0, payload.length)
    bytes.set(new TextEncoder().encode(name), 4); bytes.set(payload, 8)
    return bytes
  }
  const header = new Uint8Array(13), view = new DataView(header.buffer)
  view.setUint32(0, 16); view.setUint32(4, 16); header[8] = bitDepth; header[9] = 6
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header)]
  if (profile === true) parts.push(chunk('iCCP', new Uint8Array([0])))
  else if (Array.isArray(profile)) for (const color of profile) parts.push(chunk(color.name, color.payload))
  const overhead = parts.reduce((sum, part) => sum + part.length, 0) + 24
  parts.push(chunk('IDAT', new Uint8Array(Math.max(0, size - overhead))), chunk('IEND', new Uint8Array()))
  return new File(parts, 'source.png', { type: 'image/png' })
}

function webp(size = 200, width = 16) {
  const bytes = new Uint8Array(size), view = new DataView(bytes.buffer)
  bytes.set(new TextEncoder().encode('RIFF'), 0); view.setUint32(4, size - 8, true)
  bytes.set(new TextEncoder().encode('WEBPVP8X'), 8); view.setUint32(16, size - 20, true)
  bytes[24] = width - 1; bytes[27] = 15
  return new Blob([bytes], { type: 'image/webp' })
}

function jpeg(size = 1000) {
  const bytes = new Uint8Array(size)
  bytes.set([255, 216, 255, 192, 0, 17, 8, 0, 16, 0, 16, 3, 1, 17, 0, 2, 17, 1, 3, 17, 1, 255, 218])
  return new File([bytes], 'source.jpg', { type: 'image/jpeg' })
}

function adapter({ alpha = false, structure = 'continuous-tone', psnr = 40, ssim = .98, sizes = [200, 300], failure = false, wrongWidth = false } = {}) {
  const close = vi.fn()
  let attempts = 0
  const encode = vi.fn(async (format: string) => {
    if (format === 'webp' && failure) throw new ImagePipelineError('Unavailable optional WebP encoder', 'format-mismatch')
    return { blob: format === 'webp' ? webp(sizes[attempts++] ?? 300, wrongWidth ? 15 : 16) : format === 'jpeg' ? jpeg(500) : png(500), encoder: 'Policy adapter' }
  })
  const verify = vi.fn(async (blob: Blob, format: string, options?: { measureQuality?: boolean; measureColorQuality?: boolean }) => ({
    width: 16, height: 16, hasAlpha: alpha, alphaEqual: true, pixelsEqual: format === 'png',
    ...(options?.measureQuality ? { compositePsnr: psnr, blockLumaSsim8: ssim } : {}),
    ...(options?.measureColorQuality ? { compositePsnr: psnr, blockRgbSsim8: ssim } : {}),
  }))
  const decode = vi.fn(async () => ({ sourceWidth: 16, sourceHeight: 16, hasAlpha: alpha, analyze: () => ({ structure }), encode, verify, close }))
  return { decode, encode, verify, close }
}

function exactPaletteAdapter({ candidateBytes = 400, proof = true, pixelsEqual = true, alphaEqual = true, colorCount = 16, retained }: { colorCount?: number; candidateBytes?: number; proof?: boolean; pixelsEqual?: boolean; alphaEqual?: boolean; retained?: File } = {}) {
  const exactPngPaletteCandidate = vi.fn(async () => ({ blob: png(candidateBytes), encoder: 'Exact-palette policy adapter', originalSamplesEqual: proof, colorCount }))
  const encode = vi.fn(async () => ({ blob: retained ?? png(500), encoder: 'Source-format policy adapter' }))
  const verify = vi.fn(async () => ({ width: 16, height: 16, hasAlpha: true, pixelsEqual, alphaEqual }))
  const close = vi.fn()
  const decode = vi.fn(async () => ({ sourceWidth: 16, sourceHeight: 16, hasAlpha: true, analyze: () => ({ structure: 'flat-edges' }), exactPngPaletteCandidate, encode, verify, close }))
  return { exactPngPaletteCandidate, encode, verify, close, decode }
}

describe('Exact PNG palette integration', () => {
  it('uses a materially smaller exact palette before ordinary re-encoding or lossy quantization', async () => {
    const input = png(), sourceBytes = await input.arrayBuffer(), codec = exactPaletteAdapter()
    const result = await runImagePipeline(input, { mode: 'recommended', outputPolicy: 'original' }, codec)
    expect(result.inspection).toMatchObject({ inputFormat: 'png', outputFormat: 'png', inputBytes: 1000, outputBytes: 400, compressionKind: 'lossless' })
    expect(codec.exactPngPaletteCandidate).toHaveBeenCalledOnce()
    expect(codec.encode).not.toHaveBeenCalled()
    expect(await input.arrayBuffer()).toEqual(sourceBytes)
    expect(codec.decode).toHaveBeenCalledOnce()
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it.each([{ candidateBytes: 901 }, { candidateBytes: 400, proof: false }])('keeps the ordinary path for an ineligible exact candidate %j', async options => {
    const codec = exactPaletteAdapter(options)
    const result = await runImagePipeline(png(), { mode: 'recommended' }, codec)
    expect(result.blob.size).toBe(500)
    expect(codec.encode).toHaveBeenCalledOnce()
  })

  it.each([{ pixelsEqual: false }, { alphaEqual: false }])('never calls an altered exact candidate lossless %j', async options => {
    const codec = exactPaletteAdapter(options)
    await expect(runImagePipeline(png(), { mode: 'recommended' }, codec)).rejects.toMatchObject({ code: 'pixel-mismatch' })
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it('reuses a verified rich exact palette as the baseline without bypassing useful guarded color reduction', async () => {
    const exact = png(400), smaller = png(200), rejected = png(150)
    const exactPngPaletteCandidate = vi.fn(async () => ({ blob: exact, encoder: 'Exact palette', originalSamplesEqual: true, colorCount: 256 }))
    const encode = vi.fn(async () => ({ blob: png(500), encoder: 'Ordinary lossless' }))
    const quantizePng = vi.fn(async (colors: number) => ({ blob: colors === 64 ? smaller : rejected, encoder: 'Quantizer' }))
    const verify = vi.fn(async (blob: Blob) => ({ width: 16, height: 16, hasAlpha: false, pixelsEqual: blob === exact, alphaEqual: true,
      compositePsnr: blob === exact ? Infinity : 43, compositeMaximumError: 20, blockLumaSsim8: blob === rejected ? .98 : .999 }))
    const close = vi.fn()
    const decode = vi.fn(async () => ({ sourceWidth: 16, sourceHeight: 16, hasAlpha: false, analyze: () => ({ structure: 'flat-edges' }), exactPngPaletteCandidate, encode, quantizePng, verify, close }))
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'original' }, { decode })
    expect(result.blob).toBe(smaller)
    expect(result.inspection).toMatchObject({ outputFormat: 'png', compressionKind: 'lossy', colorLimit: 64 })
    expect(encode).not.toHaveBeenCalled()
    expect(verify.mock.calls.filter(([blob]) => blob === exact)).toHaveLength(1)
    expect(quantizePng).toHaveBeenCalledExactlyOnceWith(64, 1)
    expect(close).toHaveBeenCalledOnce()
  })

  it('keeps the verified exact baseline if optional color reduction is unavailable', async () => {
    const codec = exactPaletteAdapter({ colorCount: 256 })
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'original' }, codec)
    expect(result.blob.size).toBe(400)
    expect(result.inspection.compressionKind).toBe('lossless')
    expect(codec.encode).not.toHaveBeenCalled()
    expect(codec.verify).toHaveBeenCalledOnce()
  })

  it.each(['lossless', 'smart', 'maximum', 'target'])('leaves explicit PNG %s behavior independent', async pngMode => {
    const codec = exactPaletteAdapter()
    const result = await runImagePipeline(png(), { mode: 'recommended', pngMode, ...(pngMode === 'target' ? { targetSize: 600 } : {}) }, codec)
    expect(codec.exactPngPaletteCandidate).not.toHaveBeenCalled()
    expect(codec.encode).toHaveBeenCalledOnce()
    if (pngMode === 'target') expect(result.blob.size).toBeLessThanOrEqual(600)
  })

  it.each([png(1000, 16), png(1000, 8, true), png(1000, 8, [{ name: 'cICP', payload: new Uint8Array([9, 16, 0, 1]) }])])('does not invoke palette conversion on precision/profile/HDR sources', async input => {
    const codec = exactPaletteAdapter({ retained: input })
    const result = await runImagePipeline(input, { mode: 'recommended' }, codec)
    expect(codec.exactPngPaletteCandidate).not.toHaveBeenCalled()
    expect(await result.blob.arrayBuffer()).toEqual(await input.arrayBuffer())
  })
})

describe('Recommended format selection', () => {
  it('preserves exact source bytes, decodes once, and accepts a quality-checked materially smaller WebP', async () => {
    const input = png(), bytes = await input.arrayBuffer(), codec = adapter()
    const result = await runImagePipeline(input, { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(await input.arrayBuffer()).toEqual(bytes)
    expect(codec.decode).toHaveBeenCalledOnce()
    expect(codec.encode).toHaveBeenCalledExactlyOnceWith('webp', .88, 2)
    expect(codec.verify).toHaveBeenCalledWith(expect.any(Blob), 'webp', { measureQuality: true })
    expect(result.outcome).toBe('converted')
    expect(result.inspection).toMatchObject({ inputFormat: 'png', outputFormat: 'webp', inputBytes: input.size, outputBytes: result.blob.size, compositePsnr: 40, blockLumaSsim8: .98 })
    expect(await inspectImageHeader(result.blob)).toMatchObject({ format: 'webp', width: 16, height: 16 })
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it('checks every alpha value for a transparent recommended output', async () => {
    const codec = adapter({ alpha: true })
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection).toMatchObject({ inputHasAlpha: true, outputHasAlpha: true })
    codec.verify.mockResolvedValue({ width: 16, height: 16, hasAlpha: true, alphaEqual: false, pixelsEqual: true, compositePsnr: 45, blockLumaSsim8: .99 })
    await expect(runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)).rejects.toThrow('transparency')
  })

  it('can select a measured WebP for a JPEG with unknown quantization quality without changing its input bytes', async () => {
    const input = jpeg(), bytes = await input.arrayBuffer(), codec = adapter()
    const result = await runImagePipeline(input, { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection).toMatchObject({ inputFormat: 'jpeg', outputFormat: 'webp', inputBytes: 1000, outputBytes: 200 })
    expect(await input.arrayBuffer()).toEqual(bytes)
  })

  it('compares a flat JPEG graphic with WebP while preserving its edge-protected JPEG baseline', async () => {
    const codec = adapter({ structure: 'flat-edges' })
    const result = await runImagePipeline(jpeg(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode.mock.calls).toEqual([['jpeg', .82, 2], ['webp', .88, 2]])
    expect(result.inspection).toMatchObject({ inputFormat: 'jpeg', outputFormat: 'webp', qualityUsed: .88 })
    expect(codec.verify).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), 'webp', { measureQuality: true })
    expect(codec.decode).toHaveBeenCalledOnce()
  })

  it.each([{ psnr: 37.99 }, { ssim: .9599 }])('keeps the edge-protected JPEG when graphic WebP quality fails %j', async quality => {
    const codec = adapter({ structure: 'flat-edges', ...quality })
    const result = await runImagePipeline(jpeg(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection).toMatchObject({ outputFormat: 'jpeg', qualityUsed: .82 })
    expect(codec.encode.mock.calls).toEqual([['jpeg', .82, 2], ['webp', .88, 2], ['webp', .95, 2]])
  })

  it('excludes mixed-detail JPEG graphics from optional photographic WebP selection', async () => {
    const codec = adapter({ structure: 'mixed-detail' })
    const result = await runImagePipeline(jpeg(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode.mock.calls).toEqual([['jpeg', .88, 2, { preserveChroma: true }]])
    expect(result.inspection).toMatchObject({ outputFormat: 'jpeg', qualityUsed: .88 })
  })

  it('keeps a smaller JPEG alternative instead of selecting a WebP merely smaller than the original', async () => {
    const codec = adapter({ sizes: [600] })
    const result = await runImagePipeline(jpeg(1000), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection).toMatchObject({ outputFormat: 'jpeg', outputBytes: 500 })
    expect(codec.encode.mock.calls.filter(call => call[0] === 'jpeg')).toHaveLength(1)
  })

  it('reuses its single JPEG candidate after both WebP quality trials fail', async () => {
    const codec = adapter({ psnr: 37 })
    const result = await runImagePipeline(jpeg(1000), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection.outputFormat).toBe('jpeg')
    expect(codec.encode.mock.calls.filter(call => call[0] === 'jpeg')).toHaveLength(1)
    expect(codec.encode.mock.calls.filter(call => call[0] === 'webp')).toHaveLength(2)
  })

  it('observes cancellation between an encoded candidate and delivery', async () => {
    let cancelled = false
    const codec = adapter()
    codec.verify.mockImplementationOnce(async () => {
      cancelled = true
      return { width: 16, height: 16, hasAlpha: false, alphaEqual: true, pixelsEqual: false, compositePsnr: 45, blockLumaSsim8: .99 }
    })
    await expect(runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec, { cancelled: () => cancelled })).rejects.toMatchObject({ code: 'cancelled' })
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it.each([{ psnr: 37.99 }, { ssim: .9599 }])('rejects a failing quality screen %j after at most two WebP trials', async quality => {
    const codec = adapter(quality)
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection.outputFormat).toBe('png')
    expect(codec.encode.mock.calls.filter(call => call[0] === 'webp')).toHaveLength(2)
  })

  it('tries higher quality once and accepts it only after a fresh measurement', async () => {
    const codec = adapter()
    codec.verify.mockResolvedValueOnce({ width: 16, height: 16, hasAlpha: false, alphaEqual: true, pixelsEqual: false, compositePsnr: 37, blockLumaSsim8: .95 })
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode.mock.calls).toEqual([['webp', .88, 2], ['webp', .95, 2]])
    expect(result.inspection).toMatchObject({ qualityUsed: .95, encodeAttempts: 2 })
  })

  it.each([901, 1000, 1100])('never chooses a %ibyte cross-format candidate without material savings', async size => {
    const codec = adapter({ sizes: [size] })
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection.outputFormat).not.toBe('webp')
    expect(result.blob.size).toBeLessThanOrEqual(1000)
    expect(codec.verify.mock.calls.filter(call => call[1] === 'webp')).toHaveLength(0)
  })

  it.each([
    {}, { mode: 'recommended', outputPolicy: 'original' },
    { mode: 'balanced', outputPolicy: 'recommended' },
    { mode: 'recommended', outputPolicy: 'recommended', quality: .7 },
    { mode: 'recommended', outputPolicy: 'recommended', outputFormat: 'png' },
    { mode: 'recommended', outputPolicy: 'recommended', pngMode: 'lossless' },
    { mode: 'target', outputPolicy: 'recommended', targetSize: 600 },
  ])('keeps explicit format/preset/Target and legacy contracts separate: %j', async options => {
    const codec = adapter()
    const result = await runImagePipeline(png(), options, codec)
    expect(codec.encode.mock.calls.some(call => call[0] === 'webp')).toBe(false)
    expect(result.inspection.outputFormat).toBe('png')
    if (options.mode === 'target') expect(result.blob.size).toBeLessThanOrEqual(options.targetSize!)
  })

  it.each(['flat-edges', 'mixed-detail'])('does not apply photographic format selection to %s', async structure => {
    const codec = adapter({ structure })
    await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode.mock.calls.some(call => call[0] === 'webp')).toBe(false)
  })

  it.each([png(1000, 16), png(1000, 8, true)])('keeps high-precision and color-profile sources on their established path', async input => {
    const codec = adapter()
    codec.encode.mockImplementation(async () => ({ blob: input, encoder: 'Original file' }))
    const result = await runImagePipeline(input, { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode.mock.calls.some(call => call[0] === 'webp')).toBe(false)
    expect(result.outcome).toBe('unchanged')
  })

  it('can use a verified high-quality JPG when the optional WebP encoder is unavailable', async () => {
    const codec = adapter({ failure: true })
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection.outputFormat).toBe('jpeg')
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it('uses at most two WebP trials and one full-color JPG rescue for opaque PNG detail', async () => {
    const codec = adapter()
    codec.verify.mockImplementation(async (_blob: Blob, format: string) => ({ width: 16, height: 16, hasAlpha: false, alphaEqual: true, pixelsEqual: format === 'png', compositePsnr: format === 'webp' ? 36 : 42, blockLumaSsim8: format === 'webp' ? .94 : .98 }))
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode.mock.calls).toEqual([['webp', .88, 2], ['webp', .95, 2], ['jpeg', .96, 2, { preserveChroma: true }]])
    expect(result.inspection).toMatchObject({ inputFormat: 'png', outputFormat: 'jpeg', qualityUsed: .96, encodeAttempts: 3 })
    expect(codec.decode).toHaveBeenCalledOnce()
  })

  it('does not flatten transparent PNGs into the JPG rescue path', async () => {
    const codec = adapter({ alpha: true, psnr: 37 })
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection.outputFormat).toBe('png')
    expect(codec.encode.mock.calls.some(call => call[0] === 'jpeg')).toBe(false)
  })

  it('recovers to PNG when both optional conversion encoders are unavailable', async () => {
    const codec = adapter()
    codec.encode.mockImplementation(async (format: string) => {
      if (format !== 'png') throw new ImagePipelineError('Unavailable optional conversion', 'format-mismatch')
      return { blob: png(500), encoder: 'Policy adapter' }
    })
    const result = await runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(result.inspection.outputFormat).toBe('png')
  })

  it('refuses malformed geometry rather than returning a mislabeled successful conversion', async () => {
    const codec = adapter({ wrongWidth: true })
    await expect(runImagePipeline(png(), { mode: 'recommended', outputPolicy: 'recommended' }, codec)).rejects.toMatchObject({ code: 'invalid-output' })
    expect(codec.close).toHaveBeenCalledOnce()
  })

  it('does not accept missing, nonfinite or alpha-changing quality measurements', () => {
    expect(recommendedFormatQualityAccepted({ alphaEqual: true, compositePsnr: 38, blockLumaSsim8: .96 })).toBe(true)
    for (const metrics of [{}, { alphaEqual: false, compositePsnr: 50, blockLumaSsim8: 1 }, { alphaEqual: true, compositePsnr: NaN, blockLumaSsim8: 1 }, { alphaEqual: true, compositePsnr: 45, blockLumaSsim8: Infinity }])
      expect(recommendedFormatQualityAccepted(metrics)).toBe(false)
  })
})

describe('Explicit standard-sRGB PNG profile eligibility', () => {
  const integers = (values: number[]) => {
    const bytes = new Uint8Array(values.length * 4), view = new DataView(bytes.buffer)
    values.forEach((value, index) => view.setUint32(index * 4, value))
    return bytes
  }
  const srgb = { name: 'sRGB', payload: new Uint8Array([0]) }
  const gamma = { name: 'gAMA', payload: integers([45455]) }
  const chromaticity = { name: 'cHRM', payload: integers([31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000]) }

  it.each([[srgb], [srgb, gamma, chromaticity]])('permits an explicitly standard-sRGB 8-bit source after actual quality checks', async (...chunks) => {
    const input = png(1000, 8, chunks)
    expect(await inspectImageHeader(input)).toMatchObject({ hasProfile: true, colorProfile: 'srgb' })
    const result = await runImagePipeline(input, { mode: 'recommended', outputPolicy: 'recommended' }, adapter())
    expect(result.inspection.outputFormat).toBe('webp')
  })

  it.each([
    [gamma, chromaticity],
    [srgb, { name: 'gAMA', payload: integers([100000]) }],
    [srgb, { name: 'cHRM', payload: integers([31270, 32900, 68000, 32000, 30000, 60000, 15000, 6000]) }],
    [srgb, { name: 'iCCP', payload: new Uint8Array([0]) }],
    [srgb, { name: 'cICP', payload: new Uint8Array([9, 16, 0, 1]) }],
    [srgb, { name: 'mDCV', payload: new Uint8Array(24) }],
    [srgb, { name: 'cLLI', payload: new Uint8Array(8) }],
    [srgb, srgb],
    [{ name: 'sRGB', payload: new Uint8Array([4]) }],
    [{ name: 'sRGB', payload: new Uint8Array() }],
  ])('excludes unknown/conflicting/wide-gamut/HDR color declarations', async (...chunks) => {
    const input = png(1000, 8, chunks), codec = adapter()
    expect(await inspectImageHeader(input)).toMatchObject({ hasProfile: true, colorProfile: 'other' })
    await runImagePipeline(input, { mode: 'recommended', outputPolicy: 'recommended' }, codec)
    expect(codec.encode.mock.calls.some(call => call[0] === 'webp')).toBe(false)
  })

  it.each([
    { name: 'cICP', payload: new Uint8Array([9, 16, 0, 1]) },
    { name: 'mDCV', payload: new Uint8Array(24) },
    { name: 'cLLI', payload: new Uint8Array(8) },
  ])('keeps $name color metadata out of every PNG color-reduction mode', async color => {
    const input = png(1000, 8, [color])
    expect(await inspectImageHeader(input)).toMatchObject({ hasProfile: true, hasHdrMetadata: true, colorProfile: 'other' })
    for (const pngMode of ['recommended', 'smart', 'maximum', 'target']) {
      const quantizePng = vi.fn(), encode = vi.fn(async (_format: string) => ({ blob: input, encoder: 'Original-byte PNG' }))
      const codec = {
        decode: async () => ({ sourceWidth: 16, sourceHeight: 16, hasAlpha: false,
          analyze: () => ({ structure: 'continuous-tone' }), encode, quantizePng,
          verify: async () => ({ width: 16, height: 16, hasAlpha: false, pixelsEqual: true, alphaEqual: true }), close() {} }),
      }
      const operation = runImagePipeline(input, { mode: 'recommended', outputPolicy: 'recommended', pngMode, ...(pngMode === 'target' ? { targetSize: 200 } : {}) }, codec)
      if (pngMode === 'target') await expect(operation).rejects.toMatchObject({ code: 'target-unreachable' })
      else {
        const result = await operation
        expect(result.outcome).toBe('unchanged')
        expect(await result.blob.arrayBuffer()).toEqual(await input.arrayBuffer())
        expect(result.targetNote).toContain('HDR or coding-independent color metadata')
      }
      expect(quantizePng).not.toHaveBeenCalled()
      expect(encode.mock.calls.every(call => call[0] === 'png')).toBe(true)
    }
  })

  it('rejects a supposedly lossless refinement that discards or alters HDR metadata', async () => {
    const hdr = { name: 'cLLI', payload: new Uint8Array(8) }
    const original = new Uint8Array(await png(1000, 8, [hdr]).arrayBuffer())
    const removed = new Uint8Array(await png(1000).arrayBuffer())
    const modified = new Uint8Array(await png(1000, 8, [{ name: 'cLLI', payload: new Uint8Array([0, 0, 0, 1, 0, 0, 0, 0]) }]).arrayBuffer())
    // Deliberately equal decoded samples isolate the protected-chunk rule.
    const codec = { decode: () => ({ width: 16, height: 16, depth: 8 }), toRGBA8: () => [new Uint8Array(16 * 16 * 4).buffer] }
    expect(pngDecodedSamplesEqual(original, original, codec)).toBe(true)
    expect(pngDecodedSamplesEqual(original, removed, codec)).toBe(false)
    expect(pngDecodedSamplesEqual(original, modified, codec)).toBe(false)
  })
})

describe('Runtime local luma comparison', () => {
  it('measures color-detail changes that a luma-only check can miss', () => {
    const source = new Uint8ClampedArray(16 * 16 * 4), output = source.slice()
    for (let offset = 0; offset < source.length; offset += 4) { source.set([255, 0, 0, 255], offset); output.set([0, 76, 0, 255], offset) }
    const luma = imageBlockSimilarity(source, output, 16, 0, 0, 16, 16)
    const rgb = imageBlockRgbSimilarity(source, output, 16, 0, 0, 16, 16)
    expect(luma.total / luma.blocks).toBeGreaterThan(.999)
    expect(rgb.total / rgb.blocks).toBeLessThan(.4)
    const same = imageBlockRgbSimilarity(source, source, 16, 0, 0, 16, 16)
    expect(same.total / same.blocks).toBeCloseTo(1, 12)
    expect(() => imageBlockRgbSimilarity(source, output, 16, 0, 0, 16, 16, () => true)).toThrow('cancelled')
  })

  it('ignores invisible RGB differences behind exact zero alpha', () => {
    const first = new Uint8ClampedArray(16 * 16 * 4), second = first.slice()
    for (let offset = 0; offset < second.length; offset += 4) second.set([255, 70, 120, 0], offset)
    const result = imageBlockSimilarity(first, second, 16, 0, 0, 16, 16)
    expect(result.total / result.blocks).toBeCloseTo(1, 12)
  })

  it('measures equal pixels as one and rejects local edge/detail destruction', () => {
    const original = new Uint8ClampedArray(16 * 16 * 4)
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) original.set([x % 2 ? 255 : 0, x % 2 ? 255 : 0, x % 2 ? 255 : 0, 255], (y * 16 + x) * 4)
    const same = imageBlockSimilarity(original, original, 16, 0, 0, 16, 16)
    expect(same.total / same.blocks).toBeCloseTo(1, 12)
    const blurred = new Uint8ClampedArray(original.length).fill(127)
    const loss = imageBlockSimilarity(original, blurred, 16, 0, 0, 16, 16)
    expect(loss.total / loss.blocks).toBeLessThan(.1)
  })

  it('reads cropped verification tiles at the correct source coordinates and supports cancellation', () => {
    const source = new Uint8ClampedArray(32 * 16 * 4)
    for (let pixel = 0; pixel < 32 * 16; pixel++) source.set([pixel % 255, pixel % 137, pixel % 71, 255], pixel * 4)
    const tile = new Uint8ClampedArray(16 * 16 * 4)
    for (let row = 0; row < 16; row++) tile.set(source.subarray((row * 32 + 16) * 4, (row * 32 + 32) * 4), row * 16 * 4)
    const result = imageBlockSimilarity(source, tile, 32, 16, 0, 16, 16)
    expect(result.total / result.blocks).toBeCloseTo(1, 12)
    expect(() => imageBlockSimilarity(source, tile, 32, 16, 0, 16, 16, () => true)).toThrow('cancelled')
  })
})
