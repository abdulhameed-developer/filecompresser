import { ImagePipelineError, inspectImageHeader } from './image-metadata.mjs'
import { choosePngCandidate, PNG_HDR_NOTE, PNG_HIGH_PRECISION_NOTE, pngModeFor, pngDitherAccepted, pngQualityAccepted } from './image-png.mjs'

export const IMAGE_MODES = ['recommended', 'balanced', 'high-quality', 'maximum', 'target']
export const TARGET_QUALITY_FLOOR = 0
export const TARGET_QUALITY_CEILING = 1
export const TARGET_MAX_ENCODES = 16
export const IMAGE_MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
export const RECOMMENDED_FORMAT_QUALITY = { minimumCompositePsnr: 38, minimumBlockLumaSsim8: 0.96, maximumOutputFraction: 0.9 }
export const WEBP_DETAIL_POLICY = { trigger: 0.94, rescueMinimum: 0.93, minimumImprovement: 0.005, rescueQuality: 0.82 }

/** Runtime safety screen. Independent corpus measurements and human review
 * remain necessary; a single scalar does not establish invisible differences. */
export function recommendedFormatQualityAccepted(metrics) {
  return metrics?.alphaEqual === true &&
    typeof metrics.compositePsnr === 'number' && metrics.compositePsnr >= RECOMMENDED_FORMAT_QUALITY.minimumCompositePsnr &&
    Number.isFinite(metrics.blockLumaSsim8) && metrics.blockLumaSsim8 >= RECOMMENDED_FORMAT_QUALITY.minimumBlockLumaSsim8
}

const MODES = {
  recommended: { quality: 0.80, effort: 2 },
  balanced: { quality: 0.82, effort: 2 },
  'high-quality': { quality: 0.93, effort: 1 },
  maximum: { quality: 0.6, effort: 4 },
  target: { quality: TARGET_QUALITY_CEILING, effort: 4 },
}

function qualityFor(mode, override) {
  return typeof override === 'number' && Number.isFinite(override)
    ? Math.min(1, Math.max(0.1, override))
    : MODES[mode].quality
}

/**
 * Codec-independent policy. The adapter owns a single decoded image and its
 * canvas; tests can exercise byte/dimension policy without pretending Node has
 * a real browser encoder. Browser QA must independently inspect downloaded files.
 */
