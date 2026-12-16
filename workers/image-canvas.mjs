import { cleanJpegMetadata, ImagePipelineError } from './image-metadata.mjs'
import { IMAGE_MIME } from './image-pipeline.mjs'
import { quantizeDithered, smoothedRgbPsnr } from './image-quantize.mjs'
import { createPngComparison, encodeExactPngPalette, hasExactPngPalette, PNG_HDR_NOTE, PNG_HIGH_PRECISION_NOTE, pngDecodedSamplesEqual, pngOriginalSamplesEqual, quantizePngPixels } from './image-png.mjs'

let jpegCodec, pngCodec, quantizerCodec

async function upng() {
  if (!quantizerCodec) {
    const url = '/image-worker/codecs/upng/UPNG.js'
    quantizerCodec = import(/* webpackIgnore: true */ /* @vite-ignore */ url).then(() => {
      const codec = globalThis.UPNG
      if (typeof codec?.quantize !== 'function' || typeof codec?.encode !== 'function')
        throw new ImagePipelineError('The PNG color-reduction codec is unavailable.', 'png-quantizer-unavailable')
      return codec
    })
  }
  return quantizerCodec
}

async function mozJpeg() {
  if (!jpegCodec) {
    const url = '/image-worker/codecs/jpeg/encode.js'
    jpegCodec = import(/* webpackIgnore: true */ /* @vite-ignore */ url).then(async module => {
      await module.init()
      return module.default
    })
  }
  return jpegCodec
}

async function oxipng() {
  if (!pngCodec) {
    // Explicit single-thread WASM avoids nested workers, bare imports and a
    // SharedArrayBuffer requirement. The containing image job is already a worker.
    const url = '/image-worker/codecs/oxipng/codec/pkg/squoosh_oxipng.js'
    pngCodec = import(/* webpackIgnore: true */ /* @vite-ignore */ url).then(async module => {
      await module.default()
      return module
    })
  }
  return pngCodec
}

