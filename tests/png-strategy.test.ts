import { describe, expect, it, vi } from 'vitest'
import UPNG from '@pdf-lib/upng'
import { deflateSync } from 'node:zlib'
import { choosePngCandidate, createPngComparison, encodeExactPngPalette, exactPngPaletteColorCount, hasExactPngPalette, PNG_COLOR_LIMITS, pngDecodedSamplesEqual, pngModeFor, pngOriginalSamplesEqual, pngQualityAccepted, quantizePngPixels } from '../workers/image-png.mjs'
import { inspectImageHeader } from '../workers/image-metadata.mjs'
import { runImagePipeline } from '../workers/image-pipeline.mjs'

// UPNG1.0.1's shipped JS supports these representation/profile arguments,
// which its shorter TypeScript declaration omits. This alias calls that exact
// real codec implementation; no result or assertion is replaced by a mock.
const encodeWithRepresentationOptions = UPNG.encode as (buffers: ArrayBufferLike[], width: number, height: number, colors: number, delays?: number[], tabs?: Record<string, number>, forbidPalette?: boolean) => ArrayBuffer

function metrics(original: Uint8Array, output: Uint8Array) {
  const comparison = createPngComparison()
  comparison.add(original, output)
  return comparison.result()
}
const fidelity = (psnr = Infinity, maximumError = 0, pixelsEqual = false, blockLumaSsim8 = 1) => ({ pixelsEqual, alphaEqual: true, hasAlpha: false, compositePsnr: psnr, compositeMaximumError: maximumError, blockLumaSsim8 })
function pngChunk(name: string, payload: Uint8Array) {
  const body = Buffer.concat([Buffer.from(name), payload])
  let crc = 0xffffffff
  for (const byte of body) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ crc >>> 1 : crc >>> 1 }
  const length = Buffer.alloc(4), checksum = Buffer.alloc(4)
  length.writeUInt32BE(payload.length); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0)
  return Buffer.concat([length, body, checksum])
}

