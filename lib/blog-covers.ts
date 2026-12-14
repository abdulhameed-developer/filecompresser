import 'server-only'

import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const WIDTHS = [480, 800] as const
const cache = new Map<string, string | undefined>()

/**
 * Smaller pre-encoded copies of an uploaded cover. Derivatives are named after
 * the SHA-256 of the exact upload bytes, so replacing an image in the CMS can
 * never show stale art: a changed upload simply falls back to its own file.
 */
export function coverSrcSet(src: string): string | undefined {
  if (cache.has(src)) return cache.get(src)
  let result: string | undefined
  try {
    if (src.startsWith('/uploads/') && !src.includes('..')) {
      const publicDir = path.join(process.cwd(), 'public')
      const bytes = readFileSync(path.join(publicDir, decodeURIComponent(src)))
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
      const variants = WIDTHS.map(width => ({ width, file: `/blog/covers/${hash}-${width}.webp` }))
      if (variants.every(variant => existsSync(path.join(publicDir, variant.file)))) {
        result = [...variants.map(v => `${v.file} ${v.width}w`), `${src} 1200w`].join(', ')
      }
    }
  } catch {
    result = undefined
  }
  cache.set(src, result)
  return result
}
