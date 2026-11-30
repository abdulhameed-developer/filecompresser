import { createHash } from 'node:crypto'
import ts from 'typescript'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const imageExtension = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i

/** Literal image references in the shared header/footer and root icon metadata.
 * The caller supplies the source text from the same revision as the content. */
export function literalPublicImagePaths(text) {
  const source = ts.createSourceFile('shared.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const images = new Set()
  const visit = node => {
    if (ts.isStringLiteral(node) && node.text.startsWith('/') && imageExtension.test(node.text)) images.add(node.text)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return [...images].sort()
}

/** Only local assets selected by actual page composition enter fingerprints.
 * No remote fetch or broad public-directory inventory is performed. */
export function selectedPageImageAssets({ pages, origin, sharedImages, stockArt, readAsset, generatedImages = {} }) {
  const cache = new Map()
  const ownedPath = value => {
    if (typeof value !== 'string' || !value) return undefined
    const url = new URL(value, origin)
    if (url.origin !== origin) return undefined
    let decoded
    try { decoded = decodeURIComponent(url.pathname) } catch { throw new Error('Invalid selected image path encoding.') }
    if (url.search || url.hash || !imageExtension.test(decoded) && !Object.hasOwn(generatedImages, decoded) || /[\\\u0000-\u001f\u007f]/.test(decoded) || decoded.split('/').slice(1).some(part => !part || part.startsWith('.'))) throw new Error('Invalid selected public image path.')
    return decoded
  }
  const asset = value => {
    const pathname = ownedPath(value)
    if (!pathname) return undefined
    if (!cache.has(pathname)) {
      if (Object.hasOwn(generatedImages, pathname)) {
        cache.set(pathname, { path: pathname, ...generatedImages[pathname] })
        return cache.get(pathname)
      }
      const bytes = readAsset(`public${pathname}`)
      if (!bytes.length) throw new Error(`Selected public image is empty: ${pathname}`)
      cache.set(pathname, { path: pathname, sha256: sha256(bytes), bytes: bytes.length })
    }
    return cache.get(pathname)
  }
  const responsive = (figure, fallback) => [`/blog/${figure}-640.webp`, `/blog/${figure}-768.webp`, `/blog/${figure}.webp`, fallback]
  const stockAlias = src => {
    for (const [figure, hashes] of Object.entries(stockArt)) {
      if (src !== `/uploads/${figure}.webp` && src !== `/blog/${figure}.webp`) continue
      try {
        // Match stockBlogFigure: exact full/authored bytes and nonempty small
        // derivatives select the responsive picture; replacement art does not.
        return asset(`/blog/${figure}.webp`)?.sha256 === hashes[1200] && asset(src)?.sha256 === hashes[1200] && asset(`/blog/${figure}-640.webp`) && asset(`/blog/${figure}-768.webp`) ? figure : undefined
      } catch { return undefined }
    }
    return undefined
  }
  return pages.map(page => {
    const images = [...sharedImages, page.social?.['og:image'] ?? page.settings?.socialImage]
    for (const card of page.cards ?? []) {
      if (card.featuredImage?.src) images.push(card.featuredImage.src)
      else images.push(...responsive(card.figure, `/blog/${card.figure}.jpg`))
    }
    if (page.post) {
      const custom = page.post.featuredImage?.src
      const figure = custom ? stockAlias(custom) : page.post.figure
      if (figure) images.push(...responsive(figure, custom ?? `/blog/${figure}.jpg`))
      else if (custom) images.push(custom)
      for (const block of page.post.body ?? []) if ((block.type ?? block._template) === 'image') images.push(block.src)
    }
    const selected = new Map()
    for (const value of images) {
      const item = asset(value)
      if (item) selected.set(item.path, item)
    }
    return { ...page, renderedImageAssets: [...selected.values()].sort((a, b) => a.path.localeCompare(b.path)) }
  })
}
