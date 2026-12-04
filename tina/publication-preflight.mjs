import { CMS_CONTENT_LIMITS, cmsRecordPublicationError } from '../lib/cms-content-limits.mjs'
import { inspectEditorialGraph, expectedEditorialRecords } from '../lib/editorial-graph.mjs'
import { normalizeTinaImageValues, tinaEditorialImagePath } from './media-paths.mjs'
import { AUTHORING_BRANCH, AuthoringBranchError, editorMediaPending, editorBranchTransitionPending } from './authoring-session.mjs'
import { CmsSaveError, getSaveStatus, stableSaveJson } from './save-lifecycle.mjs'

export const CMS_PRODUCTION_BRANCH = 'main'
const failure = message => { throw new Error(`Before Save: ${message}`) }
const branchOf = client => {
  // Installed LocalClient deliberately has an empty branch. It is a local
  // filesystem capability, not a production-branch authentication bypass.
  if (client?.isLocalMode === true) return 'LOCAL_FILESYSTEM'
  if (typeof client?.getBranch !== 'function') return failure('The editor cannot confirm its branch. Reopen the editor and choose a review branch before saving.')
  try {
    const branch = decodeURIComponent(client.getBranch())
    if (!branch || branch === 'undefined' || /[\u0000-\u0020\u007f]/.test(branch)) throw Error()
    return branch
  } catch { return failure('The editor cannot confirm its branch. Reopen the editor and choose a review branch before saving.') }
}

/** A helpful editor guard; repository protection remains the publication boundary. */
export function cmsSaveCapability(cms, { allowMediaOperation = false } = {}) {
  if (!cms) return { status: 'PURE_VALIDATION_ONLY_NO_CMS_API', graphChecked: false }
  const client = cms.api?.tina
  if (!client || typeof client.request !== 'function') return failure('Content checks are unavailable. Reconnect to TinaCMS; no content was submitted.')
  const branch = branchOf(client)
  if (client.isLocalMode !== true && branch !== AUTHORING_BRANCH) throw new AuthoringBranchError(branch)
  if (editorBranchTransitionPending(cms)) return failure('Content Review is being opened. Wait for the editor to reload before saving; your current form has not been submitted.')
  if (!allowMediaOperation && editorMediaPending(cms)) return failure('An image upload is still running. Wait for it to finish before saving. Your edits remain in this form; no content was submitted.')
  return { status: client.isLocalMode === true ? 'LOCAL_EDITOR_PREFLIGHT' : 'REVIEW_BRANCH_PREFLIGHT', branch, graphChecked: false }
}

/** Uses the supported request API and each collection's actual generated
 * Connection type. Installed Client.request returns data directly (not {data}). */
export function cmsSnapshotQuery(collectionName) {
  if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(collectionName)) return failure('The content collection definition is invalid.')
  return `query EditorialSnapshot($after: String) { ${collectionName}Connection(first: 50, after: $after) { pageInfo { hasNextPage endCursor } edges { node { _sys { path relativePath } _values } } } }`
}

/** Detect an already-stale editor before its full-document mutation can
 * overwrite another editor's fields. Tina's installed mutation API exposes no
 * revision/CAS argument: this is a fresh optimistic check, not an atomic lock. */
