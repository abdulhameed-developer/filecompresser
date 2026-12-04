import { safeEditorialImagePath } from '../lib/editorial-constraints.mjs'

const previewEntries = new WeakMap()
const previewFailure = () => new Error('The image preview could not be loaded. Your image reference is unchanged. Open the image library to check the saved image.')
function previewContext(cms) {
  const client = cms?.api?.tina
  if (!client || client.isLocalMode === true) return null
  const project = client.clientId || process.env.NEXT_PUBLIC_TINA_CLIENT_ID
  if (typeof project !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(project)) throw previewFailure()
  let branch
  try { branch = decodeURIComponent(client.getBranch()) } catch { throw previewFailure() }
  return { client, project, branch, store: cms.media?.store }
}
function previewCache(context) {
  // TinaCloudProvider replaces its media-store instance on render. The
  // authenticated client/project/branch scope remains stable across a Save.
  const client = context.client
  if (!client || typeof client !== 'object') throw previewFailure()
  let cache = previewEntries.get(client)
  if (!cache) { cache = new Map(); previewEntries.set(client, cache) }
  return cache
}
function rememberPreview(context, key, src) {
  const cache = previewCache(context)
  cache.set(key, { src })
  if (cache.size > 256) cache.delete(cache.keys().next().value)
}
const stagedBranch = (src, project) => {
  const relative = src.slice(`https://assets.tina.io/${project}/`.length)
  return relative.startsWith('__staging/') ? decodeURIComponent(/^__staging\/(.+?)\/__file\//.exec(relative)?.[1] || '') : null
}

/** Display only: remember SDK-provided CDN URLs, never synthesize staging
 * routes or replace the canonical image value persisted by the form. */
export function editorialImagePreview(cms, value) {
  if (!value) return { src: '', key: '', lookup: false }
  const context = previewContext(cms)
  const canonical = tinaEditorialImagePath(value, context?.project)
  if (!context) return { src: canonical, key: canonical, lookup: false }
  const key = `${context.project}\0${context.branch}\0${canonical}`
  const remote = value.startsWith('https://')
  if (remote && (stagedBranch(value, context.project) === null || stagedBranch(value, context.project) === context.branch)) {
    if (context.branch === 'content-review') rememberPreview(context, key, value)
    return { src: value, key, lookup: false }
  }
  if (context.branch !== 'content-review') return { src: canonical, key, lookup: false }
  return { src: previewCache(context).get(key)?.src || '', key, lookup: true }
}

/** The public media listing is Tina's source of truth for CDN host and branch
 * projection. Resolve only this exact raster path, read-only and bounded. */
export async function resolveEditorialImagePreview(cms, value, { timeoutMs = 15000, maxPages = 100 } = {}) {
  const view = editorialImagePreview(cms, value)
  if (view.src || !view.lookup) return view.src
  const context = previewContext(cms), cache = previewCache(context)
  const existing = cache.get(view.key)
  if (existing?.pending) return existing.pending
  const pending = (async () => {
    const canonical = tinaEditorialImagePath(value, context.project)
    const relative = canonical.slice('/uploads/'.length), slash = relative.lastIndexOf('/')
    const directory = slash < 0 ? '' : relative.slice(0, slash), filename = decodeURIComponent(relative.slice(slash + 1))
    const deadline = Date.now() + timeoutMs, offsets = new Set()
    let offset
    for (let page = 0; page < maxPages; page++) {
      const current = previewContext(cms)
      if (current?.client !== context.client || current.project !== context.project || current.branch !== context.branch || typeof context.store?.list !== 'function') throw previewFailure()
      let timer
      const listed = await Promise.race([context.store.list({ directory, search: filename, limit: 100, thumbnailSizes: [], ...(offset === undefined ? {} : { offset }) }), new Promise((_, reject) => { timer = setTimeout(() => reject(previewFailure()), Math.max(1, deadline - Date.now())) })]).finally(() => clearTimeout(timer))
      const after = previewContext(cms)
      if (after?.client !== context.client || after.project !== context.project || after.branch !== context.branch || !Array.isArray(listed?.items)) throw previewFailure()
      for (const item of listed.items) if (item?.type === 'file' && item.filename === filename && typeof item.src === 'string' && item.src.startsWith('https://')) {
        try {
          if (tinaEditorialImagePath(item.src, context.project) !== canonical || stagedBranch(item.src, context.project) !== null && stagedBranch(item.src, context.project) !== context.branch) continue
          rememberPreview(context, view.key, item.src); return item.src
        } catch { /* Unrelated/unsafe library entries never become image URLs. */ }
      }
      const next = listed.nextOffset
      if (next === undefined || next === null || next === '' || next === 0) break
      if (!['string', 'number'].includes(typeof next) || offsets.has(String(next)) || Date.now() >= deadline) throw previewFailure()
      offsets.add(String(next)); offset = next
    }
    throw previewFailure()
  })().catch(() => { throw previewFailure() }).finally(() => { if (cache.get(view.key)?.pending === pending) cache.delete(view.key) })
  cache.set(view.key, { pending })
  if (cache.size > 256) cache.delete(cache.keys().next().value)
  return pending
}

/** Tina projects repo images to their own CDN URLs in editor form values.
 * Keep that editor representation separate from the strict public reader.
 * Only this configured project's exact HTTPS asset origin can map to uploads.
 */
export function tinaEditorialImagePath(value, clientId = process.env.NEXT_PUBLIC_TINA_CLIENT_ID) {
  if (typeof value === 'string' && typeof clientId === 'string' && /^[a-zA-Z0-9_-]+$/.test(clientId)) {
    const prefix = `https://assets.tina.io/${clientId}/`
    if (value.startsWith(prefix)) {
      let relative = value.slice(prefix.length)
      // Match Tina's repo-media staging projection without persisting its
      // transport prefix as a real folder. Invalid branch paths stay invalid.
      if (relative.startsWith('__staging/')) {
        const staged = /^__staging\/(.+?)\/__file\/(.+)$/.exec(relative)
        if (!staged) throw new Error('Choose a raster image stored under /uploads/.')
        let branch
        try { branch = decodeURIComponent(staged[1]) } catch { throw new Error('Invalid image path encoding.') }
        if (/[\\?#\u0000-\u0020\u007f]/.test(branch) || branch.split('/').some(part => !part || part.startsWith('.'))) throw new Error('Choose a raster image stored under /uploads/.')
        relative = staged[2]
      }
      return safeEditorialImagePath(`/uploads/${relative}`)
    }
  }
  return safeEditorialImagePath(value)
}

export function tinaEditorialImageFieldValidator({ required = true } = {}) {
  return value => {
    if (!required && (value === undefined || value === null || typeof value === 'string' && !value.trim())) return
    try { tinaEditorialImagePath(value) } catch (error) { return error.message }
  }
}

/** Called by the supported beforeSubmit hook after validation. Normalize only
 * schema-declared image fields; keep form values, other URLs and local paths
 * unchanged. Copy only changed ancestors, including unopened template rows.
 */
export function normalizeTinaImageValues(schema, values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return values
  const fields = schema.templates?.find(template => template.name === (values._template ?? values.type))?.fields ?? schema.fields ?? []
  let result = values
  for (const field of fields) {
    const value = values[field.name]
    const normalize = item => field.type === 'image'
      ? typeof item === 'string' && item.startsWith('https://') ? tinaEditorialImagePath(item) : item
      : field.type === 'object' ? normalizeTinaImageValues(field, item) : item
    let next = value
    if (field.list && Array.isArray(value)) {
      const mapped = value.map(normalize)
      if (mapped.some((item, index) => item !== value[index])) next = mapped
    } else if (!field.list) next = normalize(value)
    if (next !== value) {
      if (result === values) result = { ...values }
      result[field.name] = next
    }
  }
  return result
}
