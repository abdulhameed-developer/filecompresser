import { MAX_EDITORIAL_IMAGE_BYTES, validateEditorialUpload } from '../lib/editorial-upload.mjs'
import { sanitizeFilename } from 'tinacms'
import { cmsSaveCapability, cmsSnapshotQuery } from './publication-preflight.mjs'
import { tinaEditorialImagePath } from './media-paths.mjs'
import { CMS_CONTENT_LIMITS, cmsRecordPublicationError } from '../lib/cms-content-limits.mjs'
import { editorialReferences } from '../lib/editorial-graph.mjs'
import { AuthoringBranchError } from './authoring-session.mjs'
import { withEditorialMediaTransport } from './media-transport.mjs'

const installed = new WeakMap()
const writes = new Set(['persist', 'delete', 'rename'])
const safeFailure = (message, code = 'MEDIA_CHECK_FAILED', cause) => Object.assign(new Error(message, cause === undefined ? undefined : { cause }), { code, editorialMediaSafe: true })
const diagnosticCodes = new Set(['UNAUTHORIZED', 'NOT_FOUND', 'NAME_COLLISION', 'BACKEND_FAILURE', 'UNSUPPORTED', 'INVALID_PATH', 'NETWORK_ERROR', 'ERR_NETWORK', 'ECONNRESET', 'ETIMEDOUT', 'ABORT_ERR', 'MEDIA_READ_TIMEOUT', 'MEDIA_TRANSPORT_TIMEOUT', 'MEDIA_UNCONFIRMED', 'MEDIA_CHECK_FAILED'])
const diagnosticTypes = new Set(['Error', 'TypeError', 'SyntaxError', 'AbortError', 'TimeoutError', 'NetworkError', 'MediaListError', 'MediaRenameError'])
function failureMetadata(error) {
  const status = Number(error?.status ?? error?.response?.status)
  const httpStatus = Number.isInteger(status) && status >= 100 && status <= 599 ? status : null
  // These two titles are fixed values in installed Tina's MediaListError.
  const knownListCode = error?.ERR_TYPE === 'MediaListError' ? error.title === 'Unauthorized' ? 'UNAUTHORIZED' : error.title === 'Bad Route' ? 'NOT_FOUND' : null : null
  const providerCode = diagnosticCodes.has(error?.code) ? error.code : knownListCode || 'UNKNOWN'
  const type = diagnosticTypes.has(error?.ERR_TYPE) ? error.ERR_TYPE : diagnosticTypes.has(error?.name) ? error.name : 'UNKNOWN'
  const category = httpStatus === 401 || httpStatus === 403 || providerCode === 'UNAUTHORIZED' ? 'AUTHENTICATION'
    : httpStatus === 429 ? 'RATE_LIMIT'
      : httpStatus === 409 || providerCode === 'NAME_COLLISION' ? 'COLLISION'
        : providerCode === 'MEDIA_READ_TIMEOUT' || providerCode === 'MEDIA_TRANSPORT_TIMEOUT' || providerCode === 'ETIMEDOUT' || type === 'TimeoutError' ? 'TIMEOUT'
          : providerCode === 'MEDIA_UNCONFIRMED' ? 'UNCONFIRMED_RESULT'
            : httpStatus ? 'HTTP_ERROR' : type === 'TypeError' ? 'TYPE_ERROR' : 'UNKNOWN'
  return { category, httpStatus, providerCode, errorType: type }
}

/** Local diagnostics only. Never include raw error strings, media paths,
 * filenames, payloads, URLs, account identifiers or authentication material. */
function logMediaFailure(error, operation, stage) {
  const diagnostic = { component: 'EDITORIAL_MEDIA', operation, stage, ...failureMetadata(error) }
  console.error('EDITORIAL_MEDIA_FAILURE', JSON.stringify(diagnostic))
  return diagnostic
}

/** Never expose a provider response, account identifier or signed upload URL. */
export function editorialMediaMessage(error, { writeStarted = true } = {}) {
  if (error?.editorialMediaSafe === true || error instanceof AuthoringBranchError) return error.message
  const { httpStatus: status, providerCode, category } = failureMetadata(error)
  if (status === 401 || status === 403 || providerCode === 'UNAUTHORIZED' || /unauthori[sz]ed|not authenticated|permission denied/i.test(error?.message || '')) return 'Your image-library session or permission has expired. Sign in again, then check the library before retrying. Your current image selection is unchanged.'
  if (status === 429) return 'The image library is temporarily rate limited. Wait, refresh the library and check whether the image arrived before retrying.'
  if (status === 409) return 'An image already uses that filename. Choose a new filename so existing images remain unchanged.'
  if (category === 'TIMEOUT') return writeStarted
    ? 'The image connection timed out. Your current image selection is unchanged. Refresh the image library and look for the filename before retrying; the upload may already have been saved.'
    : 'The image connection timed out before any change was submitted. Your current image selection is unchanged. No image was uploaded, deleted or renamed. Check your connection, then retry.'
  if (!writeStarted) return 'The image library could not be checked. No image was uploaded, deleted or renamed. Check your connection or sign in again, then retry.'
  return 'The image operation could not be confirmed. Your current image selection is unchanged. Refresh the library and look for the filename before retrying; the upload may already have been saved.'
}