export function assertCmsRecordCurrent({ client, form, collection, remote, values }) {
  if (client?.isLocalMode === true || form?.crudType === 'create') return { status: 'NOT_AN_EXISTING_CLOUD_RECORD' }
  if (typeof form?.finalForm?.getState !== 'function') return { status: 'VALIDATION_ONLY_NO_RUNTIME_FORM' }
  const initial = form.finalForm.getState().initialValues
  if (!initial || typeof initial !== 'object' || Array.isArray(initial) || typeof client.schema?.transformPayload !== 'function') throw new CmsSaveError('CONFLICT', 'The editor cannot verify the version you opened. Your edits remain in this form and no content request was submitted. Download an unsaved draft, then reopen the saved record before trying again.')
  if (!remote) throw new CmsSaveError('CONFLICT', 'This record was removed or moved after you opened it. Your edits remain in this form and no content request was submitted. Download an unsaved draft, then reopen the saved record before trying again.')
  const wire = input => stableSaveJson(client.schema.transformPayload(collection.name, normalizeTinaImageValues(collection, input)))
  const current = wire(remote)
  if (wire(initial) === current) return { status: 'CURRENT' }
  const pending = getSaveStatus(form)
  // Explicit read-only confirmation can prove an earlier uncertain Save. The
  // lifecycle wrapper permits this exact replay only to clear its form state,
  // never to send another mutation. Any new remote or local edit still blocks.
  if (pending.pending && pending.status === 'CONFIRMED_PENDING_FORM' && wire(values) === current) return { status: 'CONFIRMED_PENDING_REPLAY' }
  throw new CmsSaveError('CONFLICT', 'Another edit was saved to this record after you opened it. Your entered content has not been submitted, so the newer saved content is preserved. Download an unsaved draft, then reopen the saved record and apply your changes again.')
}

