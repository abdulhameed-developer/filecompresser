import { lstat, open, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { MAX_EDITORIAL_IMAGE_BYTES, isRasterSignature } from '../lib/raster-signature.mjs'
export { isRasterSignature } from '../lib/raster-signature.mjs'
export const MAX_UPLOAD_BYTES = MAX_EDITORIAL_IMAGE_BYTES
const extensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'])
/** Only repo-managed raster images are allowed into the public media folder. */
export async function checkUploads(root = process.cwd()) {
  const directory = path.join(root, 'public/uploads')
  const uploads = []
  async function inspect(current) {
    let details
    try { details = await lstat(current) }
    catch (error) { if (error.code === 'ENOENT' && current === directory) return; throw error }
    const label = path.relative(root, current)
    if (details.isSymbolicLink()) throw new Error(`Unsafe upload: symbolic links are not allowed (${label}).`)
    if (details.isDirectory()) {
      for (const entry of await readdir(current)) {
        if (entry.startsWith('.') || /[\\\u0000-\u001f\u007f]/.test(entry)) throw new Error(`Unsafe upload name in ${label}.`)
        await inspect(path.join(current, entry))
      }
      return
    }
    if (!details.isFile()) throw new Error(`Unsafe upload: only image files and folders are allowed (${label}).`)
    const extension = path.extname(current).toLowerCase()
    if (!extensions.has(extension)) throw new Error(`Unsupported upload: ${label}. Use JPG, PNG, WEBP, GIF or AVIF.`)
    if (details.size < 1 || details.size > MAX_UPLOAD_BYTES) throw new Error(`Upload ${label} must be nonempty and at most 10 MiB.`)
    const handle = await open(current, 'r')
    let header
    try {
      const buffer = Buffer.alloc(Math.min(details.size, 4096))
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
      header = buffer.subarray(0, bytesRead)
    } finally { await handle.close() }
    if (!isRasterSignature(header, extension)) throw new Error(`Upload ${label} does not match its raster image format.`)
    uploads.push({ path: path.relative(directory, current), size: details.size })
  }
  await inspect(directory)
  return uploads
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Validated ${(await checkUploads()).length} raster uploads (10 MiB maximum per image).`)
}
