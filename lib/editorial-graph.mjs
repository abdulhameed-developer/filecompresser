import { safeEditorialImagePath, safeSocialImagePath } from './editorial-constraints.mjs'
import { validateRedirectRules } from './redirect-rules.mjs'
import { parseEditorialHtml, safeEditorialHref, safeReferenceHref, splitEditorialLinks } from './editorial-markup.mjs'
import { editorialRelatedToolSlugs } from './blog-related-tools.mjs'

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export function expectedEditorialRecords(schema) {
  const include = schema.match?.include
  if (!include || include === '*') return undefined
  return new Set(include.startsWith('{') && include.endsWith('}') ? include.slice(1, -1).split(',') : [include])
}
export const EDITORIAL_PUBLIC_RESOURCES = Object.freeze(['/THIRD-PARTY-NOTICES.txt'])
export const EDITORIAL_ALIASES = Object.freeze({ '/wav-to-mp3': '/wav-compressor' })
export function editorialRecordRoute(record) {
  const name = record.path.split('/').at(-1)?.replace(/\.json$/, '')
  if (record.collection === 'homepage') return '/'
  if (record.collection === 'post') return slug.test(name || '') && record.values.published === true && record.values.archived !== true ? `/blog/${name}` : undefined
  return ['toolPage', 'managedPage'].includes(record.collection) && slug.test(name || '') ? `/${name}` : undefined
}

/** Collect only strings the renderer actually turns into links or images. */
export function editorialReferences(record) {
  const result = []
  const link = (href, field, reference = false) => { if (typeof href === 'string' && href) result.push({ kind: 'link', href, field, reference }) }
  const image = (src, field) => { if (typeof src === 'string' && src) result.push({ kind: 'image', href: src, field }) }
  const inline = (value, field) => {
    if (typeof value !== 'string') return
    for (const part of splitEditorialLinks(value)) if (typeof part !== 'string') link(part.href, field)
  }
  const body = (value, field) => {
    if (typeof value !== 'string') return
    if (!/<\/?[a-z!]/i.test(value)) { inline(value, field); return }
    const visit = nodes => {
      for (const node of nodes) {
        if (typeof node === 'string') inline(node, field)
        else if (node.tag === 'a') link(node.href, field)
        else if (node.tag !== 'code') visit(node.children)
      }
    }
    visit(parseEditorialHtml(value))
  }
  const links = (rows, at) => (rows || []).forEach((row, index) => link(row?.href, `${at}[${index}].href`))
  const values = record.values
  if (record.collection === 'post') {
    if (values.published !== true || values.archived === true) return result
    image(values.featuredImage?.src, 'featuredImage.src')
    link(values.author?.url, 'author.url')
    editorialRelatedToolSlugs(values.relatedTools).forEach((tool, index) => link(`/${tool}`, `relatedTools[${index}]`))
    ;(values.references || []).forEach((row, index) => link(row?.url, `references[${index}].url`, true))
    ;(values.body || []).forEach((block, index) => {
      const at = `body[${index}]`, type = block?._template ?? block?.type
      if (type === 'p' || type === 'callout') inline(block.text, `${at}.text`)
      else if (type === 'html') body(block.html, `${at}.html`)
      else if (type === 'ul' || type === 'ol') (block.items || []).forEach((value, item) => inline(value, `${at}.items[${item}]`))
      else if (type === 'table') (block.rows || []).forEach((row, r) => (row.cells || []).forEach((value, c) => inline(value, `${at}.rows[${r}].cells[${c}]`)))
      else if (type === 'link') link(block.href, `${at}.href`)
      else if (type === 'image') image(block.src, `${at}.src`)
    })
  } else if (record.collection === 'homepage' || record.collection === 'toolPage') {
    inline(values.introduction, 'introduction')
    ;(values.sections || []).forEach((row, index) => body(row?.body, `sections[${index}].body`))
    if (values.faqMode === 'custom') (values.faq || []).forEach((row, index) => inline(row?.a, `faq[${index}].a`))
    links(values.links, 'links')
  } else if (record.collection === 'managedPage') {
    ;(values.sections || []).forEach((row, index) => {
      ;(row.body || []).forEach((value, i) => inline(value, `sections[${index}].body[${i}]`))
      ;(row.items || []).forEach((value, i) => inline(value, `sections[${index}].items[${i}]`))
      links(row.links, `sections[${index}].links`)
    })
    for (const [field, row] of [['introCta', values.introCta], ['support.link', values.support?.link], ['footer.link', values.footer?.link]]) link(row?.href, `${field}.href`)
  } else if (record.collection === 'siteSettings') image(values.socialImage, 'socialImage')
  return result
}