describe('real PNG color reduction and alpha preservation', () => {
  it('encodes an existing exact palette without quantization, including hidden RGB and partial alpha', () => {
    const pixels = new Uint8Array(64 * 32 * 4)
    const colors = [[12, 23, 34, 0], [100, 150, 200, 128], [4, 5, 6, 255], [120, 30, 90, 255]]
    for (let offset = 0; offset < pixels.length; offset += 4) pixels.set(colors[(offset / 4) % colors.length], offset)
    const original = new Uint8Array(encodeWithRepresentationOptions([pixels.buffer], 64, 32, 0, undefined, undefined, true))
    const originalCopy = original.slice(), quantize = vi.spyOn(UPNG, 'quantize')
    try {
      const candidate = encodeExactPngPalette(original, UPNG)
      expect(candidate).not.toBeNull()
      expect(candidate!.bytes.length).toBeGreaterThan(0)
      expect(candidate!.colorCount).toBe(4)
      expect(new Uint8Array(UPNG.toRGBA8(UPNG.decode(candidate!.bytes.buffer))[0])).toEqual(pixels)
      expect(pngDecodedSamplesEqual(original, candidate!.bytes, UPNG)).toBe(true)
      expect(UPNG.decode(candidate!.bytes.buffer).ctype).toBe(3)
      expect(original).toEqual(originalCopy)
      expect(quantize).not.toHaveBeenCalled()
    } finally { quantize.mockRestore() }
  })

  it('stops exact-palette work at the257th distinct RGBA value and honors cancellation', () => {
    const pixels = new Uint8Array(257 * 4)
    for (let pixel = 0; pixel < 257; pixel++) pixels.set([pixel & 255, pixel >> 8, 0, 255], pixel * 4)
    expect(exactPngPaletteColorCount(pixels.subarray(0, 256 * 4))).toBe(256)
    expect(exactPngPaletteColorCount(pixels)).toBeNull()
    expect(hasExactPngPalette(pixels.subarray(0, 256 * 4))).toBe(true)
    expect(hasExactPngPalette(pixels)).toBe(false)
    expect(() => hasExactPngPalette(pixels, () => true)).toThrow('cancelled')
    const original = new Uint8Array(encodeWithRepresentationOptions([pixels.buffer], 257, 1, 0, undefined, undefined, true))
    const encode = vi.fn(UPNG.encode)
    expect(encodeExactPngPalette(original, { ...UPNG, encode })).toBeNull()
    expect(encode).not.toHaveBeenCalled()
  })

  it('rejects exact-palette outputs that discard a protected color profile or alter alpha', () => {
    const pixels = new Uint8Array([12, 23, 34, 0, 100, 150, 200, 128, 4, 5, 6, 255])
    const profiled = new Uint8Array(encodeWithRepresentationOptions([pixels.buffer], 3, 1, 0, undefined, { sRGB: 0 }, true))
    expect(encodeExactPngPalette(profiled, UPNG)).toBeNull()
    const original = new Uint8Array(encodeWithRepresentationOptions([pixels.buffer], 3, 1, 0, undefined, undefined, true))
    const changed = pixels.slice(); changed[7] = 127
    expect(encodeExactPngPalette(original, { ...UPNG, encode: () => UPNG.encode([changed.buffer], 3, 1, 0) })).toBeNull()
  })

  it('quantizes premultiplied appearance while retaining every original alpha byte', () => {
    const source = new Uint8Array(256 * 64 * 4)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 256; x++) {
      const offset = (y * 256 + x) * 4
      source.set([x, y * 4, 255 - x, x], offset)
    }
    const reduced = quantizePngPixels(source, 64, UPNG)
    expect(reduced.length).toBe(source.length)
    expect(reduced.some((value: number, index: number) => index % 4 !== 3 && value !== source[index])).toBe(true)
    for (let i = 3; i < source.length; i += 4) expect(reduced[i]).toBe(source[i])
    expect(metrics(source, reduced).alphaEqual).toBe(true)
  })

  it('produces a real decodable PNG with the requested dimensions and exact quantized RGBA', async () => {
    const source = new Uint8Array(128 * 64 * 4)
    for (let i = 0; i < source.length; i += 4) source.set([i % 256, (i / 4) % 256, 80, (i / 4) % 256], i)
    const reduced = quantizePngPixels(source, 32, UPNG)
    const bytes = UPNG.encode([reduced.buffer], 128, 64, 0)
    const decoded = UPNG.decode(bytes)
    expect(new Uint8Array(UPNG.toRGBA8(decoded)[0])).toEqual(reduced)
    expect(await inspectImageHeader(new Blob([bytes], { type: 'image/png' }))).toMatchObject({ format: 'png', width: 128, height: 64 })
  })

  it('measures visible error over both black and white and rejects any altered alpha', () => {
    const source = new Uint8Array([255, 0, 0, 0, 200, 100, 50, 128, 5, 5, 5, 255])
    const invisibleRgb = source.slice(); invisibleRgb[0] = 0
    const invisible = metrics(source, invisibleRgb)
    expect(invisible.compositePsnr).toBe(Infinity)
    expect(invisible.alphaEqual).toBe(true)
    expect(invisible.pixelsEqual).toBe(false)
    const alteredAlpha = source.slice(); alteredAlpha[7] = 127
    const changed = metrics(source, alteredAlpha)
    expect(changed.alphaEqual).toBe(false)
    expect(pngQualityAccepted(changed, 'maximum')).toBe(false)
  })

  it('applies distinct numerical guards without pretending they guarantee appearance', () => {
    expect(pngQualityAccepted(fidelity(36, 20), 'smart')).toBe(false)
    expect(pngQualityAccepted(fidelity(36, 20), 'maximum')).toBe(true)
    expect(pngQualityAccepted(fidelity(42, 37), 'smart')).toBe(false)
    expect(pngQualityAccepted(fidelity(15, 180), 'target')).toBe(true)
    expect(pngQualityAccepted({ ...fidelity(15, 180), alphaEqual: false }, 'target')).toBe(false)
  })

  it('checks cancellation around real quantization work', () => {
    expect(() => quantizePngPixels(new Uint8Array(64), 16, UPNG, () => true)).toThrow('cancelled')
  })

  it('proves original16-bit samples separately from lossy8-bit browser previews', async () => {
    const samples = new Uint8Array([0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc, 0xde, 0xf0, 0xab, 0xcd, 0x23, 0x45, 0x67, 0x89, 0x01, 0x23])
    const png16 = (raw: Uint8Array) => {
      const header = Buffer.alloc(13)
      header.writeUInt32BE(2, 0); header.writeUInt32BE(1, 4); header[8] = 16; header[9] = 6
      return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(Buffer.concat([Buffer.from([0]), raw]))), pngChunk('IEND', new Uint8Array())]))
    }
    const original = png16(samples)
    expect(await inspectImageHeader(new Blob([original]))).toMatchObject({ format: 'png', bitDepth: 16, width: 2, height: 1 })
    expect(pngOriginalSamplesEqual(original, original.slice(), UPNG)).toBe(true)
    for (const index of [1, 15]) {
      const altered = samples.slice(); altered[index]++
      const changedLowBit = png16(altered)
      expect(UPNG.toRGBA8(UPNG.decode(original.buffer))[0]).toEqual(UPNG.toRGBA8(UPNG.decode(changedLowBit.buffer))[0])
      expect(pngOriginalSamplesEqual(original, changedLowBit, UPNG)).toBe(false)
    }
    const normalized8Bit = new Uint8Array(UPNG.encode([UPNG.toRGBA8(UPNG.decode(original.buffer))[0]], 2, 1, 0))
    expect(pngOriginalSamplesEqual(original, normalized8Bit, UPNG)).toBe(false)
    const nearOpaqueSamples = samples.slice()
    nearOpaqueSamples.set([255, 254], 6); nearOpaqueSamples.set([255, 254], 14)
    const nearOpaque = png16(nearOpaqueSamples)
    const eightBitPreview = new Uint8Array(UPNG.toRGBA8(UPNG.decode(nearOpaque.buffer))[0])
    expect(eightBitPreview[3]).toBe(255); expect(eightBitPreview[7]).toBe(255)
    expect(await inspectImageHeader(new Blob([nearOpaque]))).toMatchObject({ jpegPrecisionSafe: false })
    const decoder = vi.fn()
    await expect(runImagePipeline(new File([nearOpaque], 'near-opaque16.png', { type: 'image/png' }), { outputFormat: 'jpeg' }, { decode: decoder })).rejects.toMatchObject({ code: 'image-precision' })
    expect(decoder).not.toHaveBeenCalled()
  })

  it('includes palette/transparency values in exact-source proof and recognizes gamma color encoding', async () => {
    const indexed = (red: number, alpha: number) => {
      const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 3
      return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header), pngChunk('gAMA', new Uint8Array([0, 1, 134, 160])), pngChunk('PLTE', new Uint8Array([red, 40, 60])), pngChunk('tRNS', new Uint8Array([alpha])), pngChunk('IDAT', deflateSync(new Uint8Array([0, 0]))), pngChunk('IEND', new Uint8Array())]))
    }
    const original = indexed(20, 128)
    expect(await inspectImageHeader(new Blob([original]))).toMatchObject({ hasProfile: true })
    expect(pngOriginalSamplesEqual(original, indexed(21, 128), UPNG)).toBe(false)
    expect(pngOriginalSamplesEqual(original, indexed(20, 129), UPNG)).toBe(false)
    expect(pngDecodedSamplesEqual(original, indexed(21, 128), UPNG)).toBe(false)
    expect(pngDecodedSamplesEqual(original, original.slice(), UPNG)).toBe(true)
  })

  it('does not discard malformed ICC metadata merely because decoded pixels happen to match', async () => {
    const pixels = new Uint8Array([20, 40, 60, 255, 80, 100, 120, 255])
    const bare = new Uint8Array(UPNG.encode([pixels.buffer], 2, 1, 0))
    const withProfile = (label: string) => new Uint8Array(Buffer.concat([
      bare.subarray(0, 33),
      pngChunk('iCCP', Buffer.concat([Buffer.from('Fixture\0\0'), deflateSync(Buffer.from(label))])),
      bare.subarray(33),
    ]))
    const original = withProfile('Not a valid ICC profile; preserve, do not silently strip')
    expect(await inspectImageHeader(new Blob([original]))).toMatchObject({ format: 'png', hasProfile: true })
    expect(pngDecodedSamplesEqual(original, original.slice(), UPNG)).toBe(true)
    expect(pngDecodedSamplesEqual(original, bare, UPNG)).toBe(false)
    expect(pngDecodedSamplesEqual(original, withProfile('A different invalid profile'), UPNG)).toBe(false)
  })
})