export async function checkCmsSubmission({ cms, form, collection, values, schemas: expectedSchemas = /** @type {{ name: string, path: string }[]} */ ([]), validateRecord = /** @type {((schema: object, record: object) => string | undefined) | undefined} */ (undefined) }, { timeoutMs = 30000, maxRecords = CMS_CONTENT_LIMITS.maxFiles } = {}) {
  const capability = cmsSaveCapability(cms)
  if (!cms) return capability
  const client = cms.api.tina
  if (typeof client.schema?.getCollections !== 'function') return failure('The editor schema is unavailable. Reload before saving; no content was submitted.')
  const runtimeSchemas = client.schema.getCollections()
  if (!Array.isArray(runtimeSchemas) || !runtimeSchemas.length || runtimeSchemas.length > 20 || !expectedSchemas.length || typeof validateRecord !== 'function') return failure('The editor schema or publication validators are incomplete. Reload before saving.')
  const expected = new Map(expectedSchemas.map(schema => [schema.name, schema]))
  const names = new Set(), paths = new Set()
  for (const schema of runtimeSchemas) {
    if (names.has(schema.name) || paths.has(schema.path) || expected.get(schema.name)?.path !== schema.path) return failure('The editor collection definitions do not match this site. Reload the review branch before saving.')
    names.add(schema.name); paths.add(schema.path)
  }
  if (names.size !== expected.size || [...expected.keys()].some(name => !names.has(name))) return failure('The editor schema is incomplete. Reload the review branch before saving.')
  const schemas = expectedSchemas
  const currentPath = form?.path
  if (typeof currentPath !== 'string' || !currentPath.startsWith(`${collection.path}/`) || !currentPath.endsWith('.json') || /[\\\u0000-\u001f]/.test(currentPath) || currentPath.split('/').some(part => !part || part.startsWith('.'))) return failure('The article or page address is invalid. Use the filename field to choose lowercase words separated by hyphens, then save again.')
  const records = [], seenPaths = new Set()
  let bytes = 0, requests = 0
  const deadline = Date.now() + timeoutMs
  const request = async (schema, after) => {
    if (++requests > 220 || Date.now() >= deadline) return failure('Content checks took too long. Try saving again when TinaCMS is available; no content was submitted.')
    if (branchOf(client) !== capability.branch) return failure('The selected branch changed during validation. Stay on one review branch and save again.')
    let timer, data
    try {
      data = await Promise.race([
        client.request(cmsSnapshotQuery(schema.name), { variables: { after } }),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), Math.max(1, deadline - Date.now())) }),
      ])
    } catch { return failure('The review branch could not be read completely. Confirm the selected branch is indexed in TinaCloud and try again. Your edits remain in this form; no content was submitted.') }
    finally { clearTimeout(timer) }
    if (branchOf(client) !== capability.branch) return failure('The selected branch changed during validation. Stay on one review branch and save again.')
    return data
  }
  for (const schema of schemas) {
    let after = null
    const cursors = new Set()
    do {
      const result = await request(schema, after)
      const connection = result?.[`${schema.name}Connection`]
      if (!connection || !Array.isArray(connection.edges) || !connection.pageInfo || typeof connection.pageInfo.hasNextPage !== 'boolean') return failure('Content checks returned an incomplete collection. Reopen the review branch before saving.')
      for (const edge of connection.edges) {
        const node = edge?.node, nodePath = node?._sys?.path, raw = node?._values
        if (typeof nodePath !== 'string' || !nodePath.startsWith(`${schema.path}/`) || node._sys.relativePath !== nodePath.slice(schema.path.length + 1) || !raw || typeof raw !== 'object' || Array.isArray(raw) || seenPaths.has(nodePath)) return failure('Content checks returned an invalid or repeated record. Reopen the review branch before saving.')
        const resourceError = cmsRecordPublicationError(raw)
        if (resourceError) return failure(`${nodePath}: ${resourceError}`)
        bytes += new TextEncoder().encode(JSON.stringify(raw)).byteLength
        if (records.length >= maxRecords || bytes > CMS_CONTENT_LIMITS.maxTotalBytes) return failure('The content inventory exceeds the supported publication limits. Ask the owner to review it before saving.')
        seenPaths.add(nodePath)
        records.push({ collection: schema.name, path: nodePath, values: normalizeTinaImageValues(schema, raw) })
      }
      if (!connection.pageInfo.hasNextPage) break
      const cursor = connection.pageInfo.endCursor
      if (typeof cursor !== 'string' || !cursor || cursors.has(cursor) || connection.edges.length === 0) return failure('Content pagination did not complete. Reload the review branch before saving.')
      cursors.add(cursor); after = cursor
    } while (true)
  }
  if (branchOf(client) !== capability.branch) return failure('The selected branch changed during validation. Stay on one review branch and save again.')
  const existing = records.findIndex(record => record.path === currentPath)
  if (form?.crudType === 'create' && existing !== -1) return failure(getSaveStatus(form).pending
    ? 'A record already exists at this address after the earlier Save attempt. Preserve your entered content, check saved content, then open the existing record from its collection to continue editing; do not submit another Create request.'
    : 'That article address already exists. Choose a different filename before creating the draft.')
  assertCmsRecordCurrent({ client, form, collection, remote: records[existing]?.values, values })
  const pending = { collection: collection.name, path: currentPath, values }
  if (existing === -1) records.push(pending)
  else records[existing] = pending
  for (const schema of schemas) {
    const required = expectedEditorialRecords(schema)
    const present = records.filter(record => record.collection === schema.name)
    for (const record of present) {
      const relative = record.path.slice(schema.path.length + 1)
      if (!relative.endsWith('.json') || relative.includes('/') || required && !required.has(relative.slice(0, -5))) return failure(`${record.path}: filename: use a supported address without folders. Article filenames use lowercase words separated by single hyphens.`)
    }
    for (const name of required || []) if (!present.some(record => record.path === `${schema.path}/${name}.json`)) return failure(`${schema.path}/${name}.json: the required content record is missing. Reopen the indexed review branch or ask the owner to restore this record.`)
  }
  for (const record of records) {
    const invalid = validateRecord(expected.get(record.collection), record.values)
    if (invalid) return failure(`${record.path === currentPath ? '' : `${record.path}: `}${invalid}`)
  }
  const graph = inspectEditorialGraph(records, { origin: process.env.NEXT_PUBLIC_SITE_URL || 'https://filecompresser.com', normalizeImage: tinaEditorialImagePath })
  if (!graph.passed) {
    const first = graph.errors[0]
    const at = first.record === currentPath ? first.field : `${first.record}: ${first.field}`
    return failure(`${at}: ${first.message}`)
  }
  return { ...capability, graphChecked: true, assetsChecked: false, snapshotRecords: records.length, requests, branch: capability.branch }
}
