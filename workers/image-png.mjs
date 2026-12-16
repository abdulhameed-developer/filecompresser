import { ImagePipelineError } from './image-metadata.mjs'

export const PNG_MODES = ['recommended', 'lossless', 'smart', 'maximum', 'target']
export const PNG_COLOR_LIMITS = [256, 128, 64, 32, 16]
export const PNG_TARGET_COLOR_LIMITS = [256, 128, 64, 32, 16, 8, 4, 2]
export const PNG_HIGH_PRECISION_NOTE = 'Color reduction was skipped to preserve the PNG’s original 16-bit samples and alpha. Only original-byte lossless optimization was allowed.'
export const PNG_HDR_NOTE = 'Color reduction was skipped because this PNG contains HDR or coding-independent color metadata. Only original-byte lossless optimization preserving its samples and color metadata was allowed.'
export const PNG_QUALITY_GUARDS = {
  // Dense photo/rocket fixtures retained detail at40dB yet exceeded48 peak
  // error. Only Recommended's independently measured local-luma screen allows
  // the wider96 bound; exact alpha/dimensions and40dB remain mandatory.
  recommended: { minimumPsnr: 40, maximumError: 96, minimumBlockLumaSsim8: 0.985 },
  smart: { minimumPsnr: 40, maximumError: 36 },
  maximum: { minimumPsnr: 34, maximumError: 64 },
  target: { minimumPsnr: 34, maximumError: 64 },
}

/**
 * Opaque photographic PNGs (AI renders, photos saved as PNG) almost never pass
 * the plain-error guards above with an undithered palette: smooth gradients
 * band. Error-diffused palettes trade per-pixel error for fine noise that the
 * eye averages out, so they are judged on 3×3-averaged RGB (perceptual PSNR)
 * with a lower plain-PSNR floor that still rejects broken output.
 */
export const PNG_DITHER_GUARDS = {
  // Trials run in order until one passes. Strength scales the diffused error:
  // lower is smaller, higher keeps busy or saturated content closer.
  recommended: { minimumPerceptualPsnr: 38, minimumPsnr: 28, trials: [[256, 0.55], [256, 0.85]] },
  smart: { minimumPerceptualPsnr: 42, minimumPsnr: 32, trials: [[256, 0.85]] },
  maximum: { minimumPerceptualPsnr: 35, minimumPsnr: 26, trials: [[128, 0.6], [256, 0.6], [256, 0.85]] },
}

export function pngDitherAccepted(trial, metrics, mode) {
  const guard = PNG_DITHER_GUARDS[mode]
  return Boolean(guard && metrics.alphaEqual === true && metrics.hasAlpha !== true &&
    typeof trial.perceptualPsnr === 'number' && trial.perceptualPsnr >= guard.minimumPerceptualPsnr &&
    typeof metrics.compositePsnr === 'number' && metrics.compositePsnr >= guard.minimumPsnr &&
    // The encoded file must decode to exactly the dithered pixels that were scored.
    typeof trial.expectedPsnr === 'number' && Math.abs(metrics.compositePsnr - trial.expectedPsnr) < 0.05)
}

export function pngModeFor(options = {}) {
  if (PNG_MODES.includes(options.pngMode)) return options.pngMode
  return options.mode === 'target' ? 'target' : options.mode === 'maximum' ? 'maximum' : options.mode === 'recommended' || !options.mode ? 'recommended' : 'lossless'
}