const directoryName = value => {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string') throw safeFailure('Choose a valid image-library folder.')
  const directory = value.replace(/^\/+|\/+$/g, '')
  // The native Media Manager sends "/" for uploads at its root.
  if (!directory) return ''
  if (directory.length > 1000 || /[\\?#%\u0000-\u001f\u007f]/.test(directory) || directory.split('/').some(part => !part || part.startsWith('.')) || directory.split('/').length > CMS_CONTENT_LIMITS.maxDirectoryDepth) throw safeFailure('Choose an image-library folder without empty, hidden or parent-directory segments.')
  return directory
}
const mediaPath = (directory, filename) => {
  if (typeof filename !== 'string' || !filename || /[/\\\u0000-\u001f\u007f]/.test(filename)) throw safeFailure('Choose a valid image-library file.')
  return tinaEditorialImagePath(`/uploads/${[...directoryName(directory).split('/').filter(Boolean), filename].map(encodeURIComponent).join('/')}`)
}
const relativeMediaPath = value => {
  if (typeof value !== 'string') throw safeFailure('Choose a valid image-library file.')
  const parts = value.split('/'), filename = parts.pop()
  return mediaPath(parts.join('/'), filename)
}
async function readMedia(promise) {
  let timer
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(safeFailure('The image-library check took too long. Refresh the library before retrying; no image change was confirmed.', 'MEDIA_READ_TIMEOUT')), 15000) })]) }
  finally { clearTimeout(timer) }
}

/** Read the supported store listing, including pages beyond Tina's native
 * upload readback's first 100 entries. No network write is retried here. */
async function listDirectory(store, directory, assertBranch) {
  const items = [], offsets = new Set()
  let offset
  for (let page = 0; page < 110; page++) {
    assertBranch()
    const result = await readMedia(store.list({ directory, limit: 100, thumbnailSizes: [], ...(offset ? { offset } : {}) }))
    assertBranch()
    if (!Array.isArray(result?.items)) throw safeFailure('The image library returned an incomplete listing. Refresh it before changing files.')
    items.push(...result.items.filter(item => item?.type === 'file'))
    if (items.length > CMS_CONTENT_LIMITS.maxFiles) throw safeFailure('The image library is too large to check safely. Narrow the folder before changing files.')
    const next = result.nextOffset
    if (next === null || next === undefined || next === 0 || next === '') return items
    if (!['string', 'number'].includes(typeof next) || offsets.has(String(next))) throw safeFailure('The image library did not finish loading. Refresh it before changing files.')
    offsets.add(String(next)); offset = next
  }
  throw safeFailure('The image library did not finish loading. Narrow the folder before changing files.')
}

/** Protect references in every saved record, including unfinished drafts,
 * and in open forms. A missing/incomplete snapshot never permits deletion. */