export async function runImagePipeline(file, options, adapter, hooks = {}) {
  const now = hooks.now ?? (() => performance.now())
  const started = now()
  const cancelled = hooks.cancelled ?? (() => false)
  const assertActive = () => {
    if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
  }
  const stage = message => { assertActive(); hooks.progress?.(0, message) }
  const imageMode = IMAGE_MODES.includes(options.mode) ? options.mode : 'recommended'
  stage('Checking image dimensions and animation…')
  const header = await inspectImageHeader(file, cancelled)
  assertActive()
  const outputFormat = options.outputFormat ?? header.format
  if (!IMAGE_MIME[outputFormat]) throw new ImagePipelineError('Choose JPG, PNG or WebP as the output format.', 'unsupported-image')
  if (outputFormat === 'jpeg' && header.jpegPrecisionSafe === false)
    throw new ImagePipelineError('JPEG conversion cannot safely verify this 16-bit PNG’s opacity from an 8-bit preview. Keep PNG, or use a 16-bit image editor to confirm and remove transparency before converting.', 'image-precision')
  const pngMode = outputFormat === 'png' ? pngModeFor(options) : undefined
  const mode = outputFormat === 'png' ? pngMode === 'target' ? 'target' : 'balanced' : imageMode
  const targetBytes = mode === 'target' && Number.isSafeInteger(options.targetSize) && options.targetSize > 0 && options.targetSize <= 200_000_000
    ? options.targetSize : undefined
  if (mode === 'target' && !targetBytes)
    throw new ImagePipelineError('Enter a positive maximum file size from 1 to 200,000,000 whole bytes before using Target Size.', 'target-required')
  // A format cannot fit below even its fixed container framing. Reject this
  // provably impossible case before allocating/encoding a full raster.
  const framingBytes = { jpeg: 4, png: 57, webp: 20 }[outputFormat]
  if (targetBytes && targetBytes < framingBytes) throw new ImagePipelineError(`Target not met. A valid ${outputFormat === 'jpeg' ? 'JPG' : outputFormat.toUpperCase()} container needs at least ${framingBytes} bytes before its image data, above your ${targetBytes.toLocaleString('en-US')}-byte limit. Choose a larger limit. Your original file is unchanged; no above-limit result was saved.`, 'target-unreachable')
  // Compression and format conversion never change display dimensions, even
  // when an old caller supplies former resize options.
  const geometry = { width: header.width, height: header.height }
  // Keep the established level 2 lossless baseline. The measured level 1 trial
  // was faster but substantially larger on gradients and 16-bit PNGs.
  // Target retains its stronger small-image lossless attempt: lowering it can
  // force color reduction or miss a limit that level 4 meets without pixel loss.
  const pngEffort = pngMode === 'target' && geometry.width * geometry.height <= 4_000_000 ? 4 : 2
  const converted = outputFormat !== header.format
  let decoded
  let attempts = 0
  let automaticPolicy
  let exactPngBaseline
  try {
    stage('Decoding once with browser color management…')
    decoded = await adapter.decode(file, header, geometry)
    assertActive()
    if (decoded.sourceWidth !== header.width || decoded.sourceHeight !== header.height)
      throw new ImagePipelineError('This browser could not preserve the image’s EXIF-oriented dimensions. No altered output was returned.', 'dimension-mismatch')
    if (decoded.hasAlpha && outputFormat === 'jpeg')
      throw new ImagePipelineError('This image has transparency. Choose PNG or WebP to preserve it; JPEG cannot store transparency.', 'transparency')

    if (imageMode === 'recommended' && mode !== 'target' && (outputFormat !== 'png' || pngMode === 'recommended') && typeof options.quality !== 'number' && typeof decoded.analyze === 'function') {
      const measured = decoded.analyze()
      assertActive()
      const protectEdges = measured.structure === 'flat-edges'
      automaticPolicy = {
        structure: measured.structure,
        protectEdges,
        // Only measured low-variation continuous content gets a smaller first
        // trial. Actual decoded RGB detail, not this heuristic, admits output.
        smoothJpeg: outputFormat === 'jpeg' && measured.structure === 'continuous-tone' &&
          Number.isFinite(measured.flatFraction) && measured.flatFraction >= 0.65 &&
          Number.isFinite(measured.neighbourRms) && measured.neighbourRms <= 15,
        smallerWebpTrial: outputFormat === 'webp' && (protectEdges || measured.structure === 'continuous-tone' &&
          Number.isFinite(measured.flatFraction) && measured.flatFraction >= 0.98 &&
          Number.isFinite(measured.neighbourRms) && measured.neighbourRms <= 2),
        preserveChroma: outputFormat === 'jpeg' && measured.structure === 'mixed-detail',
        // Native WebP trials at 80 preserved photographic fine texture that
        // softened at 75; fixed presets and explicit quality remain separate.
        quality: outputFormat === 'webp' ? protectEdges ? 0.82 : measured.structure === 'continuous-tone' ? 0.80 : 0.75 : protectEdges ? 0.82 : measured.structure === 'mixed-detail' ? 0.88 : 0.80,
        note: measured.structure === 'mixed-detail' && outputFormat === 'jpeg' ? 'Automatic compression preserved full color detail in sampled dense textures.' : protectEdges ? 'Automatic compression protected sampled flat areas and sharp edges.' : outputFormat === 'jpeg' ? 'Automatic compression used sampled image detail and original resolution to select a quality/size balance.' : 'Automatic compression used sampled image detail to select a quality/size balance.',
      }
    }
    const automaticInspection = () => imageMode === 'recommended' ? {
      ...(automaticPolicy ? { automaticDecision: automaticPolicy.note, sampledStructure: automaticPolicy.structure } : {}),
      ...(header.jpegQualityEstimate !== undefined ? { sourceQualityEstimate: header.jpegQualityEstimate } : {}),
      ...(pngMode === 'recommended' && !converted && header.format === 'png' && header.bitDepth !== 16 && automaticPolicy?.structure === 'continuous-tone' ? {
        recommendedFormat: 'webp',
        recommendationNote: 'Optional: choose WebP in Settings and compare the result. This changes the file format.',
      } : {}),
      encodeAttempts: attempts,
    } : {}

    const unchanged = (outcome = 'unchanged', note = 'No smaller valid output was found at this setting. The original file is unchanged.') => ({
      blob: file.type === IMAGE_MIME[header.format] ? file : new Blob([file], { type: IMAGE_MIME[header.format] }),
      outcome,
      targetBytes,
      targetNote: note,
      inspection: {
        inputWidth: header.width, inputHeight: header.height,
        outputWidth: header.width, outputHeight: header.height,
        inputFormat: header.format, outputFormat: header.format,
        inputBytes: file.size, outputBytes: file.size,
        elapsedMs: Math.max(0, Math.round(now() - started)),
        encoder: 'Original file',
        ...automaticInspection(),
        metadataNote: 'Original bytes and metadata retained. EXIF orientation, when present, is reflected in the displayed dimensions.',
        inputHasAlpha: decoded.hasAlpha, outputHasAlpha: decoded.hasAlpha,
        ...(header.format === 'png' ? { compressionKind: 'original' } : {}),
      },
    })

    if (targetBytes && !converted && file.size <= targetBytes) {
      hooks.progress?.(100, 'Original already meets the size limit')
      return unchanged('target-met', 'The original already meets the maximum-byte limit. Its quality, dimensions and bytes were kept unchanged.')
    }

    // Reuse an exact palette as the verified lossless baseline. Only a proved
    // <=32-color source returns immediately; richer palettes may still benefit
    // from the independently guarded, bounded color-reduction search below.
    // Fixed PNG modes and Target keep their established independent searches.
    if (header.format === 'png' && !converted && pngMode === 'recommended' && imageMode === 'recommended' && typeof options.quality !== 'number' &&
      header.bitDepth === 8 && !header.hasProfile && !header.hasHdrMetadata && header.orientation === 1 && typeof decoded.exactPngPaletteCandidate === 'function') {
      stage('Checking whether the PNG already has an exact small palette…')
      const palette = await decoded.exactPngPaletteCandidate()
      assertActive()
      if (palette?.blob instanceof Blob && palette.blob.size > 0) {
        attempts++
        if (palette.originalSamplesEqual === true && palette.blob.size <= file.size * 0.9) {
          const actual = await inspectImageHeader(palette.blob, cancelled)
          assertActive()
          if (actual.format !== 'png' || palette.blob.type !== IMAGE_MIME.png || actual.width !== geometry.width || actual.height !== geometry.height)
            throw new ImagePipelineError('The exact PNG encoder returned an incorrect format or dimensions. No altered output was returned.', 'invalid-output')
          const verified = await decoded.verify(palette.blob, 'png')
          assertActive()
          if (verified.width !== geometry.width || verified.height !== geometry.height || verified.pixelsEqual !== true || verified.alphaEqual !== true || decoded.hasAlpha && !verified.hasAlpha)
            throw new ImagePipelineError('The exact PNG candidate did not preserve its pixels and transparency. No lossy output was labeled lossless.', 'pixel-mismatch')
          exactPngBaseline = { ...palette, verified, compressionKind: 'lossless' }
          if (Number.isInteger(palette.colorCount) && palette.colorCount >= 1 && palette.colorCount <= 32) {
            hooks.progress?.(100, 'Exact PNG palette verified')
            return {
              blob: palette.blob,
              outcome: 'reduced',
              targetNote: 'The image already uses at most 32 exact RGBA colors. Its palette was encoded without changing any original decoded color or alpha byte.',
              inspection: {
                inputWidth: header.width, inputHeight: header.height, outputWidth: verified.width, outputHeight: verified.height,
                inputFormat: 'png', outputFormat: 'png', inputBytes: file.size, outputBytes: palette.blob.size,
                elapsedMs: Math.max(0, Math.round(now() - started)), encoder: palette.encoder,
                ...automaticInspection(),
                automaticDecision: 'Recommended encoded the existing exact PNG palette without reducing colors.',
                metadataNote: palette.metadataNote,
                compressionKind: 'lossless', qualityUsed: undefined,
                inputHasAlpha: decoded.hasAlpha, outputHasAlpha: verified.hasAlpha,
              },
            }
          }
        }
      }
    }

    // Recommended format selection is explicitly opted into by the ordinary
    // UI. Existing callers, Keep original, fixed presets, explicit conversions
    // and Target Size retain their existing independent format/byte contracts.
    // Try at most two WebP encodes before the established source-format path.
    // An accepted photo WebP avoids the expensive PNG palette/refinement work.
    const formatSelectionAllowed = options.outputPolicy === 'recommended' &&
      imageMode === 'recommended' && mode !== 'target' && !options.outputFormat &&
      typeof options.quality !== 'number' && (!header.hasProfile || header.colorProfile === 'srgb') &&
      (automaticPolicy?.structure === 'continuous-tone' || header.format === 'jpeg' && automaticPolicy?.structure === 'flat-edges') &&
      (header.format === 'png' && header.bitDepth !== 16 && pngMode === 'recommended' ||
        header.format === 'jpeg' && (header.jpegQualityEstimate === undefined || header.jpegQualityEstimate > Math.max(80, Math.round(automaticPolicy.quality * 100))))
    let automaticJpegBaseline, automaticJpegLossless
    const jpegDetailScreenAllowed = header.format === 'jpeg' && outputFormat === 'jpeg' && imageMode === 'recommended' &&
      mode !== 'target' && typeof options.quality !== 'number' && automaticPolicy?.structure === 'continuous-tone'
    const prepareAutomaticJpeg = async () => {
      const encodeTrial = async (quality, preserveChroma = false) => {
        attempts++
        stage(preserveChroma ? 'Trying a higher-quality JPG…' : 'Compressing image…')
        const trial = { ...await decoded.encode('jpeg', quality, MODES.recommended.effort, ...(preserveChroma ? [{ preserveChroma: true }] : [])), quality }
        assertActive()
        const actual = await inspectImageHeader(trial.blob, cancelled)
        assertActive()
        if (actual.format !== 'jpeg' || trial.blob.type !== IMAGE_MIME.jpeg || actual.width !== geometry.width || actual.height !== geometry.height)
          throw new ImagePipelineError('The JPEG encoder returned an incorrect format or dimensions. No altered output was returned.', 'invalid-output')
        return trial
      }
      const verifyDetail = async (trial, minimum = 0.90) => {
        stage('Checking photo detail…')
        const verified = await decoded.verify(trial.blob, 'jpeg', { measureColorQuality: true })
        assertActive()
        trial.verified = verified
        return verified.width === geometry.width && verified.height === geometry.height && !verified.hasAlpha && verified.alphaEqual === true &&
          Number.isFinite(verified.blockRgbSsim8) && verified.blockRgbSsim8 >= minimum
      }
      const original = () => ({
        blob: file.type === IMAGE_MIME.jpeg ? file : new Blob([file], { type: IMAGE_MIME.jpeg }), encoder: 'Original file', quality: undefined,
        note: 'Recommended kept the original JPEG because no smaller tested JPEG passed its decoded color-detail check.',
        metadataNote: 'Original encoded image scans and metadata retained.',
      })
      // Flat JPEG graphics keep the established edge-protecting setting as
      // their same-format baseline before a separately verified WebP trial.
      if (automaticPolicy.protectEdges) return encodeTrial(automaticPolicy.quality)
      if (automaticPolicy.smoothJpeg) {
        try {
          const smaller = await encodeTrial(0.75)
          if (smaller.blob.size <= file.size * 0.98 && await verifyDetail(smaller, 0.945)) {
            automaticPolicy.note = 'Automatic compression selected a smaller JPEG after checking the decoded detail of sampled low-variation content.'
            return smaller
          }
        } catch (error) {
          assertActive()
          if (error instanceof ImagePipelineError && error.code === 'cancelled') throw error
          // An optional smaller first trial never removes the normal path.
        }
      }
      const first = await encodeTrial(0.80)
      // A nonbeneficial JPEG can still serve as a size comparison for WebP;
      // it will never replace the original through the final byte guard.
      if (first.blob.size > file.size * 0.98 || await verifyDetail(first)) return first
      let rescue
      try { rescue = await encodeTrial(0.90, true) }
      catch (error) {
        assertActive()
        if (error instanceof ImagePipelineError && error.code === 'cancelled') throw error
        return original()
      }
      if (rescue.blob.size > file.size * 0.98 || !await verifyDetail(rescue)) return original()
      automaticPolicy.note = 'Automatic compression used one verified higher-quality JPEG trial to protect measured color detail.'
      rescue.note = 'A lower-quality JPEG trial did not meet the color-detail check. The verified higher-quality result uses full color resolution and preserves the original dimensions.'
      return rescue
    }
    if (formatSelectionAllowed) {
      let selectionBytes = file.size
      if (header.format === 'jpeg') {
        // A WebP must improve on the useful JPEG alternative, not merely on an
        // unnecessarily large source. Reuse this one encode if WebP loses.
        automaticJpegBaseline = await prepareAutomaticJpeg()
        selectionBytes = Math.min(selectionBytes, automaticJpegBaseline.blob.size)
        if (typeof decoded.losslessCandidate === 'function') {
          automaticJpegLossless = await decoded.losslessCandidate()
          assertActive()
          if (automaticJpegLossless?.blob?.size > 0) selectionBytes = Math.min(selectionBytes, automaticJpegLossless.blob.size)
        }
      }
      for (const quality of [0.88, 0.95]) {
        assertActive()
        attempts++
        stage('Trying a smaller WebP…')
        let trial
        try { trial = await decoded.encode('webp', quality, 2) }
        catch (error) {
          assertActive()
          // A missing optional output encoder must not break normal compression.
          if (error instanceof ImagePipelineError && error.code !== 'format-mismatch' && error.code !== 'unsupported-image') throw error
          break
        }
        assertActive()
        if (!(trial?.blob instanceof Blob) || trial.blob.size <= 0 || trial.blob.size > selectionBytes * RECOMMENDED_FORMAT_QUALITY.maximumOutputFraction) break
        const actual = await inspectImageHeader(trial.blob, cancelled)
        assertActive()
        if (actual.format !== 'webp' || trial.blob.type !== IMAGE_MIME.webp || actual.width !== geometry.width || actual.height !== geometry.height)
          throw new ImagePipelineError('The recommended encoder returned an incorrect format or dimensions. No altered output was returned.', 'invalid-output')
        stage('Checking output quality…')
        const verified = await decoded.verify(trial.blob, 'webp', { measureQuality: true })
        assertActive()
        if (verified.width !== geometry.width || verified.height !== geometry.height || decoded.hasAlpha && !verified.hasAlpha || !recommendedFormatQualityAccepted(verified)) continue
        hooks.progress?.(100, 'Recommended output verified')
        return {
          blob: trial.blob,
          outcome: 'converted',
          targetNote: 'Recommended selected WebP after checking its decoded detail, colors and transparency. The original dimensions were preserved. Choose Keep original format when you need the source format.',
          inspection: {
            inputWidth: header.width, inputHeight: header.height,
            outputWidth: verified.width, outputHeight: verified.height,
            inputFormat: header.format, outputFormat: 'webp',
            inputBytes: file.size, outputBytes: trial.blob.size,
            elapsedMs: Math.max(0, Math.round(now() - started)),
            encoder: trial.encoder,
            ...automaticInspection(),
            automaticDecision: 'Recommended selected a smaller WebP after decoded quality and exact-alpha checks.',
            outputPolicy: 'recommended',
            recommendedFormat: undefined, recommendationNote: undefined,
            compressionKind: undefined,
            qualityUsed: quality,
            compositePsnr: verified.compositePsnr,
            blockLumaSsim8: verified.blockLumaSsim8,
            metadataNote: trial.metadataNote ?? 'EXIF orientation normalized. Browser-managed colors rendered to sRGB; source EXIF, GPS and ICC metadata are not copied.',
            inputHasAlpha: decoded.hasAlpha, outputHasAlpha: verified.hasAlpha,
          },
        }
      }
      // WebP can soften dense colored detail despite its small byte size.
      // One high-quality full-chroma JPEG is the final bounded alternative
      // for an opaque photo PNG; never flatten alpha to fit a smaller file.
      if (header.format === 'png' && !decoded.hasAlpha) {
        attempts++
        stage('Trying a high-quality JPG…')
        let trial
        try { trial = await decoded.encode('jpeg', 0.96, 2, { preserveChroma: true }) }
        catch (error) {
          assertActive()
          if (error instanceof ImagePipelineError && !['jpeg-chroma-unavailable', 'format-mismatch', 'unsupported-image'].includes(error.code)) throw error
        }
        assertActive()
        if (trial?.blob instanceof Blob && trial.blob.size > 0 && trial.blob.size <= file.size * RECOMMENDED_FORMAT_QUALITY.maximumOutputFraction) {
          const actual = await inspectImageHeader(trial.blob, cancelled)
          assertActive()
          if (actual.format !== 'jpeg' || trial.blob.type !== IMAGE_MIME.jpeg || actual.width !== geometry.width || actual.height !== geometry.height)
            throw new ImagePipelineError('The recommended JPEG encoder returned an incorrect format or dimensions. No altered output was returned.', 'invalid-output')
          const verified = await decoded.verify(trial.blob, 'jpeg', { measureQuality: true })
          assertActive()
          if (verified.width === geometry.width && verified.height === geometry.height && !verified.hasAlpha && recommendedFormatQualityAccepted(verified)) {
            hooks.progress?.(100, 'Recommended JPG verified')
            return {
              blob: trial.blob, outcome: 'converted',
              targetNote: 'Recommended selected a high-quality JPG after checking decoded detail and colors. JPG uses lossy encoding with full color resolution; original dimensions were preserved and the source had no transparency. Choose Keep original format when you need PNG.',
              inspection: {
                inputWidth: header.width, inputHeight: header.height, outputWidth: verified.width, outputHeight: verified.height,
                inputFormat: header.format, outputFormat: 'jpeg', inputBytes: file.size, outputBytes: trial.blob.size,
                elapsedMs: Math.max(0, Math.round(now() - started)), encoder: trial.encoder,
                ...automaticInspection(),
                automaticDecision: 'Recommended selected a smaller high-quality JPG after full-color detail checks.',
                outputPolicy: 'recommended', recommendedFormat: undefined, recommendationNote: undefined,
                compressionKind: undefined, qualityUsed: 0.96,
                compositePsnr: verified.compositePsnr, blockLumaSsim8: verified.blockLumaSsim8,
                metadataNote: trial.metadataNote ?? 'EXIF orientation normalized. Browser-managed colors rendered to sRGB; source EXIF, GPS and ICC metadata are not copied.',
                inputHasAlpha: false, outputHasAlpha: false,
              },
            }
          }
        }
      }
    }

    const encode = async (quality, pngEncodingEffort = pngEffort) => {
      attempts++
      stage(outputFormat === 'png' ? `Optimizing PNG without changing pixels (effort ${pngEncodingEffort})…` : mode === 'target'
        ? `Encoding trial ${attempts} of at most ${TARGET_MAX_ENCODES} at ${Math.round(quality * 100)}% quality…`
        : imageMode === 'recommended' && typeof options.quality !== 'number' ? 'Compressing image…' : `Encoding at ${Math.round(quality * 100)}% quality…`)
      const effort = outputFormat === 'png' ? pngEncodingEffort : MODES[mode].effort
      const candidate = automaticPolicy?.preserveChroma
        ? await decoded.encode(outputFormat, quality, effort, { preserveChroma: true })
        : await decoded.encode(outputFormat, quality, effort)
      assertActive()
      if (!candidate?.blob || candidate.blob.size <= 0)
        throw new ImagePipelineError('The image encoder produced no valid output.', 'invalid-output')
      return { ...candidate, quality: outputFormat === 'png' ? undefined : quality }
    }

    let candidate
    if (outputFormat === 'png') {
      const verifyPng = async trial => {
        if (!trial?.blob || trial.blob.size <= 0) throw new ImagePipelineError('The PNG encoder produced no valid output.', 'invalid-output')
        const actual = await inspectImageHeader(trial.blob, cancelled)
        assertActive()
        if (actual.format !== 'png' || trial.blob.type !== IMAGE_MIME.png)
          throw new ImagePipelineError('The browser did not produce the requested image format. No mislabeled output was returned.', 'format-mismatch')
        if (actual.width !== geometry.width || actual.height !== geometry.height)
          throw new ImagePipelineError('The encoder changed the requested dimensions. No incorrectly sized output was returned.', 'dimension-mismatch')
        if (header.bitDepth === 16 && actual.bitDepth !== 16)
          throw new ImagePipelineError('The PNG encoder changed 16-bit sample precision. No 8-bit normalized PNG was returned as lossless.', 'image-precision')
        const verified = await decoded.verify(trial.blob, 'png', ...(pngMode === 'recommended' && trial.compressionKind === 'lossy' ? [{ measureQuality: true }] : []))
        assertActive()
        if (verified.width !== geometry.width || verified.height !== geometry.height)
          throw new ImagePipelineError('The downloaded image did not decode at the expected dimensions.', 'dimension-mismatch')
        if (decoded.hasAlpha && !verified.hasAlpha)
          throw new ImagePipelineError('The encoded image lost transparency. No flattened output was returned.', 'transparency')
        return verified
      }
      // Compare every color-reduction mode with an independently verified
      // lossless candidate; a lossy file must not replace a smaller lossless one.
      let lossless = exactPngBaseline ?? await encode(undefined)
      // Target has a byte-first contract. Large images start with the quicker
      // lossless pass, but must try the stronger available pass before color
      // reduction/refusal. The source remains decoded once and no dimensions,
      // alpha or16-bit samples are traded away to satisfy the limit.
      if (pngMode === 'target' && lossless.blob.size > targetBytes && pngEffort < 4) {
        const stronger = await encode(undefined, 4)
        if (stronger.blob.size < lossless.blob.size) lossless = stronger
      }
      candidate = await choosePngCandidate(lossless, { mode: pngMode, targetBytes, structure: automaticPolicy?.structure, hasAlpha: decoded.hasAlpha, allowLosslessColorTrial: !header.hasProfile && !decoded.hasAlpha && header.orientation === 1 }, {
        // Cheap trial optimization happens before selection. The expensive
        // refinement below is performed only once for the chosen lossy file.
        quantize: header.bitDepth !== 16 && !header.hasHdrMetadata && !decoded.pngQuantizationUnavailableNote && typeof decoded.quantizePng === 'function' ? colorLimit => decoded.quantizePng(colorLimit, 1) : undefined,
        quantizeDithered: header.bitDepth !== 16 && !header.hasHdrMetadata && !decoded.hasAlpha && !decoded.pngQuantizationUnavailableNote && typeof decoded.quantizePng === 'function' ? (colorLimit, strength) => decoded.quantizePng(colorLimit, 1, { dithered: true, strength }) : undefined,
        unavailableNote: decoded.pngQuantizationUnavailableNote ?? (header.bitDepth === 16 ? PNG_HIGH_PRECISION_NOTE : header.hasHdrMetadata ? PNG_HDR_NOTE : undefined),
        verify: verifyPng,
        cancelled,
        progress: message => stage(message),
      })
      if (candidate.compressionKind === 'lossy' && typeof decoded.refinePng === 'function') {
        stage('Refining the selected PNG candidate once…')
        const refined = await decoded.refinePng(candidate.blob, pngMode === 'target' ? 4 : pngEffort)
        assertActive()
        if (refined?.size > 0 && refined.size < candidate.blob.size) {
          const verified = await verifyPng({ blob: refined, compressionKind: 'lossy' })
          if (candidate.dithered ? pngDitherAccepted(candidate, verified, pngMode) : pngQualityAccepted(verified, pngMode)) candidate = { ...candidate, blob: refined, verified }
        }
      }
      if (candidate.note) candidate.metadataNote = `${candidate.metadataNote ?? ''} ${candidate.note}`.trim()
    } else if (mode === 'target') {
      if (!converted && decoded.losslessCandidate) {
        const lossless = await decoded.losslessCandidate()
        assertActive()
        if (lossless?.blob?.size > 0 && lossless.blob.size <= targetBytes) { candidate = lossless }
      }
      if (!candidate) {
        // Probe a real coarse curve, including intermediate qualities even when
        // the lowest setting misses. Codec sizes need not be monotonic. Keep
        // every measured fit; refinement never replaces it with an overshoot.
        const trials = []
        for (const percent of [100, 85, 70, 55, 40, 25, 10, 0]) {
          const trial = await encode(percent / 100)
          trials.push(trial)
          if (!candidate || trial.blob.size < candidate.blob.size) candidate = trial
          if (trial.blob.size <= targetBytes) break
        }
        let best = trials.filter(trial => trial.blob.size <= targetBytes).sort((a, b) => b.quality - a.quality)[0]
        if (best) {
          let lower = Math.round(best.quality * 100)
          let upper = Math.min(...trials.filter(trial => trial.quality > best.quality).map(trial => Math.round(trial.quality * 100)), 101)
          while (attempts < TARGET_MAX_ENCODES && upper - lower > 1) {
            const percent = Math.floor((lower + upper) / 2)
            const trial = await encode(percent / 100)
            if (trial.blob.size <= targetBytes) { best = trial; lower = percent }
            else upper = percent
          }
          candidate = best
        }
      }
    } else {
      // Flat graphics and exceptionally low-variation WebP sources may admit
      // a smaller trial, but only a stricter decoded RGB/alpha screen selects
      // it. A failed optional trial preserves the ordinary independent path.
      let smallerWebp
      if (header.format === 'webp' && outputFormat === 'webp' && !options.outputFormat && imageMode === 'recommended' &&
        typeof options.quality !== 'number' && automaticPolicy?.smallerWebpTrial && (!header.hasProfile || header.colorProfile === 'srgb')) {
        try {
          const trial = await encode(0.75)
          if (trial.blob.size <= file.size * 0.98) {
            const actual = await inspectImageHeader(trial.blob, cancelled)
            assertActive()
            if (actual.format !== 'webp' || trial.blob.type !== IMAGE_MIME.webp || actual.width !== geometry.width || actual.height !== geometry.height)
              throw new ImagePipelineError('The WebP encoder returned an incorrect format or dimensions. No altered output was returned.', 'invalid-output')
            stage('Checking image detail…')
            const verified = await decoded.verify(trial.blob, 'webp', { measureColorQuality: true })
            assertActive()
            if (verified.width === geometry.width && verified.height === geometry.height && verified.alphaEqual === true &&
              (!decoded.hasAlpha || verified.hasAlpha) && typeof verified.compositePsnr === 'number' && verified.compositePsnr >= 38 &&
              Number.isFinite(verified.blockRgbSsim8) && verified.blockRgbSsim8 >= 0.985) {
              smallerWebp = { ...trial, verified, graphicQualityVerified: true }
              automaticPolicy.note = 'Automatic compression selected a smaller WebP after a strict decoded color-detail and transparency check.'
            }
          }
        } catch (error) {
          assertActive()
          if (error instanceof ImagePipelineError && error.code === 'cancelled') throw error
        }
      }
      // Recognized low-quality JPEGs are not blindly decoded/re-encoded
      // again in Automatic. Metadata-only cleanup keeps their image scans exact.
      // Unknown/custom tables do not acquire a fabricated source percentage.
      const scanQualityCeiling = Math.max(80, Math.round((automaticPolicy?.quality ?? MODES.recommended.quality) * 100))
      const keepJpegScans = imageMode === 'recommended' && typeof options.quality !== 'number' && !converted && header.format === 'jpeg' && header.jpegQualityEstimate !== undefined && header.jpegQualityEstimate <= scanQualityCeiling
      if (keepJpegScans) {
        candidate = typeof decoded.losslessCandidate === 'function' ? await decoded.losslessCandidate() : null
        assertActive()
        if (!candidate?.blob?.size) return unchanged('unchanged', `The JPEG already uses a recognized quantization setting of ${scanQualityCeiling} or below. Its original image scans were kept to avoid another lossy generation.`)
        candidate.note = `The JPEG already uses a recognized quantization setting of ${scanQualityCeiling} or below. Only metadata was removed; its encoded image scans were preserved.`
      } else candidate = smallerWebp ?? automaticJpegBaseline ?? (jpegDetailScreenAllowed ? await prepareAutomaticJpeg() : await encode(typeof options.quality === 'number' ? qualityFor(mode, options.quality) : automaticPolicy?.quality ?? qualityFor(mode, options.quality)))
      // A metadata-only alternative can preserve JPEG fidelity when a lossy
      // re-encode gives no useful reduction. It is never used for conversions.
      if (!keepJpegScans && !converted && decoded.losslessCandidate) {
        const lossless = automaticJpegLossless ?? await decoded.losslessCandidate()
        assertActive()
        if (lossless?.blob?.size > 0 && lossless.blob.size < candidate.blob.size) candidate = lossless
      }
      if (header.format === 'webp' && outputFormat === 'webp' && imageMode === 'recommended' && typeof options.quality !== 'number' &&
        automaticPolicy?.structure === 'continuous-tone' && !candidate.graphicQualityVerified && candidate.blob.size <= file.size * 0.98) {
        const verifyWebpDetail = async trial => {
          const actual = await inspectImageHeader(trial.blob, cancelled)
          assertActive()
          if (actual.format !== 'webp' || trial.blob.type !== IMAGE_MIME.webp || actual.width !== geometry.width || actual.height !== geometry.height)
            throw new ImagePipelineError('The WebP encoder returned an incorrect format or dimensions. No altered output was returned.', 'invalid-output')
          stage('Checking image detail…')
          const verified = await decoded.verify(trial.blob, 'webp', { measureQuality: true })
          assertActive()
          if (verified.width !== geometry.width || verified.height !== geometry.height)
            throw new ImagePipelineError('The WebP image did not preserve the original dimensions.', 'dimension-mismatch')
          if (verified.alphaEqual === false || decoded.hasAlpha && !verified.hasAlpha)
            throw new ImagePipelineError('The WebP encoder changed transparency. No output with altered alpha was returned.', 'transparency')
          trial.verified = verified
          return verified
        }
        const first = await verifyWebpDetail(candidate)
        if (first.alphaEqual !== true || !Number.isFinite(first.blockLumaSsim8))
          return unchanged('unchanged', 'The original WebP was kept because the encoded image’s fine detail could not be verified.')
        if (first.blockLumaSsim8 < WEBP_DETAIL_POLICY.trigger) {
          let rescue, verified
          try {
            rescue = await encode(WEBP_DETAIL_POLICY.rescueQuality)
            if (rescue.blob.size <= file.size * 0.98) verified = await verifyWebpDetail(rescue)
          } catch (error) {
            assertActive()
            if (error instanceof ImagePipelineError && error.code === 'cancelled') throw error
          }
          assertActive()
          if (!verified || verified.alphaEqual !== true || !Number.isFinite(verified.blockLumaSsim8) ||
            verified.blockLumaSsim8 < WEBP_DETAIL_POLICY.rescueMinimum || verified.blockLumaSsim8 - first.blockLumaSsim8 < WEBP_DETAIL_POLICY.minimumImprovement)
            return unchanged('unchanged', 'The original WebP was kept because no smaller tested output passed the fine-detail improvement check.')
          candidate = rescue
          candidate.note = 'Recommended used one higher-quality WebP trial after checking a measurable improvement in fine detail. Dimensions and every alpha value were preserved.'
          automaticPolicy.note = 'Automatic compression used one verified WebP detail-recovery trial.'
        }
      }
    }
    assertActive()
    if (mode === 'target' && candidate.blob.size > targetBytes) {
      const smallest = !converted ? Math.min(file.size, candidate.blob.size) : candidate.blob.size
      throw new ImagePipelineError(`Target not met. No tested ${outputFormat === 'jpeg' ? 'JPG' : outputFormat.toUpperCase()} output fits the ${targetBytes.toLocaleString('en-US')}-byte limit while preserving the original dimensions${outputFormat === 'png' ? ', alpha and sample precision' : ''}. The smallest available candidate is ${smallest.toLocaleString('en-US')} bytes. ${candidate.note ? `${candidate.note} ` : ''}Choose another format or use a larger limit. Your original file is unchanged; no above-limit result was saved.`, 'target-unreachable')
    }
    if (!converted && (candidate.blob.size >= file.size || imageMode === 'recommended' && typeof options.quality !== 'number' && candidate.quality !== undefined && candidate.blob.size > file.size * 0.98)) {
      hooks.progress?.(100, 'Original retained')
      return unchanged('unchanged', `${candidate.note ? `${candidate.note} ` : ''}No meaningful size saving was found at this setting. The original file is unchanged.`)
    }
    stage('Verifying the encoded bytes, dimensions and transparency…')
    const actual = await inspectImageHeader(candidate.blob, cancelled)
    assertActive()
    if (actual.format !== outputFormat || candidate.blob.type !== IMAGE_MIME[outputFormat])
      throw new ImagePipelineError('The browser did not produce the requested image format. No mislabeled output was returned.', 'format-mismatch')
    if (actual.width !== geometry.width || actual.height !== geometry.height)
      throw new ImagePipelineError('The encoder changed the requested dimensions. No incorrectly sized output was returned.', 'dimension-mismatch')
    const verified = candidate.verified ?? await decoded.verify(candidate.blob, outputFormat)
    assertActive()
    if (verified.width !== geometry.width || verified.height !== geometry.height)
      throw new ImagePipelineError('The downloaded image did not decode at the expected dimensions.', 'dimension-mismatch')
    if (decoded.hasAlpha && outputFormat !== 'jpeg' && !verified.hasAlpha)
      throw new ImagePipelineError('The encoded image lost transparency. No flattened output was returned.', 'transparency')
    if (outputFormat === 'png' && candidate.compressionKind !== 'lossy' && !verified.pixelsEqual)
      throw new ImagePipelineError('The PNG encoder changed pixel values. No output was labeled as lossless.', 'pixel-mismatch')
    if (outputFormat !== 'jpeg' && verified.alphaEqual === false)
      throw new ImagePipelineError('The image encoder changed transparency. No output with altered alpha was returned.', 'transparency')
    if (mode === 'target' && candidate.blob.size > targetBytes) throw new ImagePipelineError('Target not met. The final encoded file exceeds the maximum-byte limit. No result was saved.', 'target-unreachable')
    hooks.progress?.(100, 'Verified')
    return {
      blob: candidate.blob,
      outcome: mode === 'target' ? 'target-met' : converted ? 'converted' : 'reduced',
      targetBytes,
      targetNote: mode === 'target' && outputFormat === 'png'
        ? candidate.compressionKind === 'lossy'
          ? `Color-reduced PNG met the ${targetBytes.toLocaleString('en-US')}-byte limit. Colors may change visibly to fit your limit; every alpha value and the original dimensions were preserved.`
          : `Lossless PNG optimization met the ${targetBytes.toLocaleString('en-US')}-byte limit without changing decoded pixels.`
        : candidate.note,
      inspection: {
        inputWidth: header.width, inputHeight: header.height,
        outputWidth: verified.width, outputHeight: verified.height,
        inputFormat: header.format, outputFormat,
        inputBytes: file.size, outputBytes: candidate.blob.size,
        elapsedMs: Math.max(0, Math.round(now() - started)),
        encoder: candidate.encoder,
        ...automaticInspection(),
        metadataNote: candidate.metadataNote ?? 'EXIF orientation normalized. Browser-managed colors rendered to sRGB; source EXIF, GPS and ICC metadata are not copied.',
        qualityUsed: candidate.quality,
        ...(verified.blockRgbSsim8 !== undefined ? { blockRgbSsim8: verified.blockRgbSsim8, compositePsnr: verified.compositePsnr } : {}),
        ...(verified.blockLumaSsim8 !== undefined ? { blockLumaSsim8: verified.blockLumaSsim8, compositePsnr: verified.compositePsnr } : {}),
        inputHasAlpha: decoded.hasAlpha, outputHasAlpha: verified.hasAlpha,
        ...(outputFormat === 'png' ? { compressionKind: candidate.compressionKind, colorLimit: candidate.compressionKind === 'lossy' ? candidate.colorLimit : undefined } : {}),
      },
    }
  } finally {
    decoded?.close()
  }
}