function alphaPresent(data, cancelled) {
  for (let i = 3; i < data.length; i += 4) {
    if ((i & 131071) === 3 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    if (data[i] < 255) return true
  }
  return false
}

/** Bounded measurements, not a semantic image classifier. Neighbour samples
 * protect predominantly flat pixels with sharp edges (often UI/text/graphics).
 * No resizing, extra decode or full-raster copy is needed. */
export function sampleImageStructure(data, width, height, cancelled = () => false) {
  const strideX = Math.max(1, Math.ceil(width / 128)), strideY = Math.max(1, Math.ceil(height / 128))
  const colors = new Set()
  let samples = 0, flat = 0, sharp = 0, squaredDifference = 0
  for (let y = 0; y < height; y += strideY) for (let x = 0; x < width; x += strideX) {
    if ((samples & 1023) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    const offset = (y * width + x) * 4
    if (data[offset + 3] === 0) continue
    if (colors.size <= 1024) colors.add((data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2])
    if (x + 1 >= width) continue
    const difference = Math.max(Math.abs(data[offset] - data[offset + 4]), Math.abs(data[offset + 1] - data[offset + 5]), Math.abs(data[offset + 2] - data[offset + 6]))
    if (difference <= 6) flat++
    if (difference >= 50) sharp++
    squaredDifference += difference * difference
    samples++
  }
  const flatFraction = samples ? flat / samples : 1
  const sharpFraction = samples ? sharp / samples : 0
  const structure = colors.size <= 256 || flatFraction >= 0.7 && sharpFraction >= 0.015
    ? 'flat-edges' : flatFraction < 0.05 && sharpFraction > 0.5 ? 'mixed-detail' : 'continuous-tone'
  return { structure, sampledColors: colors.size, flatFraction, sharpFraction, neighbourRms: samples ? Math.sqrt(squaredDifference / samples) : 0, samples }
}

/** Local encoded-luma SSIM on black over non-overlapping 8×8 blocks. This is a bounded
 * runtime rejection screen, not Gaussian SSIM/MS-SSIM or a perceptual proof.
 * It reads the existing source raster and one verification tile, without
 * allocating another full-resolution image. */
export function imageBlockSimilarity(original, actual, sourceWidth, x, y, width, height, cancelled = () => false) {
  let total = 0, blocks = 0
  const luma = (data, offset) => (0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2]) * data[offset + 3] / 255
  for (let by = 0; by < height; by += 8) for (let bx = 0; bx < width; bx += 8) {
    if ((blocks & 127) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    let count = 0, sourceSum = 0, outputSum = 0, sourceSquares = 0, outputSquares = 0, products = 0
    for (let row = by; row < Math.min(by + 8, height); row++) for (let column = bx; column < Math.min(bx + 8, width); column++) {
      const source = luma(original, ((y + row) * sourceWidth + x + column) * 4)
      const output = luma(actual, (row * width + column) * 4)
      count++; sourceSum += source; outputSum += output
      sourceSquares += source * source; outputSquares += output * output; products += source * output
    }
    const sourceMean = sourceSum / count, outputMean = outputSum / count
    const sourceVariance = Math.max(0, sourceSquares / count - sourceMean * sourceMean)
    const outputVariance = Math.max(0, outputSquares / count - outputMean * outputMean)
    const covariance = products / count - sourceMean * outputMean
    const c1 = (0.01 * 255) ** 2, c2 = (0.03 * 255) ** 2
    total += ((2 * sourceMean * outputMean + c1) * (2 * covariance + c2)) /
      ((sourceMean * sourceMean + outputMean * outputMean + c1) * (sourceVariance + outputVariance + c2))
    blocks++
  }
  return { total, blocks }
}

/** Color-aware counterpart used for JPEG detail checks. RGB channels are
 * measured separately so chroma loss cannot hide behind similar luma. This
 * non-overlapping8×8 population method is not Gaussian SSIM/MS-SSIM. */
export function imageBlockRgbSimilarity(original, actual, sourceWidth, x, y, width, height, cancelled = () => false) {
  let total = 0, blocks = 0
  const sourceSums = [0, 0, 0], outputSums = [0, 0, 0], sourceSquares = [0, 0, 0], outputSquares = [0, 0, 0], products = [0, 0, 0]
  for (let by = 0; by < height; by += 8) for (let bx = 0; bx < width; bx += 8) {
    if ((blocks & 127) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    sourceSums.fill(0); outputSums.fill(0); sourceSquares.fill(0); outputSquares.fill(0); products.fill(0)
    let count = 0
    for (let row = by; row < Math.min(by + 8, height); row++) for (let column = bx; column < Math.min(bx + 8, width); column++) {
      const source = ((y + row) * sourceWidth + x + column) * 4, output = (row * width + column) * 4
      const sourceAlpha = original[source + 3] / 255, outputAlpha = actual[output + 3] / 255
      for (let channel = 0; channel < 3; channel++) {
        const first = original[source + channel] * sourceAlpha, second = actual[output + channel] * outputAlpha
        sourceSums[channel] += first; outputSums[channel] += second
        sourceSquares[channel] += first * first; outputSquares[channel] += second * second; products[channel] += first * second
      }
      count++
    }
    for (let channel = 0; channel < 3; channel++) {
      const sourceMean = sourceSums[channel] / count, outputMean = outputSums[channel] / count
      const sourceVariance = Math.max(0, sourceSquares[channel] / count - sourceMean * sourceMean)
      const outputVariance = Math.max(0, outputSquares[channel] / count - outputMean * outputMean)
      const covariance = products[channel] / count - sourceMean * outputMean
      const c1 = (0.01 * 255) ** 2, c2 = (0.03 * 255) ** 2
      total += ((2 * sourceMean * outputMean + c1) * (2 * covariance + c2)) /
        ((sourceMean * sourceMean + outputMean * outputMean + c1) * (sourceVariance + outputVariance + c2))
      blocks++
    }
  }
  return { total, blocks }
}

function makeCanvas(width, height, mainThread) {
  const canvas = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(width, height)
    : mainThread && typeof document !== 'undefined' ? document.createElement('canvas') : null
  if (!canvas) throw new ImagePipelineError('A browser worker canvas is unavailable.', 'worker-unavailable')
  canvas.width = width; canvas.height = height
  return canvas
}

async function decode(file, mainThread) {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file, { imageOrientation: 'from-image', colorSpaceConversion: 'default', premultiplyAlpha: 'default' })
  }
  if (mainThread && typeof document !== 'undefined') {
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      return { image, width: image.naturalWidth, height: image.naturalHeight, close() {} }
    } finally { URL.revokeObjectURL(url) }
  }
  throw new ImagePipelineError('This browser cannot decode images inside a worker.', 'worker-unavailable')
}

