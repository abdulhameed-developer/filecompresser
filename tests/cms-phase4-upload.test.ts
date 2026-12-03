import { describe, expect, it } from 'vitest'
import { File } from 'node:buffer'
import { validateEditorialUpload, MAX_EDITORIAL_IMAGE_BYTES } from '../lib/editorial-upload.mjs'
import { isRasterSignature as browserSignature } from '../lib/raster-signature.mjs'
import { isRasterSignature as publicationSignature, MAX_UPLOAD_BYTES } from '../scripts/check-uploads.mjs'

const png = () => { const bytes = new Uint8Array(32); bytes.set([137, 80, 78, 71, 13, 10, 26, 10]); bytes.set([73, 72, 68, 82], 12); return bytes }
describe('editor uploads share the existing production media boundary', () => {
  it('shares the exact publication signature function and ten MiB byte cap', () => {
    expect(browserSignature).toBe(publicationSignature)
    expect(MAX_EDITORIAL_IMAGE_BYTES).toBe(MAX_UPLOAD_BYTES)
    expect(MAX_UPLOAD_BYTES).toBe(10 * 1024 * 1024)
  })
  it('accepts a genuine expected-format header without changing the selected file', async () => {
    const file = new File([png()], 'Diagram.PNG', { type: 'image/png' })
    await expect(validateEditorialUpload(file)).resolves.toBe(file)
    await expect(validateEditorialUpload(new File([png()], 'Diagram.png'))).resolves.toHaveProperty('name', 'Diagram.png')
  })
  it.each(['page.html', 'diagram.svg', '../diagram.png', '.hidden.png', 'folder/diagram.png', 'folder\\diagram.png', 'bad\u0000name.png'])('rejects an unsafe or non-raster filename before upload: %s', async name => {
    await expect(validateEditorialUpload(new File([png()], name, { type: 'image/png' }))).rejects.toThrow()
  })
  it('rejects disguised scripts, mismatched MIME types, empty and oversized files', async () => {
    await expect(validateEditorialUpload(new File(['<script>alert(1)</script>'], 'diagram.png', { type: 'image/png' }))).rejects.toThrow(/expected raster/)
    await expect(validateEditorialUpload(new File([png()], 'diagram.png', { type: 'text/html' }))).rejects.toThrow(/does not match/)
    await expect(validateEditorialUpload(new File([], 'empty.png', { type: 'image/png' }))).rejects.toThrow(/non-empty/)
    await expect(validateEditorialUpload(new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'large.png', { type: 'image/png' }))).rejects.toThrow(/10 MiB/)
  })
  it('explains unreadable device files without exposing raw file errors', async () => {
    const file = new File([png()], 'diagram.png', { type: 'image/png' })
    Object.defineProperty(file, 'slice', { value: () => { throw new Error('Private device path') } })
    await expect(validateEditorialUpload(file)).rejects.toThrow('The image could not be read from your device. Select the original file again; nothing was uploaded.')
  })
})
