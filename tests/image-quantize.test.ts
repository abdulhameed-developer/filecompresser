import { describe, expect, it } from 'vitest'
import { ditherToPalette, quantizeDithered, refinePalette, smoothedRgbPsnr, wuPalette } from '../workers/image-quantize.mjs'
import { choosePngCandidate, pngDitherAccepted } from '../workers/image-png.mjs'

function gradient(width: number, height: number) {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4
    data[i] = Math.round(40 + 180 * x / width); data[i + 1] = Math.round(90 + 120 * y / height); data[i + 2] = Math.round(200 - 100 * x / width); data[i + 3] = 255
  }
  return data
}
const distinct = (data: Uint8Array) => { const set = new Set<number>(); for (let i = 0; i < data.length; i += 4) set.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]); return set.size }

describe('dithered PNG quantizer', () => {
  it('builds a palette no larger than the limit', () => {
    const data = gradient(96, 64)
    expect(wuPalette(data, 16).length / 3).toBeLessThanOrEqual(16)
    expect(refinePalette(data, wuPalette(data, 16)).length).toBe(wuPalette(data, 16).length)
  })

  it('keeps output within the palette size, preserves alpha and stays close to the source', () => {
    const data = gradient(128, 96)
    data[3] = 255
    const out = quantizeDithered(data, 128, 96, 32)
    expect(out.length).toBe(data.length)
    expect(distinct(out)).toBeLessThanOrEqual(32)
    for (let i = 3; i < out.length; i += 4) expect(out[i]).toBe(data[i])
    expect(smoothedRgbPsnr(data, out, 128, 96)).toBeGreaterThan(35)
  })

  it('dithering lowers perceived error versus plain nearest-colour mapping', () => {
    const data = gradient(160, 120)
    const palette = refinePalette(data, wuPalette(data, 8))
    const plain = ditherToPalette(data, 160, 120, palette, { strength: 0 })
    const dithered = ditherToPalette(data, 160, 120, palette, { strength: 0.85, adaptive: false })
    expect(smoothedRgbPsnr(data, dithered, 160, 120)).toBeGreaterThan(smoothedRgbPsnr(data, plain, 160, 120))
  })

  it('returns Infinity for identical buffers', () => {
    const data = gradient(8, 8)
    expect(smoothedRgbPsnr(data, data, 8, 8)).toBe(Infinity)
  })
})

describe('dithered PNG acceptance', () => {
  const metrics = { alphaEqual: true, hasAlpha: false, compositePsnr: 36 }
  it('needs perceptual quality, a plain floor and a decode that matches the scored pixels', () => {
    expect(pngDitherAccepted({ perceptualPsnr: 40, expectedPsnr: 36 }, metrics, 'recommended')).toBe(true)
    expect(pngDitherAccepted({ perceptualPsnr: 37, expectedPsnr: 36 }, metrics, 'recommended')).toBe(false)
    expect(pngDitherAccepted({ perceptualPsnr: 40, expectedPsnr: 39 }, metrics, 'recommended')).toBe(false)
    expect(pngDitherAccepted({ perceptualPsnr: 40, expectedPsnr: 36 }, { ...metrics, compositePsnr: 20 }, 'recommended')).toBe(false)
    expect(pngDitherAccepted({ perceptualPsnr: 40, expectedPsnr: 36 }, { ...metrics, alphaEqual: false }, 'recommended')).toBe(false)
    expect(pngDitherAccepted({ perceptualPsnr: 40, expectedPsnr: 36 }, metrics, 'lossless')).toBe(false)
    expect(pngDitherAccepted({ perceptualPsnr: 40, expectedPsnr: 36 }, metrics, 'smart')).toBe(false)
  })

  it('falls back to a dithered file only for opaque images when plain palettes are rejected', async () => {
    const blob = (size: number) => new Blob([new Uint8Array(size)], { type: 'image/png' })
    const lossless = { blob: blob(1000) }
    const verify = async (trial: { dithered?: boolean, compressionKind?: string }) => trial.compressionKind === 'lossless'
      ? { pixelsEqual: true, alphaEqual: true, hasAlpha: false, compositePsnr: Infinity, compositeMaximumError: 0 }
      : trial.dithered
        ? { pixelsEqual: false, alphaEqual: true, hasAlpha: false, compositePsnr: 36, compositeMaximumError: 80 }
        : { pixelsEqual: false, alphaEqual: true, hasAlpha: false, compositePsnr: 35, compositeMaximumError: 90, blockLumaSsim8: 0.9 }
    const quantize = async () => ({ blob: blob(500) })
    const quantizeDithered = async () => ({ blob: blob(600), perceptualPsnr: 41, expectedPsnr: 36 })
    const chosen = await choosePngCandidate(lossless, { mode: 'recommended', hasAlpha: false }, { quantize, quantizeDithered, verify })
    expect(chosen.dithered).toBe(true)
    expect(chosen.blob.size).toBe(600)
    const withAlpha = await choosePngCandidate(lossless, { mode: 'recommended', hasAlpha: true }, { quantize, quantizeDithered, verify })
    expect(withAlpha.compressionKind).toBe('lossless')
  })
})
