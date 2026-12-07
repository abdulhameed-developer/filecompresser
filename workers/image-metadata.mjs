const PIXEL_LIMIT = 32_000_000
const MAX_HEADER_STEPS = 4096

export class ImagePipelineError extends Error {
  constructor(message, code = 'image-processing') {
    super(message)
    this.name = 'ImagePipelineError'
    this.code = code
  }
}

function bytesEqual(bytes, signature) {
  return signature.every((value, index) => bytes[index] === value)
}

function u32(bytes, offset, little = false) {
  if (offset < 0 || offset + 4 > bytes.length) return 0
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, little)
}

function u16(bytes, offset, little = false) {
  if (offset < 0 || offset + 2 > bytes.length) return 0
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint16(offset, little)
}

function ascii(bytes, start, length) {
  return String.fromCharCode(...bytes.subarray(start, start + length))
}

function exifOrientation(bytes) {
  const start = ascii(bytes, 0, 6) === 'Exif\0\0' ? 6 : 0
  if (bytes.length < start + 8) return 1
  const marker = ascii(bytes, start, 2)
  if (marker !== 'II' && marker !== 'MM') return 1
  const little = marker === 'II'
  if (u16(bytes, start + 2, little) !== 42) return 1
  const directory = start + u32(bytes, start + 4, little)
  const count = Math.min(512, u16(bytes, directory, little))
  for (let i = 0; i < count; i++) {
    const entry = directory + 2 + i * 12
    if (entry + 12 > bytes.length) break
    if (u16(bytes, entry, little) === 0x0112 && u16(bytes, entry + 2, little) === 3 && u32(bytes, entry + 4, little) === 1) {
      const value = u16(bytes, entry + 8, little)
      return value >= 1 && value <= 8 ? value : 1
    }
  }
  return 1
}

// JPEG quality is not stored as a universal percentage. Recognize only exact
// IJG Annex-K or MozJPEG table-3 luminance scaling; other tables stay unknown.
// The standard table is defined by ITU-T T.81 Annex K; IJG's public scaling
// rounds (base * scale + 50) / 100 and clamps baseline entries to 1..255.
const JPEG_ANNEX_K_LUMA = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
]
// MozJPEG's published quant_table=3 base table (the shipped encoder default).
// Exact recognition also avoids another lossy generation on our own outputs.
const JPEG_MOZJPEG_3_LUMA = [
  16, 16, 16, 18, 25, 37, 56, 85, 16, 17, 20, 27, 34, 40, 53, 75,
  16, 20, 24, 31, 43, 62, 91, 135, 18, 27, 31, 40, 53, 74, 106, 156,
  25, 34, 43, 53, 69, 94, 131, 189, 37, 40, 62, 74, 94, 124, 169, 238,
  56, 53, 91, 106, 131, 169, 226, 311, 85, 75, 135, 156, 189, 238, 311, 418,
]
const JPEG_ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
]

export function estimateJpegQuality(table, base = JPEG_ANNEX_K_LUMA) {
  if (!table || table.length !== 64 || table.some(value => !Number.isInteger(value) || value < 1 || value > 255)) return undefined
  for (let quality = 1; quality <= 100; quality++) {
    const scale = quality < 50 ? Math.floor(5000 / quality) : 200 - quality * 2
    if (table.every((value, index) => value === Math.min(255, Math.max(1, Math.floor((base[JPEG_ZIGZAG[index]] * scale + 50) / 100))))) return quality
  }
  return undefined
}

function checkDimensions(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0)
    throw new ImagePipelineError('The image has invalid dimensions.', 'invalid-image')
  if (width * height > PIXEL_LIMIT)
    throw new ImagePipelineError('This image exceeds the 32 megapixel processing limit. Resize it separately before adding it.', 'image-limit')
}

