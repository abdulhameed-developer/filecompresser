/** Canonical tool choices shared by the editor and the build-time reader. */
export const EDITORIAL_TOOL_OPTIONS = [
  ['compress', 'Compress Any File'], ['image-compressor', 'Image Compressor'],
  ['jpg-compressor', 'JPG Compressor'], ['jpeg-compressor', 'JPEG Compressor'],
  ['png-compressor', 'PNG Compressor'], ['webp-compressor', 'WebP Compressor'],
  ['gif-compressor', 'GIF Compressor'], ['video-compressor', 'Video Compressor'],
  ['webm-to-mp4', 'WebM to MP4 Converter'],
  ['mp3-compressor', 'MP3 Compressor'], ['wav-compressor', 'WAV to MP3'],
  ['pdf-compressor', 'PDF Compressor'], ['zip-compressor', 'ZIP Creator'],
  ['archive-compressor', 'ZIP Extractor'],
].map(([value, label]) => ({ value, label }))

const tools = new Set(EDITORIAL_TOOL_OPTIONS.map(option => option.value))

/** Keep the existing five illustration defaults for legacy/cleared records. */
export const BLOG_TOOL_FALLBACKS = Object.freeze({
  pipeline: Object.freeze(['compress', 'image-compressor']),
  sizebars: Object.freeze(['image-compressor', 'pdf-compressor']),
  qualitycurve: Object.freeze(['jpg-compressor', 'webp-compressor']),
  dataflow: Object.freeze(['compress', 'archive-compressor']),
  formattree: Object.freeze(['image-compressor', 'video-compressor', 'wav-compressor']),
})

export function editorialRelatedToolSlugs(value) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new Error('relatedTools: choose tools from the available list, or clear the selection.')
  const seen = new Set()
  return value.map((slug, index) => {
    if (typeof slug !== 'string' || !tools.has(slug)) throw new Error(`relatedTools[${index}]: choose an existing canonical tool from the list.`)
    if (seen.has(slug)) throw new Error(`relatedTools[${index}]: each tool can be selected only once.`)
    seen.add(slug)
    return slug
  })
}

export function resolvePostRelatedToolSlugs(post) {
  const selected = editorialRelatedToolSlugs(post.relatedTools)
  if (selected.length) return selected
  const fallback = BLOG_TOOL_FALLBACKS[post.figure]
  if (!fallback) throw new Error('Choose a supported article illustration before using the default tool suggestions.')
  return [...fallback]
}