/** No I/O: callers provide the current branch/source snapshot. Draft references
 * may remain unfinished; they never become a public route. Asset existence is
 * checked only when the caller actually supplies a filesystem/media inventory.
 */
export function inspectEditorialGraph(records, { origin = 'https://filecompresser.com', assets, extraRoutes = ['/sitemap'], normalizeImage = safeEditorialImagePath } = {}) {
  const routes = new Set(extraRoutes)
  const errors = []
  const add = (record, field, message, kind) => errors.push({ record: record.path, field, message, kind })
  for (const record of records) {
    const route = editorialRecordRoute(record)
    if (route) {
      if (routes.has(route)) add(record, 'path', `The canonical route ${route} is already used by another record.`, 'canonical')
      routes.add(route)
    }
    if (record.collection === 'post' && !/^content\/posts\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(record.path)) add(record, 'filename', 'Use lowercase words separated by single hyphens for the article address, without folders.', 'filename')
  }
  for (const record of records.filter(item => item.collection === 'redirects')) {
    try { validateRedirectRules(record.values, routes) } catch (error) { add(record, 'rules', error.message, 'redirect') }
  }
  let references = 0
  for (const record of records) {
    let entries
    try { entries = editorialReferences(record) } catch (error) { add(record, 'content', error.message, 'markup'); continue }
    for (const entry of entries) {
      references++
      try {
        if (entry.kind === 'image') {
          const src = record.collection === 'siteSettings' ? safeSocialImagePath(entry.href) : normalizeImage(entry.href)
          if (assets && !assets.has(src)) add(record, entry.field, `The image ${src} is missing. Choose an existing uploaded image before publishing.`, 'asset')
          continue
        }
        ;(entry.reference ? safeReferenceHref : safeEditorialHref)(entry.href)
        const route = editorialRecordRoute(record) || '/'
        const url = new URL(entry.href, `${origin}${route}`)
        if (url.origin !== new URL(origin).origin) continue
        const pathname = url.pathname
        if (EDITORIAL_ALIASES[pathname]) { add(record, entry.field, `Use the canonical address ${EDITORIAL_ALIASES[pathname]} instead of the alias ${pathname}.`, 'alias'); continue }
        if (EDITORIAL_PUBLIC_RESOURCES.includes(pathname) || assets?.has(pathname)) continue
        if (pathname.startsWith('/uploads/') || pathname.startsWith('/blog/') && /\.(?:png|jpe?g|webp|gif|avif)$/i.test(pathname)) {
          if (assets && !assets.has(pathname)) add(record, entry.field, `The linked image ${pathname} is missing. Choose an existing image or page.`, 'asset')
        } else if (!routes.has(pathname)) add(record, entry.field, `${pathname} is not an existing published canonical page. Correct this link before publication or before archiving its destination.`, 'route')
      } catch (error) { add(record, entry.field, error.message, entry.kind) }
    }
  }
  return { passed: errors.length === 0, errors, canonicalRoutes: [...routes].sort(), referencesChecked: references, assetsChecked: Boolean(assets), snapshotRecords: records.length }
}