/** Read bounded container headers before allocating a decoded bitmap. */
export async function inspectImageHeader(file, cancelled = () => false) {
  const initial = new Uint8Array(await file.slice(0, Math.min(file.size, 1024 * 1024)).arrayBuffer())
  const read = async (offset, length) => {
    if (cancelled()) throw new ImagePipelineError('Processing was cancelled.', 'cancelled')
    if (offset < 0 || length < 0 || offset + length > file.size)
      throw new ImagePipelineError('The image container is truncated or invalid.', 'invalid-image')
    if (offset + length <= initial.length) return initial.subarray(offset, offset + length)
    return new Uint8Array(await file.slice(offset, offset + length).arrayBuffer())
  }
  let format, width = 0, height = 0, orientation = 1, hasProfile = false, bitDepth, pngAlphaPossible = false, jpegQualityEstimate, jpegQualityEstimateKind, jpegLumaTable
  let pngSrgb = false, pngProfileCompatible = true, pngHdrMetadata = false
  const pngColorChunks = new Set()
  if (bytesEqual(initial, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    format = 'png'
    let offset = 8
    for (let steps = 0; steps < MAX_HEADER_STEPS; steps++) {
      const chunk = await read(offset, 8)
      const length = u32(chunk, 0), type = ascii(chunk, 4, 4)
      if (offset + length + 12 > file.size) throw new ImagePipelineError('This PNG file is truncated.', 'invalid-image')
      if (steps === 0 && (type !== 'IHDR' || length !== 13)) throw new ImagePipelineError('This PNG has no valid image header.', 'invalid-image')
      if (type === 'IHDR') {
        const dimensions = await read(offset + 8, 13)
        width = u32(dimensions, 0); height = u32(dimensions, 4)
        bitDepth = dimensions[8]
        pngAlphaPossible = dimensions[9] === 4 || dimensions[9] === 6
      }
      if (type === 'acTL' || type === 'fcTL') throw new ImagePipelineError('Animated PNG images cannot be compressed by this still-image tool without losing animation. Use an animation-aware tool or upload a still image.', 'animated-image')
      if (['iCCP', 'cICP', 'gAMA', 'cHRM', 'sRGB', 'mDCV', 'cLLI'].includes(type)) {
        hasProfile = true
        if (pngColorChunks.has(type)) pngProfileCompatible = false
        pngColorChunks.add(type)
        if (['iCCP', 'cICP', 'mDCV', 'cLLI'].includes(type)) pngProfileCompatible = false
        // cICP can describe SDR or HDR/wide-gamut transfer functions. Until
        // those color spaces are preserved end-to-end, keep its original bytes.
        if (['cICP', 'mDCV', 'cLLI'].includes(type)) pngHdrMetadata = true
        if (type === 'sRGB') {
          const intent = length === 1 ? (await read(offset + 8, 1))[0] : 255
          pngSrgb = intent <= 3
          if (!pngSrgb) pngProfileCompatible = false
        }
        if (type === 'gAMA' && (length !== 4 || u32(await read(offset + 8, 4), 0) !== 45455)) pngProfileCompatible = false
        if (type === 'cHRM') {
          const standard = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000]
          if (length !== 32) pngProfileCompatible = false
          else {
            const values = await read(offset + 8, 32)
            if (standard.some((value, index) => u32(values, index * 4) !== value)) pngProfileCompatible = false
          }
        }
      }
      if (type === 'tRNS') pngAlphaPossible = true
      if (type === 'eXIf') orientation = exifOrientation(await read(offset + 8, Math.min(length, 65536)))
      if (type === 'IEND') break
      offset += length + 12
      if (steps === MAX_HEADER_STEPS - 1) throw new ImagePipelineError('This PNG has too many metadata chunks to process safely.', 'image-limit')
    }
  } else if (bytesEqual(initial, [0xff, 0xd8, 0xff])) {
    format = 'jpeg'
    let offset = 2
    for (let steps = 0; steps < MAX_HEADER_STEPS && offset < file.size; steps++) {
      const prefix = await read(offset, 2)
      if (prefix[0] !== 0xff) throw new ImagePipelineError('This JPEG has an invalid segment header.', 'invalid-image')
      const marker = prefix[1]
      if (marker === 0xff) { offset++; continue }
      if (marker === 0xda || marker === 0xd9) break
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue }
      const size = u16(await read(offset + 2, 2), 0)
      if (size < 2 || offset + 2 + size > file.size) throw new ImagePipelineError('This JPEG file is truncated.', 'invalid-image')
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        const dimensions = await read(offset + 4, 5)
        height = u16(dimensions, 1); width = u16(dimensions, 3)
        if (size >= 11) jpegLumaTable = (await read(offset + 4, 9))[8]
      }
      if (marker === 0xdb) {
        const tables = await read(offset + 4, size - 2)
        for (let cursor = 0; cursor < tables.length;) {
          const specifier = tables[cursor++], precision = specifier >> 4, id = specifier & 15
          if (precision > 1 || cursor + 64 * (precision + 1) > tables.length) break
          if (id === 0 && precision === 0) {
            const table = Array.from(tables.subarray(cursor, cursor + 64))
            const standardQuality = estimateJpegQuality(table)
            jpegQualityEstimate = standardQuality ?? estimateJpegQuality(table, JPEG_MOZJPEG_3_LUMA)
            jpegQualityEstimateKind = standardQuality !== undefined ? 'exact-annex-k-luma' : 'exact-mozjpeg-3-luma'
          }
          cursor += 64 * (precision + 1)
        }
      }
      if (marker === 0xe1) {
        const metadata = await read(offset + 4, size - 2)
        if (ascii(metadata, 0, 6) === 'Exif\0\0') orientation = exifOrientation(metadata)
      }
      if (marker === 0xe2 && size >= 14 && ascii(await read(offset + 4, 12), 0, 12) === 'ICC_PROFILE\0') hasProfile = true
      offset += size + 2
      if (steps === MAX_HEADER_STEPS - 1) throw new ImagePipelineError('This JPEG has too many metadata segments to process safely.', 'image-limit')
    }
  } else if (ascii(initial, 0, 4) === 'RIFF' && ascii(initial, 8, 4) === 'WEBP') {
    format = 'webp'
    const end = u32(initial, 4, true) + 8
    if (end > file.size || end < 20) throw new ImagePipelineError('This WebP file is truncated.', 'invalid-image')
    let offset = 12
    for (let steps = 0; steps < MAX_HEADER_STEPS && offset + 8 <= end; steps++) {
      const chunk = await read(offset, 8)
      const type = ascii(chunk, 0, 4), length = u32(chunk, 4, true)
      if (offset + 8 + length > end) throw new ImagePipelineError('This WebP has an invalid chunk length.', 'invalid-image')
      if (type === 'ANIM' || type === 'ANMF') throw new ImagePipelineError('Animated WebP images cannot be compressed by this still-image tool without losing animation. Use an animation-aware tool or upload a still image.', 'animated-image')
      if (type === 'VP8X' && length >= 10) {
        const data = await read(offset + 8, 10)
        if (data[0] & 2) throw new ImagePipelineError('Animated WebP images cannot be compressed by this still-image tool without losing animation.', 'animated-image')
        hasProfile = Boolean(data[0] & 32)
        width = 1 + data[4] + data[5] * 256 + data[6] * 65536
        height = 1 + data[7] + data[8] * 256 + data[9] * 65536
      } else if (type === 'VP8 ' && length >= 10 && !width) {
        const data = await read(offset + 8, 10)
        width = u16(data, 6, true) & 16383; height = u16(data, 8, true) & 16383
      } else if (type === 'VP8L' && length >= 5 && !width) {
        const data = await read(offset + 8, 5)
        width = 1 + ((data[1] + data[2] * 256) & 16383)
        height = 1 + (((data[2] >> 6) | (data[3] << 2) | (data[4] << 10)) & 16383)
      }
      if (type === 'EXIF') orientation = exifOrientation(await read(offset + 8, Math.min(length, 65536)))
      if (type === 'ICCP') hasProfile = true
      offset += 8 + length + (length % 2)
      if (steps === MAX_HEADER_STEPS - 1) throw new ImagePipelineError('This WebP has too many chunks to process safely.', 'image-limit')
    }
  } else throw new ImagePipelineError('This tool supports still JPEG, PNG and WebP images. The file content is not a supported image.', 'unsupported-image')
  checkDimensions(width, height)
  const rotated = orientation >= 5 && orientation <= 8
  return { format, encodedWidth: width, encodedHeight: height, width: rotated ? height : width, height: rotated ? width : height, orientation, hasProfile, ...(format === 'jpeg' && jpegLumaTable === 0 && jpegQualityEstimate !== undefined ? { jpegQualityEstimate, jpegQualityEstimateKind } : {}), ...(format === 'png' ? { bitDepth, jpegPrecisionSafe: bitDepth !== 16 || !pngAlphaPossible, hasHdrMetadata: pngHdrMetadata, ...(hasProfile ? { colorProfile: pngSrgb && pngProfileCompatible ? 'srgb' : 'other' } : {}) } : {}) }
}