async function assertUnreferenced(cms, target, assertBranch) {
  const client = cms.api.tina, schemas = client.schema?.getCollections?.()
  if (!Array.isArray(schemas) || !schemas.length || schemas.length > 20) throw safeFailure('Image references could not be checked. Reopen the editor before deleting or renaming an image.')
  let count = 0
  const contains = (value, schema, field = 'image') => {
    if (!value || typeof value !== 'object') return
    const fields = schema.templates?.find(template => template.name === (value._template ?? value.type))?.fields ?? schema.fields ?? []
    for (const definition of fields) {
      const child = value[definition.name]
      for (const item of definition.list && Array.isArray(child) ? child : [child]) {
        if (definition.type === 'image' && typeof item === 'string' && item) {
          try { if (tinaEditorialImagePath(item) === target) throw safeFailure(`This image is still used in ${field}.${definition.name}. Choose another image and save that content before deleting or renaming it.`, 'MEDIA_REFERENCED') }
          catch (error) { if (error.editorialMediaSafe) throw error }
        } else if (definition.type === 'object') contains(item, definition, `${field}.${definition.name}`)
      }
    }
  }
  const checkReferences = (values, schema, path) => {
    contains(values, schema, path)
    // Publication flags are changed in this temporary read-only projection
    // only to discover links in drafts/archives. Nothing is saved or published.
    const linkValues = schema.name === 'post' ? { ...values, published: true, archived: false } : values
    for (const reference of editorialReferences({ collection: schema.name, path, values: linkValues })) {
      let href = reference.href
      if (href.startsWith('https://')) {
        const url = new URL(href)
        if (url.origin === (process.env.NEXT_PUBLIC_SITE_URL || 'https://filecompresser.com')) href = url.pathname
      } else if (href.startsWith('/uploads/')) href = new URL(href, 'https://filecompresser.com').pathname
      let normalized
      try { normalized = tinaEditorialImagePath(href) } catch { continue }
      if (normalized === target) throw safeFailure(`This image is still linked from ${path}. Update and save that content before deleting or renaming it.`, 'MEDIA_REFERENCED')
    }
  }
  for (const schema of schemas) {
    if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(schema.name || '') || typeof schema.path !== 'string') throw safeFailure('Image references could not be checked. Reopen the editor before changing files.')
    let after = null
    const cursors = new Set()
    do {
      assertBranch()
      const data = await readMedia(client.request(cmsSnapshotQuery(schema.name), { variables: { after } }))
      assertBranch()
      const connection = data?.[`${schema.name}Connection`]
      if (!Array.isArray(connection?.edges) || typeof connection.pageInfo?.hasNextPage !== 'boolean') throw safeFailure('Image references could not be read completely. Nothing was deleted or renamed.')
      for (const edge of connection.edges) {
        const node = edge?.node
        if (++count > CMS_CONTENT_LIMITS.maxFiles || typeof node?._sys?.path !== 'string' || !node._sys.path.startsWith(`${schema.path}/`) || !node._values || typeof node._values !== 'object' || Array.isArray(node._values) || cmsRecordPublicationError(node._values)) throw safeFailure('Image references could not be checked safely. Nothing was deleted or renamed.')
        checkReferences(node._values, schema, node._sys.path)
      }
      if (!connection.pageInfo.hasNextPage) break
      const cursor = connection.pageInfo.endCursor
      if (typeof cursor !== 'string' || !cursor || cursors.has(cursor) || !connection.edges.length) throw safeFailure('Image references did not finish loading. Nothing was deleted or renamed.')
      cursors.add(cursor); after = cursor
    } while (true)
  }
  const forms = new Set([...(cms.forms?.all?.() || []), ...(cms.state?.forms || []).map(row => row?.tinaForm).filter(Boolean)])
  for (const form of forms) {
    const values = form.finalForm?.getState?.().values ?? form.values
    const schema = schemas.find(item => form.id?.startsWith(`${item.path}/`))
    if (schema) checkReferences(values, schema, 'the open form')
  }
}

/** Guard the documented public media APIs while preserving Tina's own store,
 * authentication, branch selection and replacement during a render. Both the
 * manager and direct store entrypoints share the same publication policy.
 * This is editor feedback; repository protection is the security boundary.
 */
