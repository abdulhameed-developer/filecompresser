import { MAX_EDITORIAL_IMAGE_BYTES, isRasterSignature } from './raster-signature.mjs'
export { MAX_EDITORIAL_IMAGE_BYTES }
const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' }
export const EDITORIAL_IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.avif'

/** Refuse the existing production media failures before uploading anything. */
export async function validateEditorialUpload(file) {
  if (!file || typeof file.name !== 'string' || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_EDITORIAL_IMAGE_BYTES) throw new Error('Choose a non-empty image up to 10 MiB. Larger uploads cannot be published on this site.')
  if (file.name.startsWith('.') || /[/\\\u0000-\u001f\u007f]/.test(file.name)) throw new Error('Use an image filename without folders, leading dots or control characters.')
  const extension = file.name.split('.').at(-1)?.toLowerCase()
  if (!mime[extension]) throw new Error('Choose a JPG, PNG, WebP, GIF or AVIF image. SVG, HTML and other files cannot be published here.')
  const type = file.type?.toLowerCase().replace('image/jpg', 'image/jpeg')
  if (type && type !== mime[extension]) throw new Error('The image type does not match its filename. Choose the original image with its correct extension.')
  let bytes
  try { bytes = new Uint8Array(await file.slice(0, 4096).arrayBuffer()) }
  catch { throw new Error('The image could not be read from your device. Select the original file again; nothing was uploaded.') }
  if (!isRasterSignature(bytes, `.${extension}`)) throw new Error('The file does not contain the expected raster image format. Choose a valid original image; renaming another file is not enough.')
  return file
}