/** Remove ancillary JPEG segments without touching the encoded image scans. */
export function cleanJpegMetadata(bytes, orientation = 1) {
  if (!bytesEqual(bytes, [0xff, 0xd8, 0xff])) return null
  const parts = [bytes.subarray(0, 2)]
  if (orientation !== 1) parts.push(new Uint8Array([
    0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0,
    73, 73, 42, 0, 8, 0, 0, 0, 1, 0,
    18, 1, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0,
  ]))
  let offset = 2, removed = false
  for (let steps = 0; offset + 2 <= bytes.length && steps < MAX_HEADER_STEPS; steps++) {
    if (bytes[offset] !== 0xff) return null
    const marker = bytes[offset + 1]
    if (marker === 0xff) { parts.push(bytes.subarray(offset, offset + 1)); offset++; continue }
    if (marker === 0xda || marker === 0xd9) {
      parts.push(bytes.subarray(offset))
      if (!removed) return null
      const length = parts.reduce((sum, part) => sum + part.length, 0)
      const result = new Uint8Array(length)
      let cursor = 0
      for (const part of parts) { result.set(part, cursor); cursor += part.length }
      return result
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(bytes.subarray(offset, offset + 2)); offset += 2; continue
    }
    const length = u16(bytes, offset + 2)
    const end = offset + 2 + length
    if (length < 2 || end > bytes.length) return null
    const isAncillary = marker === 0xfe || (marker >= 0xe1 && marker <= 0xed)
    const isIcc = marker === 0xe2 && ascii(bytes, offset + 4, 12) === 'ICC_PROFILE\0'
    if (isAncillary && !isIcc) removed = true
    else parts.push(bytes.subarray(offset, end))
    offset = end
  }
  return null
}