async function canvasBlob(canvas, type, quality) {
  let blob
  if ('convertToBlob' in canvas) blob = await canvas.convertToBlob({ type, quality })
  else blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new ImagePipelineError('The browser could not encode this image at its requested dimensions.', 'canvas-limit')), type, quality))
  if (!blob || blob.type !== type) throw new ImagePipelineError('This browser does not support the requested output format.', 'format-mismatch')
  return blob
}

/** One decoded source/canvas per job. Codec modules are loaded only on demand. */
export function createImageCanvasAdapter({ mainThread = false, cancelled = () => Boolean(false) } = {}) {
  return {
    async decode(file, header) {
      const geometry = { width: header.width, height: header.height }
      let source = await decode(file, mainThread)
      let canvas, pixels, context
      const sourceWidth = source.width, sourceHeight = source.height
      try {
        canvas = makeCanvas(geometry.width, geometry.height, mainThread)
        context = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })
        if (!context) throw new ImagePipelineError('This browser cannot create a full-resolution image canvas.', 'canvas-limit')
        context.imageSmoothingEnabled = true
        context.imageSmoothingQuality = 'high'
        context.drawImage(source.image ?? source, 0, 0, geometry.width, geometry.height)
        source.close(); source = null
        pixels = context.getImageData(0, 0, geometry.width, geometry.height)
      } catch (error) {
        source?.close()
        if (canvas) canvas.width = canvas.height = 0
        throw error
      }
      let hasAlpha
      try { hasAlpha = alphaPresent(pixels.data, cancelled) }
      catch (error) { canvas.width = canvas.height = 0; pixels = null; context = null; throw error }
      const fallbackNote = mainThread ? ' Worker processing is unavailable in this browser, so this job used the browser’s main-thread fallback.' : ''
      const normalizedNote = `EXIF orientation normalized. Browser-managed colors rendered to sRGB; source EXIF, GPS and ICC metadata are not copied.${fallbackNote}`
      return {
        sourceWidth, sourceHeight, hasAlpha,
        analyze: () => sampleImageStructure(pixels.data, geometry.width, geometry.height, cancelled),
        pngQuantizationUnavailableNote: header.format === 'png' && header.bitDepth === 16
          ? PNG_HIGH_PRECISION_NOTE
          : header.hasHdrMetadata ? PNG_HDR_NOTE
          : mainThread ? 'Color reduction requires a browser worker; only the lossless PNG path was available.' : undefined,
        async encode(format, quality, effort, policy) {
          if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
          if (format === 'jpeg') {
            try {
              const encode = await mozJpeg()
              // This binding uses the sampling factor 1 for 4:4:4 (not 0).
              const bytes = await encode(pixels, { quality: Math.round(quality * 100), ...(policy?.preserveChroma ? { auto_subsample: false, chroma_subsample: 1 } : {}) })
              return { blob: new Blob([bytes], { type: IMAGE_MIME.jpeg }), encoder: `MozJPEG (@jsquash/jpeg 1.6.0, ${mainThread ? 'main-thread fallback' : 'worker'}${policy?.preserveChroma ? ', full chroma 4:4:4' : ''})`, metadataNote: normalizedNote }
            } catch (error) {
              if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
              if (error instanceof ImagePipelineError) throw error
              if (policy?.preserveChroma) {
                if (header.format === 'jpeg') return {
                  blob: file.type === IMAGE_MIME.jpeg ? file : new Blob([file], { type: IMAGE_MIME.jpeg }),
                  encoder: 'Original file',
                  metadataNote: 'Original bytes and metadata retained.',
                  note: 'The full-color JPEG encoder was unavailable. The original was kept to avoid losing dense color detail.',
                }
                throw new ImagePipelineError('The full-color JPEG encoder is unavailable in this browser. Keep the original format or try another browser; no output with reduced color detail was returned.', 'jpeg-chroma-unavailable')
              }
              const blob = await canvasBlob(canvas, IMAGE_MIME.jpeg, quality)
              return { blob, encoder: 'Browser JPEG fallback', metadataNote: `${normalizedNote} The optional MozJPEG codec was unavailable; browser JPEG was used.` }
            }
          }
          if (format === 'png') {
            if (header.format === 'png' && mainThread) return {
              blob: file.type === IMAGE_MIME.png ? file : new Blob([file], { type: IMAGE_MIME.png }),
              encoder: 'Original file',
              metadataNote: 'A browser worker was unavailable. The original PNG, sample precision and color metadata were retained without main-thread re-encoding.',
              note: 'Original PNG retained because worker-based lossless verification was unavailable.',
            }
            try {
              const codec = await oxipng()
              // Same-format optimization preserves the encoded PNG's
              // color/orientation chunks; new images use the normalized pixels.
              const encoded = header.format === 'png'
                ? codec.optimise(new Uint8Array(await file.arrayBuffer()), effort, false, false)
                : codec.optimise_raw(pixels.data, geometry.width, geometry.height, effort, false, false)
              if (header.format === 'png' && (header.bitDepth === 16 || header.hasProfile || hasAlpha)) {
                const decoder = await upng()
                const original = new Uint8Array(await file.arrayBuffer())
                const sourceSamplesEqual = header.bitDepth === 16
                  ? pngOriginalSamplesEqual(original, encoded, decoder, cancelled)
                  : pngDecodedSamplesEqual(original, encoded, decoder, cancelled)
                if (!sourceSamplesEqual) return {
                  blob: file.type === IMAGE_MIME.png ? file : new Blob([file], { type: IMAGE_MIME.png }),
                  encoder: 'Original file',
                  metadataNote: 'The original PNG was retained because exact sample precision and color/orientation metadata could not be proved unchanged.',
                  note: 'Original PNG retained to preserve sample precision and color metadata.',
                }
              }
              return {
                blob: new Blob([encoded], { type: IMAGE_MIME.png }),
                encoder: `Oxipng (@jsquash/oxipng 2.3.0, single-thread ${mainThread ? 'fallback' : 'worker'}, level ${effort})`,
                metadataNote: header.format === 'png'
                  ? `Original-byte lossless PNG optimization. Decoded colors and alpha were verified; transparent, high-precision or profiled PNGs also passed exact source-sample and color/orientation-chunk checks.${fallbackNote}`
                  : normalizedNote,
              }
            } catch (error) {
              if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
              if (error instanceof ImagePipelineError && error.code !== 'png-quantizer-unavailable') throw error
              if (header.format === 'png') return {
                blob: file.type === IMAGE_MIME.png ? file : new Blob([file], { type: IMAGE_MIME.png }),
                encoder: 'Original file',
                metadataNote: 'The original PNG and its sample precision/profile were retained; lossless optimization or exact source verification was unavailable.',
                note: 'Original PNG retained because lossless optimization or exact source verification was unavailable.',
              }
              const blob = await canvasBlob(canvas, IMAGE_MIME.png)
              return { blob, encoder: 'Browser PNG fallback', metadataNote: `${normalizedNote} Oxipng was unavailable; browser PNG was used and decoded pixels were verified.` }
            }
          }
          return { blob: await canvasBlob(canvas, IMAGE_MIME.webp, quality), encoder: `Browser WebP${mainThread ? ' main-thread fallback' : ' worker'}`, metadataNote: normalizedNote }
        },
        async losslessCandidate() {
          if (header.format !== 'jpeg') return null
          const original = new Uint8Array(await file.arrayBuffer())
          const bytes = cleanJpegMetadata(original, header.orientation)
          return bytes && bytes.length < file.size ? {
            blob: new Blob([bytes], { type: IMAGE_MIME.jpeg }),
            encoder: 'Lossless JPEG metadata cleanup',
            metadataNote: `Encoded image scans are unchanged. Ancillary EXIF, camera, GPS and text metadata were removed; the color profile and minimal orientation tag are retained when needed.${fallbackNote}`,
          } : null
        },
        async exactPngPaletteCandidate() {
          if (mainThread || header.format !== 'png' || header.bitDepth !== 8 || header.hasProfile || header.hasHdrMetadata || header.orientation !== 1 || !hasExactPngPalette(pixels.data, cancelled)) return null
          let original, encoded
          try {
            const codec = await upng()
            original = new Uint8Array(await file.arrayBuffer())
            const exact = encodeExactPngPalette(original, codec, cancelled)
            if (!exact || exact.width !== geometry.width || exact.height !== geometry.height) return null
            encoded = exact.bytes
            try {
              const optimizer = await oxipng()
              const refined = optimizer.optimise(encoded, 2, false, false)
              if (refined.length < encoded.length && pngDecodedSamplesEqual(original, refined, codec, cancelled)) encoded = refined
            } catch (error) {
              if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
              if (error instanceof ImagePipelineError && error.code === 'cancelled') throw error
              // The independently checked UPNG candidate remains usable.
            }
            return {
              blob: new Blob([encoded], { type: IMAGE_MIME.png }),
              encoder: 'Exact PNG palette (UPNG1.0.1, no color reduction) + optional Oxipng2.3.0',
              metadataNote: 'Lossless PNG palette encoding. Every original decoded RGBA byte, including hidden RGB and alpha, and protected color/orientation chunks was checked unchanged. Ancillary unprotected metadata is not copied.',
              originalSamplesEqual: true,
              colorCount: exact.colorCount,
            }
          } catch (error) {
            if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
            if (error instanceof ImagePipelineError && error.code === 'cancelled') throw error
            return null
          } finally {
            original = encoded = null
          }
        },
        async quantizePng(colorLimit, effort, { dithered = false, strength = 0.85 } = {}) {
          // No new synchronous color-reduction work is introduced on the UI
          // thread. The normal worker is terminated immediately on cancel.
          if (mainThread) return null
          const codec = await upng()
          const reduced = dithered
            ? quantizeDithered(pixels.data, geometry.width, geometry.height, colorLimit, { strength, cancelled })
            : quantizePngPixels(pixels.data, colorLimit, codec, cancelled)
          const scores = dithered ? { perceptualPsnr: smoothedRgbPsnr(pixels.data, reduced, geometry.width, geometry.height), expectedPsnr: (() => { const comparison = createPngComparison(cancelled); comparison.add(pixels.data, reduced, 0, 0, geometry.width * geometry.height); return comparison.result().compositePsnr })() } : {}
          let encoded = new Uint8Array(codec.encode([reduced.buffer], geometry.width, geometry.height, 0, undefined, { sRGB: 0 }))
          if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
          try {
            const optimizer = await oxipng()
            const optimized = optimizer.optimise(encoded, effort, false, false)
            if (optimized.length < encoded.length) encoded = optimized
          } catch (error) {
            if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
            if (error instanceof ImagePipelineError) throw error
            // The UPNG file is still decoded and checked before acceptance.
          }
          return {
            blob: new Blob([encoded], { type: IMAGE_MIME.png }),
            ...scores,
            encoder: dithered ? `Wu palette + k-means refinement with adaptive Floyd–Steinberg dithering (up to ${colorLimit} colors) + PNG encoding` : `UPNG color quantization (@pdf-lib/upng 1.0.1, up to ${colorLimit} colors) + PNG encoding`,
            metadataNote: `${normalizedNote} Color values may change; every decoded source alpha byte is retained. PNG output is not necessarily indexed.`,
          }
        },
        async refinePng(blob, effort) {
          if (mainThread) return null
          if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
          try {
            const optimizer = await oxipng()
            const original = new Uint8Array(await blob.arrayBuffer())
            const encoded = optimizer.optimise(original, effort, false, false)
            if (encoded.length >= original.length) return null
            const decoder = await upng()
            if (!pngDecodedSamplesEqual(original, encoded, decoder, cancelled)) return null
            return new Blob([encoded], { type: IMAGE_MIME.png })
          } catch (error) {
            if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
            if (error instanceof ImagePipelineError && error.code === 'cancelled') throw error
            // Keep the previously verified trial if optional refinement fails.
            return null
          }
        },
        async verify(blob, format, options = {}) {
          const result = await decode(blob, mainThread)
          let verificationCanvas
          try {
            const width = result.width, height = result.height
            if (width !== geometry.width || height !== geometry.height) return { width, height, hasAlpha: false, pixelsEqual: false }
            if (format !== 'png' && !hasAlpha && !options.measureQuality && !options.measureColorQuality) return { width, height, hasAlpha: false }
            verificationCanvas = makeCanvas(256, 256, mainThread)
            const verificationContext = verificationCanvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })
            if (!verificationContext) throw new ImagePipelineError('This browser cannot verify image pixels.', 'canvas-limit')
            let outputHasAlpha = false
            const comparison = createPngComparison(cancelled)
            let similaritySum = 0, similarityBlocks = 0
            // Verify in tiles while leaving the original encoding canvas intact.
            for (let y = 0; y < height; y += 256) for (let x = 0; x < width; x += 256) {
              if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
              const w = Math.min(256, width - x), h = Math.min(256, height - y)
              verificationContext.clearRect(0, 0, 256, 256)
              verificationContext.drawImage(result.image ?? result, x, y, w, h, 0, 0, w, h)
              const actual = verificationContext.getImageData(0, 0, w, h).data
              if (alphaPresent(actual, cancelled)) outputHasAlpha = true
              if (format === 'png' || hasAlpha || options.measureQuality || options.measureColorQuality) for (let row = 0; row < h; row++)
                comparison.add(pixels.data, actual, ((y + row) * width + x) * 4, row * w * 4, w)
              if (options.measureQuality || options.measureColorQuality) {
                const similarity = options.measureColorQuality
                  ? imageBlockRgbSimilarity(pixels.data, actual, width, x, y, w, h, cancelled)
                  : imageBlockSimilarity(pixels.data, actual, width, x, y, w, h, cancelled)
                similaritySum += similarity.total; similarityBlocks += similarity.blocks
              }
            }
            return { width, height, hasAlpha: outputHasAlpha, ...comparison.result(), ...(options.measureColorQuality ? { blockRgbSsim8: similarityBlocks ? similaritySum / similarityBlocks : 0 } : options.measureQuality ? { blockLumaSsim8: similarityBlocks ? similaritySum / similarityBlocks : 0 } : {}) }
          } finally { result.close(); if (verificationCanvas) verificationCanvas.width = verificationCanvas.height = 0 }
        },
        close() { canvas.width = canvas.height = 0; pixels = null; context = null },
      }
    },
  }
}