export function editorialMediaManager(cms) {
  const manager = cms.media
  if (installed.has(manager)) return installed.get(manager)
  const views = new WeakMap(), originals = new WeakMap()
  let writing = false
  const view = (target, isManager = false) => {
    if (!target || typeof target !== 'object') throw new Error('The image library is unavailable. Reload the editor before uploading.')
    if (originals.has(target)) return target
    if (views.has(target)) return views.get(target)
    const methods = new Map()
    const proxy = new Proxy(target, {
      get(object, key) {
        if (isManager && key === 'store') return view(object.store)
        const value = Reflect.get(object, key, object)
        if (key === 'maxSize') return Math.min(typeof value === 'number' && value > 0 ? value : MAX_EDITORIAL_IMAGE_BYTES, MAX_EDITORIAL_IMAGE_BYTES)
        if (typeof value !== 'function') return value
        const cached = methods.get(key)
        if (cached?.original === value) return cached.bound
        // Keep the manager's own start/success/failure events. Its native
        // methods delegate to the guarded store below, so library failures
        // still reach Tina's normal alert mapping.
        const bound = !isManager && writes.has(key) ? async (...args) => {
          if (writing) throw safeFailure('An image operation is already running. Wait for its result before starting another.', 'MEDIA_BUSY')
          writing = true
          let sent = false, stage = 'BRANCH_CHECK'
          try {
          const capabilityOf = () => {
            try { return cmsSaveCapability(cms, { allowMediaOperation: true }) }
            catch (error) {
              if (error instanceof AuthoringBranchError) throw error
              throw safeFailure(error.message)
            }
          }
          const capability = capabilityOf()
          const deadline = Date.now() + 30000
          const assertBranch = () => {
            let current
            try { current = capabilityOf() }
            catch (error) { if (!sent) throw error; throw safeFailure('The editor branch could not be confirmed after the image operation. Refresh the original branch library before retrying.', 'MEDIA_BRANCH_CHANGED') }
            if (current.branch !== capability.branch) throw safeFailure(sent ? 'The branch changed while the image operation was running. Refresh the original branch library to confirm its result before retrying.' : 'The selected branch changed during the image check. Stay on one review branch and try again; nothing was changed.', 'MEDIA_BRANCH_CHANGED')
            if (!sent && Date.now() > deadline) throw safeFailure('Image safety checks took too long. Nothing was changed; refresh the library before retrying.')
          }
          let expected
          if (key === 'persist') {
            stage = 'VALIDATION'
            const files = args[0]
            if (!Array.isArray(files) || !files.length) throw safeFailure('Choose image files from the library upload control.')
            // Finish the whole batch check before the first network write.
            for (const entry of files) {
              try { await validateEditorialUpload(entry?.file) }
              catch (error) { throw safeFailure(error.message, 'MEDIA_INVALID_FILE') }
            }
            expected = files.map(entry => ({ directory: directoryName(entry.directory), filename: sanitizeFilename(entry.file.name) }))
            const paths = expected.map(item => mediaPath(item.directory, item.filename))
            if (new Set(paths).size !== paths.length) throw safeFailure('Two selected images use the same stored filename. Rename one before uploading; nothing was uploaded.', 'MEDIA_COLLISION')
            for (const directory of new Set(expected.map(item => item.directory))) {
              stage = 'COLLISION_CHECK'
              const listed = await listDirectory(object, directory, assertBranch)
              if (expected.some(item => item.directory === directory && listed.some(existing => existing.filename === item.filename))) throw safeFailure('An image already uses that filename. Choose a new filename instead of overwriting a shared image; nothing was uploaded.', 'MEDIA_COLLISION')
            }
          } else {
            stage = 'REFERENCE_CHECK'
            const source = key === 'delete' ? mediaPath(args[0]?.directory, args[0]?.filename) : relativeMediaPath(args[0])
            await assertUnreferenced(cms, source, assertBranch)
            if (key === 'rename') {
              stage = 'COLLISION_CHECK'
              const parts = String(args[1]).split('/'), filename = parts.pop(), directory = directoryName(parts.join('/'))
              mediaPath(directory, filename)
              if ((await listDirectory(object, directory, assertBranch)).some(item => item.filename === filename)) throw safeFailure('An image already uses the new filename. Choose another name; nothing was renamed.', 'MEDIA_COLLISION')
            }
          }
          assertBranch(); sent = true; stage = 'PROVIDER_WRITE'
          const result = await withEditorialMediaTransport(cms, object, () => Reflect.apply(value, object, args))
          assertBranch()
          if (key === 'persist') {
            stage = 'READBACK'
            const entries = Array.isArray(result) ? result : []
            const found = []
            for (const item of expected) {
              let entry = entries.find(entry => entry?.filename === item.filename && directoryName(entry.directory) === item.directory)
              if (!entry) entry = (await listDirectory(object, item.directory, assertBranch)).find(entry => entry.filename === item.filename)
              if (!entry || tinaEditorialImagePath(entry.src) !== mediaPath(item.directory, item.filename)) throw safeFailure('The upload result could not be confirmed in the library. Refresh and look for the filename before uploading again.', 'MEDIA_UNCONFIRMED')
              found.push(entry)
            }
            return found
          }
          return result
          } catch (error) {
            // Keep the original exception for an explicit local debug session;
            // only the sanitized message is ever passed to editor feedback.
            if (error?.code === 'MEDIA_READ_TIMEOUT' || error?.code === 'MEDIA_UNCONFIRMED') {
              error.editorialMediaDiagnostic = logMediaFailure(error, key, stage)
            }
            if (error?.editorialMediaSafe || error instanceof AuthoringBranchError) throw error
            const wrapped = safeFailure(editorialMediaMessage(error, { writeStarted: sent }), 'MEDIA_PROVIDER_FAILURE', error)
            wrapped.editorialMediaDiagnostic = logMediaFailure(error, key, stage)
            throw wrapped
          } finally { writing = false }
        } : value.bind(object)
        methods.set(key, { original: value, bound })
        return bound
      },
      set(object, key, value) {
        const original = originals.get(value) || value
        return Reflect.set(object, key, isManager && key === 'store' ? view(original) : original, object)
      },
    })
    views.set(target, proxy); originals.set(proxy, target)
    if (isManager) target.store = view(target.store)
    return proxy
  }
  const guarded = view(manager, true)
  installed.set(manager, guarded); installed.set(guarded, guarded)
  return guarded
}
