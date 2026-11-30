/** Shared raster signature policy; no Node or browser-only imports. */
export const MAX_EDITORIAL_IMAGE_BYTES = 10 * 1024 * 1024
const startsWith = (bytes, signature) => bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte)

/** Basic format signatures, coupled with raster-only names and safe MIME types. */
export function isRasterSignature(bytes, extension) {
  const text = (start, end) => String.fromCharCode(...bytes.subarray(start, end))
  switch (extension.toLowerCase()) {
    case '.jpg': case '.jpeg': return startsWith(bytes, [255, 216, 255]) && bytes.length >= 4
    case '.png': return startsWith(bytes, [137, 80, 78, 71, 13, 10, 26, 10]) && bytes.length >= 24 && text(12, 16) === 'IHDR'
    case '.gif': return bytes.length >= 10 && ['GIF87a', 'GIF89a'].includes(text(0, 6))
    case '.webp': return bytes.length >= 12 && text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP'
    case '.avif': {
      if (bytes.length < 16 || text(4, 8) !== 'ftyp') return false
      const size = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0)
      if (size < 16 || size > bytes.length || size % 4 !== 0) return false
      if (['avif', 'avis'].includes(text(8, 12))) return true
      for (let index = 16; index + 4 <= size; index += 4) if (['avif', 'avis'].includes(text(index, index + 4))) return true
      return false
    }
    default: return false
  }
}