describe('bounded, honest PNG strategy selection', () => {
  function candidates() {
    const lossless = { blob: new Blob([new Uint8Array(600)]), encoder: 'Lossless test encoder' }
    const sizes = [400, 250, 350, 200, 220]
    const qualities = [45, 38, 35, 34.5, 31]
    const quantize = vi.fn(async (colorLimit: number) => ({ blob: new Blob([new Uint8Array(sizes[PNG_COLOR_LIMITS.indexOf(colorLimit)] ?? 500)]), encoder: 'Quantizer', colorLimit }))
    const verify = vi.fn(async (candidate: { colorLimit?: number }) => candidate.colorLimit
      ? fidelity(qualities[PNG_COLOR_LIMITS.indexOf(candidate.colorLimit)] ?? 20, 20)
      : fidelity(Infinity, 0, true))
    return { lossless, quantize, verify }
  }

  it('uses guarded Automatic by default and honors explicit independent PNG settings', () => {
    expect(pngModeFor({})).toBe('recommended')
    expect(pngModeFor({ mode: 'recommended' })).toBe('recommended')
    expect(pngModeFor({ mode: 'balanced' })).toBe('lossless')
    expect(pngModeFor({ mode: 'maximum', pngMode: 'lossless' })).toBe('lossless')
    expect(pngModeFor({ mode: 'target', pngMode: 'smart' })).toBe('smart')
    expect(pngModeFor({ mode: 'balanced', pngMode: 'target' })).toBe('target')
  })

  it('does no color-reduction work in Lossless or when lossless already meets a target', async () => {
    const first = candidates()
    const output = await choosePngCandidate(first.lossless, { mode: 'lossless' }, first)
    expect(output.compressionKind).toBe('lossless')
    expect(first.quantize).not.toHaveBeenCalled()
    const second = candidates()
    expect((await choosePngCandidate(second.lossless, { mode: 'target', targetBytes: 600 }, second)).blob.size).toBe(600)
    expect(second.quantize).not.toHaveBeenCalled()
  })

  it('uses one guarded Automatic trial for opaque flat content and recovers only after rejection', async () => {
    const simple = candidates()
    simple.verify.mockImplementation(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(45, 20) : fidelity(Infinity, 0, true))
    const output = await choosePngCandidate(simple.lossless, { mode: 'recommended', structure: 'flat-edges', hasAlpha: false }, simple)
    expect(simple.quantize).toHaveBeenCalledExactlyOnceWith(64)
    expect(output.blob.size).toBe(350)
    expect(output.colorLimit).toBe(64)
    expect(output.compressionKind).toBe('lossy')
    const recovery = candidates()
    const recovered = await choosePngCandidate(recovery.lossless, { mode: 'recommended', structure: 'flat-edges', hasAlpha: false }, recovery)
    expect(recovery.quantize.mock.calls.map(call => call[0])).toEqual([64, 256])
    expect(recovered.colorLimit).toBe(256)
  })

  it.each([true, undefined])('keeps alpha or unknown-alpha Recommended inputs at256 colors (%s)', async hasAlpha => {
    const options = candidates()
    options.verify.mockImplementation(async (candidate: { colorLimit?: number }) => ({ ...(candidate.colorLimit ? fidelity(45, 20) : fidelity(Infinity, 0, true)), hasAlpha: true }))
    const output = await choosePngCandidate(options.lossless, { mode: 'recommended', structure: 'flat-edges', sampledColors: 1025, hasAlpha }, options)
    expect(options.quantize).toHaveBeenCalledExactlyOnceWith(256)
    expect(output.colorLimit).toBe(256)
  })

  it('does not spend another default trial on32 colors after64 passes', async () => {
    const options = candidates()
    options.verify.mockImplementation(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(48, 20, false, .9946) : fidelity(Infinity, 0, true))
    const output = await choosePngCandidate(options.lossless, { mode: 'recommended', structure: 'flat-edges', hasAlpha: false }, options)
    expect(options.quantize).toHaveBeenCalledExactlyOnceWith(64)
    expect(output.colorLimit).toBe(64)
  })

  it.each([16, 256])('protects a small measured flat palette of%s colors with the64-color start', async sampledColors => {
    const options = candidates()
    options.verify.mockImplementation(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(48, 20) : fidelity(Infinity, 0, true))
    await choosePngCandidate(options.lossless, { mode: 'recommended', structure: 'flat-edges', sampledColors, hasAlpha: false }, options)
    expect(options.quantize).toHaveBeenCalledExactlyOnceWith(64)
  })

  it('starts a rich opaque flat sample at16 only when its unchanged quality guard passes', async () => {
    const options = candidates()
    options.verify.mockImplementation(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(44.459, 30, false, .99969) : fidelity(Infinity, 0, true))
    const output = await choosePngCandidate(options.lossless, { mode: 'recommended', structure: 'flat-edges', sampledColors: 1025, hasAlpha: false }, options)
    expect(options.quantize).toHaveBeenCalledExactlyOnceWith(16)
    expect(output.colorLimit).toBe(16)
    expect(output.blob.size).toBe(220)
  })

  it('rejects a smaller16-color file with failed fidelity and recovers at64', async () => {
    const options = candidates()
    options.verify.mockImplementation(async (candidate: { colorLimit?: number }) => !candidate.colorLimit ? fidelity(Infinity, 0, true)
      : candidate.colorLimit === 16 ? fidelity(44, 30, false, .98499) : fidelity(48, 20, false, .9946))
    const output = await choosePngCandidate(options.lossless, { mode: 'recommended', structure: 'flat-edges', sampledColors: 257, hasAlpha: false }, options)
    expect(options.quantize.mock.calls.map(call => call[0])).toEqual([16, 64])
    expect(output.colorLimit).toBe(64)
    expect(output.blob.size).toBe(350)
  })

  it('recovers at256 after16 and64 fail and never selects their smaller invalid candidates', async () => {
    const options = candidates()
    const output = await choosePngCandidate(options.lossless, { mode: 'recommended', structure: 'flat-edges', sampledColors: 1025, hasAlpha: false }, options)
    expect(options.quantize.mock.calls.map(call => call[0])).toEqual([16, 64, 256])
    expect(output.colorLimit).toBe(256)
    expect(output.blob.size).toBe(400)
  })

  it('keeps Automatic photographic PNG quality separate from explicit Smart and Maximum', async () => {
    // Measured256-color photographic fixture:40.44 dB and42 peak error.
    const measured = fidelity(40.44, 42)
    expect(pngQualityAccepted(measured, 'recommended')).toBe(true)
    expect(pngQualityAccepted(measured, 'smart')).toBe(false)
    expect(pngQualityAccepted(fidelity(39.99, 42), 'recommended')).toBe(false)
    expect(pngQualityAccepted(fidelity(41, 96.01), 'recommended')).toBe(false)
    expect(pngQualityAccepted(fidelity(40.34, 67, false, .9907), 'recommended')).toBe(true)
    expect(pngQualityAccepted(fidelity(40.71, 68, false, .98625), 'recommended')).toBe(true)
    expect(pngQualityAccepted({ ...fidelity(40.71, 68, false, .98625), hasAlpha: true }, 'recommended')).toBe(false)
    expect(pngQualityAccepted({ ...fidelity(40.71, 68, false, .98625), hasAlpha: undefined }, 'recommended')).toBe(false)
    expect(pngQualityAccepted(fidelity(45, 67, false, .98499), 'recommended')).toBe(false)
    expect(pngQualityAccepted({ ...measured, blockLumaSsim8: undefined }, 'recommended')).toBe(false)
    expect(pngQualityAccepted({ ...measured, blockLumaSsim8: Infinity }, 'recommended')).toBe(false)
    expect(pngQualityAccepted({ ...measured, alphaEqual: false }, 'recommended')).toBe(false)
    const options = candidates()
    options.verify.mockImplementation(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? measured : fidelity(Infinity, 0, true))
    const output = await choosePngCandidate(options.lossless, { mode: 'recommended', structure: 'continuous-tone', hasAlpha: false }, options)
    expect(options.quantize).toHaveBeenCalledExactlyOnceWith(192)
    expect(output.blob.size).toBe(500)
  })

  it('retains lossless when an Automatic palette fails quality or saves no bytes', async () => {
    const failing = candidates()
    failing.verify.mockImplementation(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(31.84, 29) : fidelity(Infinity, 0, true))
    expect((await choosePngCandidate(failing.lossless, { mode: 'recommended', hasAlpha: false }, failing)).blob.size).toBe(600)
    expect(failing.quantize.mock.calls.map(call => call[0])).toEqual([192, 256])
    const larger = candidates()
    larger.quantize.mockImplementation(async colorLimit => ({ blob: new Blob([new Uint8Array(700)]), encoder: 'Quantizer', colorLimit }))
    larger.verify.mockImplementation(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(45, 20) : fidelity(Infinity, 0, true))
    expect((await choosePngCandidate(larger.lossless, { mode: 'recommended', structure: 'flat-edges', hasAlpha: false }, larger)).blob.size).toBe(600)
    expect(larger.quantize).toHaveBeenCalledExactlyOnceWith(64)
  })

  it('finds distinct Smart/Maximum results and compares actual nonmonotonic byte sizes', async () => {
    const smart = candidates(), maximum = candidates()
    expect((await choosePngCandidate(smart.lossless, { mode: 'smart' }, smart)).blob.size).toBe(400)
    expect(smart.quantize).toHaveBeenCalledExactlyOnceWith(256)
    const output = await choosePngCandidate(maximum.lossless, { mode: 'maximum' }, maximum)
    expect(output.blob.size).toBe(200)
    expect(output.colorLimit).toBe(32)
    expect(output.compressionKind).toBe('lossy')
    expect(maximum.quantize.mock.calls.length).toBeLessThanOrEqual(5)
  })

  it('meets a real byte ceiling using a palette trial and keeps an honest smallest candidate for misses', async () => {
    const target = candidates()
    const fit = await choosePngCandidate(target.lossless, { mode: 'target', targetBytes: 250 }, target)
    expect(fit.blob.size).toBe(250)
    expect(fit.colorLimit).toBe(128)
    const impossible = candidates()
    const miss = await choosePngCandidate(impossible.lossless, { mode: 'target', targetBytes: 100 }, impossible)
    expect(miss.blob.size).toBe(200)
    expect(miss.blob.size).toBeGreaterThan(100)
  })

  it('continues Target to2colors when ordinary color guards cannot fit, keeping exact alpha', async () => {
    const codec = candidates()
    const quantize = vi.fn(async (colorLimit: number) => ({ blob: new Blob([new Uint8Array(colorLimit * 10)]), encoder: 'Test quantizer', colorLimit }))
    const verify = vi.fn(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(12, 200) : fidelity(Infinity, 0, true))
    const result = await choosePngCandidate(codec.lossless, { mode: 'target', targetBytes: 30 }, { quantize, verify })
    expect(result.blob.size).toBeLessThanOrEqual(30)
    expect(result.colorLimit).toBe(2)
    expect(result.compressionKind).toBe('lossy')
    expect(quantize.mock.calls.map(call => call[0])).toContain(2)
    expect(quantize.mock.calls.length).toBeLessThanOrEqual(9)
  })

  it('refines a4color Target fit past a6color overshoot to a better5color fit', async () => {
    const codec = candidates()
    const quantize = vi.fn(async (colorLimit: number) => ({ blob: new Blob([new Uint8Array(colorLimit <= 5 ? colorLimit * 6 : colorLimit * 10)]), encoder: 'Test quantizer', colorLimit }))
    const verify = vi.fn(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(candidate.colorLimit * 2, 200) : fidelity(Infinity, 0, true))
    const result = await choosePngCandidate(codec.lossless, { mode: 'target', targetBytes: 35 }, { quantize, verify })
    expect(result.blob.size).toBe(30)
    expect(result.colorLimit).toBe(5)
    expect(quantize.mock.calls.slice(-2).map(call => call[0])).toEqual([6, 5])
    expect(quantize.mock.calls.length).toBeLessThanOrEqual(11)
  })

  it('rejects a falsely lossless candidate and keeps honest fallback classification', async () => {
    const invalid = candidates()
    await expect(choosePngCandidate(invalid.lossless, { mode: 'lossless' }, { ...invalid, verify: async () => fidelity(42, 5) })).rejects.toThrow('lossless')
    const unavailable = candidates()
    const fallback = await choosePngCandidate(unavailable.lossless, { mode: 'smart' }, { ...unavailable, quantize: undefined })
    expect(fallback.compressionKind).toBe('lossless')
    expect(fallback.note).toContain('unavailable')
  })

  it('never calls a normalized profile/alpha color trial lossless without original-sample proof', async () => {
    const codec = candidates()
    const output = await choosePngCandidate(codec.lossless, { mode: 'smart', allowLosslessColorTrial: false }, { ...codec, verify: async () => fidelity(Infinity, 0, true) })
    expect(output.compressionKind).toBe('lossy')
  })

  it('discards completed trials after cancellation', async () => {
    const codec = candidates()
    let cancelled = false
    await expect(choosePngCandidate(codec.lossless, { mode: 'maximum' }, { ...codec, quantize: async (colorLimit: number) => {
      const candidate = await codec.quantize(colorLimit)
      cancelled = true
      return candidate
    }, cancelled: () => cancelled })).rejects.toThrow('cancelled')
  })

  it('keeps a smaller verified lossless result instead of a larger lossy Smart result', async () => {
    const codec = candidates()
    const lossless = { ...codec.lossless, blob: new Blob([new Uint8Array(300)]) }
    const output = await choosePngCandidate(lossless, { mode: 'smart' }, codec)
    expect(output.blob).toBe(lossless.blob)
    expect(output.compressionKind).toBe('lossless')
    expect(codec.quantize).toHaveBeenCalledExactlyOnceWith(256)
  })

  it('tries greater color counts when64colors fail the Maximum fidelity guard', async () => {
    const codec = candidates()
    const verify = vi.fn(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(candidate.colorLimit === 256 ? 40 : 20, candidate.colorLimit === 256 ? 15 : 100) : fidelity(Infinity, 0, true))
    const output = await choosePngCandidate(codec.lossless, { mode: 'maximum' }, { ...codec, verify })
    expect(codec.quantize.mock.calls.map(call => call[0])).toEqual([64, 128, 256])
    expect(output.colorLimit).toBe(256)
    expect(output.compressionKind).toBe('lossy')
  })

  it('does not spend CPU on smaller palettes after a rejected32color trial', async () => {
    const codec = candidates()
    const verify = vi.fn(async (candidate: { colorLimit?: number }) => candidate.colorLimit ? fidelity(candidate.colorLimit === 64 ? 40 : 20, candidate.colorLimit === 64 ? 15 : 100) : fidelity(Infinity, 0, true))
    const output = await choosePngCandidate(codec.lossless, { mode: 'maximum' }, { ...codec, verify })
    expect(codec.quantize.mock.calls.map(call => call[0])).toEqual([64, 32])
    expect(output.colorLimit).toBe(64)
  })
})