/** Bound palette analysis to257 Set entries, not one entry per source pixel. */
export function exactPngPaletteColorCount(data, cancelled = () => false) {
  const colors = new Set()
  for (let offset = 0; offset < data.length; offset += 4) {
    if ((offset & 131071) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    colors.add(((data[offset] << 24) | (data[offset + 1] << 16) | (data[offset + 2] << 8) | data[offset + 3]) >>> 0)
    if (colors.size > 256) return null
  }
  return colors.size
}

export function hasExactPngPalette(data, cancelled = () => false) {
  return exactPngPaletteColorCount(data, cancelled) !== null
}

/** Encode an existing8-bit palette with no quantization and no new profile.
 * Header/worker eligibility is checked by the caller before decoding here.
 * Original PNG RGBA preserves RGB values hidden behind transparent pixels. */
export function encodeExactPngPalette(original, codec, cancelled = () => false) {
  const source = codec.decode(original.buffer.slice(original.byteOffset, original.byteOffset + original.byteLength))
  if (source.depth !== 8) return null
  const rgba = new Uint8Array(codec.toRGBA8(source)[0])
  if (rgba.length !== source.width * source.height * 4) return null
  const colorCount = exactPngPaletteColorCount(rgba, cancelled)
  if (colorCount === null) return null
  const bytes = new Uint8Array(codec.encode([rgba.buffer], source.width, source.height, 0))
  if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
  return pngDecodedSamplesEqual(original, bytes, codec, cancelled) ? { bytes, width: source.width, height: source.height, colorCount } : null
}

/** For high-precision/profiled PNGs, canvas RGBA cannot prove sample fidelity. */
export function pngOriginalSamplesEqual(originalBytes, encodedBytes, codec, cancelled = () => false) {
  const buffer = bytes => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  const original = codec.decode(buffer(originalBytes)), encoded = codec.decode(buffer(encodedBytes))
  // A representation change might be lossless, but accepting it would need a
  // separate exact conversion proof. Conservatively keep the original instead.
  if (original.width !== encoded.width || original.height !== encoded.height || original.depth !== encoded.depth || original.ctype !== encoded.ctype || original.data.length !== encoded.data.length) return false
  for (let i = 0; i < original.data.length; i++) {
    if ((i & 131071) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    if (original.data[i] !== encoded.data[i]) return false
  }
  return pngProtectedMetadataEqual(originalBytes, encodedBytes, true)
}

function pngProtectedMetadataEqual(originalBytes, encodedBytes, includePalette = false) {
  const protectedChunks = new Set(['cICP', 'iCCP', 'gAMA', 'cHRM', 'sRGB', 'mDCV', 'cLLI', 'eXIf', ...(includePalette ? ['PLTE', 'tRNS'] : [])])
  const chunks = bytes => {
    const result = []
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const length = view.getUint32(offset)
      if (offset + length + 12 > bytes.length) return null
      const name = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
      if (protectedChunks.has(name)) result.push({ name, data: bytes.subarray(offset + 8, offset + 8 + length) })
      offset += length + 12
      if (name === 'IEND') break
    }
    return result.sort((a, b) => a.name.localeCompare(b.name))
  }
  const first = chunks(originalBytes), second = chunks(encodedBytes)
  if (!first || !second || first.length !== second.length) return false
  return first.every((chunk, index) => chunk.name === second[index].name && chunk.data.length === second[index].data.length && chunk.data.every((value, byte) => value === second[index].data[byte]))
}

/** A final lossless refinement must preserve the accepted8-bit RGBA samples. */
export function pngDecodedSamplesEqual(originalBytes, encodedBytes, codec, cancelled = () => false) {
  const buffer = bytes => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  const original = codec.decode(buffer(originalBytes)), encoded = codec.decode(buffer(encodedBytes))
  if (original.width !== encoded.width || original.height !== encoded.height || original.depth === 16 || encoded.depth === 16) return false
  const first = new Uint8Array(codec.toRGBA8(original)[0]), second = new Uint8Array(codec.toRGBA8(encoded)[0])
  if (first.length !== second.length) return false
  for (let i = 0; i < first.length; i++) {
    if ((i & 131071) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    if (first[i] !== second[i]) return false
  }
  return pngProtectedMetadataEqual(originalBytes, encodedBytes)
}

/**
 * Quantize appearance in premultiplied RGBA, then restore the source alpha
 * plane exactly. Rich alpha may require a truecolor PNG rather than an indexed
 * PNG: color reduction never grants permission to round opacity or flatten it.
 */
export function quantizePngPixels(original, colorLimit, codec, cancelled = () => false) {
  if (!Number.isInteger(colorLimit) || colorLimit < 2 || colorLimit > 256) throw new ImagePipelineError('Invalid PNG color limit.', 'invalid-image-options')
  const premultiplied = new Uint8Array(original.length)
  for (let i = 0; i < original.length; i += 4) {
    if ((i & 131071) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    const alpha = original[i + 3]
    premultiplied[i] = Math.round(original[i] * alpha / 255)
    premultiplied[i + 1] = Math.round(original[i + 1] * alpha / 255)
    premultiplied[i + 2] = Math.round(original[i + 2] * alpha / 255)
    premultiplied[i + 3] = alpha
  }
  // This synchronous section runs inside the job's dedicated worker, whose
  // termination cancels it even while the quantizer itself is busy.
  const quantized = new Uint8Array(codec.quantize(premultiplied.buffer, colorLimit).abuf)
  if (quantized.length !== original.length) throw new ImagePipelineError('The PNG quantizer returned an invalid pixel buffer.', 'invalid-output')
  for (let i = 0; i < quantized.length; i += 4) {
    if ((i & 131071) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    const paletteAlpha = quantized[i + 3]
    for (let channel = 0; channel < 3; channel++)
      quantized[i + channel] = paletteAlpha ? Math.min(255, Math.round(quantized[i + channel] * 255 / paletteAlpha)) : 0
    quantized[i + 3] = original[i + 3]
  }
  return quantized
}

/** Accumulate real decoded differences without allocating another full image. */
export function createPngComparison(cancelled = () => false) {
  let pixels = 0, blackError = 0, whiteError = 0, maximumError = 0
  let pixelsEqual = true, alphaEqual = true
  return {
    add(original, actual, originalOffset = 0, actualOffset = 0, count = Math.min(original.length - originalOffset, actual.length - actualOffset) / 4) {
      for (let pixel = 0; pixel < count; pixel++) {
        if ((pixels & 32767) === 0 && cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
        const source = originalOffset + pixel * 4, output = actualOffset + pixel * 4
        const sourceAlpha = original[source + 3], outputAlpha = actual[output + 3]
        if (sourceAlpha !== outputAlpha) { alphaEqual = false; pixelsEqual = false }
        for (let channel = 0; channel < 3; channel++) {
          if (original[source + channel] !== actual[output + channel]) pixelsEqual = false
          const black = (actual[output + channel] * outputAlpha - original[source + channel] * sourceAlpha) / 255
          const white = black + sourceAlpha - outputAlpha
          blackError += black * black; whiteError += white * white
          maximumError = Math.max(maximumError, Math.abs(black), Math.abs(white))
        }
        pixels++
      }
    },
    result() {
      const compositeMse = pixels ? Math.max(blackError, whiteError) / (pixels * 3) : Infinity
      return { pixelsEqual, alphaEqual, compositeMse, compositePsnr: compositeMse === 0 ? Infinity : 10 * Math.log10(255 * 255 / compositeMse), compositeMaximumError: maximumError }
    },
  }
}

export function pngQualityAccepted(metrics, mode) {
  // Explicit Target mode prioritizes bytes over color fidelity. Alpha remains
  // exact; ordinary Smart/Maximum retain their stricter appearance thresholds.
  if (mode === 'target') return metrics.alphaEqual === true && typeof metrics.compositePsnr === 'number' && !Number.isNaN(metrics.compositePsnr) && Number.isFinite(metrics.compositeMaximumError) && metrics.compositeMaximumError >= 0 && metrics.compositeMaximumError <= 255
  const guard = PNG_QUALITY_GUARDS[mode]
  const maximumError = mode === 'recommended' && metrics.hasAlpha !== false ? 48 : guard?.maximumError
  return Boolean(guard && metrics.alphaEqual === true &&
    typeof metrics.compositePsnr === 'number' && metrics.compositePsnr >= guard.minimumPsnr &&
    Number.isFinite(metrics.compositeMaximumError) && metrics.compositeMaximumError <= maximumError &&
    (mode !== 'recommended' || Number.isFinite(metrics.blockLumaSsim8) && metrics.blockLumaSsim8 >= guard.minimumBlockLumaSsim8))
}

/**
 * Bounded real-palette search; byte sizes and fidelity need not be monotonic.
 * @param {{ mode: string, targetBytes?: number, allowLosslessColorTrial?: boolean, structure?: string, hasAlpha?: boolean }} options
 */
export async function choosePngCandidate(lossless, options, hooks) {
  const { quantize, verify, unavailableNote = 'Color-reduction trials were unavailable; a verified lossless PNG was used.', cancelled = () => false, progress = () => {} } = hooks
  const quantizeDithered = hooks.quantizeDithered
  const { mode, targetBytes } = options
  const assertActive = () => { if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled') }
  let best = { ...lossless, compressionKind: 'lossless' }
  best.verified = best.verified ?? await verify(best)
  assertActive()
  if (!best.verified.pixelsEqual) throw new ImagePipelineError('The PNG encoder changed pixel values. No output was labeled as lossless.', 'pixel-mismatch')
  if (best.verified.alphaEqual === false) throw new ImagePipelineError('The PNG encoder changed transparency.', 'transparency')
  if (mode === 'lossless' || mode === 'target' && best.blob.size <= targetBytes) return best
  if (!quantize) return { ...best, note: unavailableNote }
  let accepted = 0, tested = 0
  // Opaque flat/edge content starts at64 and recovers at256 only after
  // rejection. Lower-color defaults remain excluded without paired proof.
  // Other opaque inputs test192 then256 only after rejection. Alpha remains
  // at256. Smart tests one higher-color candidate. Maximum starts at64 colors and
  // searches 32/16 if fidelity permits; if 64 fails it tries 128/256 instead.
  // Target keeps the greatest-color-first search for its maximum-byte limit.
  // Compare actual tested sizes. This bounded heuristic is not an exhaustive
  // proof of the smallest possible PNG or of invisible color changes.
  const opaqueFlatRecommended = mode === 'recommended' && options.hasAlpha === false && options.structure === 'flat-edges'
  const colorLimits = mode === 'recommended' ? options.hasAlpha !== false ? [256] : opaqueFlatRecommended ? [64, 256] : [192, 256] : mode === 'smart' ? [256] : mode === 'maximum' ? [64, 32, 16] : [...PNG_TARGET_COLOR_LIMITS]
  for (let index = 0; index < colorLimits.length; index++) {
    const colorLimit = colorLimits[index]
    assertActive()
    progress(`Testing PNG color reduction with up to ${colorLimit} colors…`)
    let trial
    try { trial = await quantize(colorLimit) }
    catch (error) {
      assertActive()
      if (error instanceof ImagePipelineError && error.code !== 'png-quantizer-unavailable') throw error
      return { ...best, note: 'Color reduction was unavailable on this device; the best verified PNG candidate was kept.' }
    }
    assertActive()
    if (!trial) return { ...best, note: 'Color reduction requires a browser worker; a verified lossless PNG was used.' }
    if (!(trial.blob instanceof Blob) || trial.blob.size <= 0) throw new ImagePipelineError('The PNG quantizer produced no valid output.', 'invalid-output')
    tested++
    trial = { ...trial, colorLimit, compressionKind: 'lossy' }
    trial.verified = await verify(trial)
    assertActive()
    // Stop conservatively at the first rejected fidelity level instead of
    // spending more CPU on progressively smaller color limits. This does not
    // assume that PNG byte size is monotonic or promise an exhaustive optimum.
    if (!pngQualityAccepted(trial.verified, mode)) {
      if (mode === 'recommended' && index + 1 < colorLimits.length) continue
      if (mode === 'maximum' && index === 0 && colorLimit === 64) { colorLimits.splice(1, 2, 128, 256); continue }
      if (mode === 'maximum' && colorLimit === 128 && colorLimits[index + 1] === 256) continue
      break
    }
    if (trial.verified.pixelsEqual && options.allowLosslessColorTrial !== false) {
      trial.compressionKind = 'lossless'
      trial.metadataNote = `${trial.metadataNote ?? ''} Decoded pixels were verified unchanged.`.trim()
    }
    accepted++
    // Refine up to three times between the first fitting coarse palette and the preceding
    // larger palette. Selection uses measured decoded error and actual bytes,
    // never an assumption that palettes produce monotonic sizes or fidelity.
    if (mode === 'target' && trial.blob.size <= targetBytes) {
      let fit = trial
      let lower = colorLimit, upper = colorLimits[index - 1] ?? colorLimit
      for (let refinement = 0; refinement < 3 && upper - lower > 1; refinement++) {
        const refinedLimit = Math.floor((upper + lower) / 2)
        progress(`Refining PNG color reduction with up to ${refinedLimit} colors…`)
        let refined
        try { refined = await quantize(refinedLimit) }
        catch (error) {
          assertActive()
          if (error instanceof ImagePipelineError && error.code !== 'png-quantizer-unavailable') throw error
          break // Optional refinement never discards an already verified fit.
        }
        assertActive()
        if (!refined?.blob?.size) break
        tested++
        const option = { ...refined, colorLimit: refinedLimit, compressionKind: 'lossy' }
        option.verified = await verify(option)
        assertActive()
        if (!pngQualityAccepted(option.verified, mode)) break
        if (option.blob.size <= targetBytes) {
          lower = refinedLimit
          if (option.verified.compositePsnr > fit.verified.compositePsnr) fit = option
        } else upper = refinedLimit
      }
      return { ...fit, pngTrials: tested }
    }
    if (trial.blob.size < best.blob.size) best = trial
    // A later default palette is only a higher-color recovery after rejection.
    // Keep the smallest actually verified result, including the lossless one.
    if (mode === 'recommended') break
  }
  // Dithered fallback for opaque photographic content when the plain palette
  // was rejected or did not beat the lossless file.
  if (best.compressionKind === 'lossless' && quantizeDithered && options.hasAlpha === false && PNG_DITHER_GUARDS[mode]) {
    for (const [colorLimit, strength] of PNG_DITHER_GUARDS[mode].trials) {
      assertActive()
      progress(`Testing dithered PNG color reduction with up to ${colorLimit} colors…`)
      let trial
      try { trial = await quantizeDithered(colorLimit, strength) }
      catch (error) {
        assertActive()
        if (error instanceof ImagePipelineError && error.code !== 'png-quantizer-unavailable') throw error
        break
      }
      assertActive()
      if (!trial?.blob?.size) break
      tested++
      trial = { ...trial, colorLimit, compressionKind: 'lossy', dithered: true }
      trial.verified = await verify(trial)
      assertActive()
      if (!pngDitherAccepted(trial, trial.verified, mode)) continue
      if (trial.blob.size < best.blob.size) { best = trial; break }
    }
  }
  return { ...best, pngTrials: tested, note: best.dithered
    ? `Color-reduced PNG with error-diffusion dithering passed a ${PNG_DITHER_GUARDS[mode].minimumPerceptualPsnr} dB perceptual-error guard. This numerical check is a heuristic, not a guarantee of invisible changes.`
    : best.compressionKind === 'lossy'
    ? mode === 'target' ? 'Target mode allowed strong color reduction; transparency and dimensions were preserved.' : `Color-reduced PNG passed the ${PNG_QUALITY_GUARDS[mode].minimumPsnr} dB composite-error guard. This numerical check is a heuristic, not a guarantee of invisible changes.`
    : `${tested} color-reduction trials ${accepted ? 'did not improve the lossless file size' : 'did not pass the color-error guard'}. The lossless candidate was kept.` }
}
