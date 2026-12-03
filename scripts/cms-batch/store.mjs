import { createHash } from 'node:crypto'
import { stableJson } from '../indexnow/core.mjs'
import { planBatch } from './core.mjs'

const SHA = /^[a-f0-9]{40}$/
const STATUSES = new Set(['NO_CHANGES', 'CHANGES_DETECTED', 'VALIDATION_FAILED', 'BATCH_CREATED', 'AWAITING_CHECKS', 'PUBLISHED', 'DEPLOYMENT_FAILED', 'RETRY_PENDING'])
const LIMIT = 256 * 1024
const sha = value => { if (!SHA.test(value ?? '')) throw new Error('Git returned an invalid immutable object identity.'); return value }
const conflict = () => Object.assign(new Error('Publishing state changed concurrently. Reread and reconcile; never force-push.'), { code: 'STATE_CONFLICT' })

function plainJson(value, depth = 0) {
  if (depth > 30) throw new Error('Publishing state exceeds the nesting limit.')
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number' && Number.isFinite(value)) return
  if (Array.isArray(value)) { for (const entry of value) plainJson(entry, depth + 1); return }
  if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) throw new Error('Publishing state must contain plain JSON only.')
  for (const [key, entry] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Unsafe publishing state property.')
    plainJson(entry, depth + 1)
  }
}

function encode(state, record) {
  plainJson(state); plainJson(record)
  // The runtime may wrap the core in { core, pending, lastPublication }; its
  // provider-specific evidence remains JSON, while the captured core is always
  // checked by the state machine. Both forms have the same durable CAS boundary.
  const core = Object.hasOwn(state, 'core') ? state.core : state
  planBatch(core, core?.watermark)
  if (!record || !STATUSES.has(record.status)) throw new Error('A recognized publishing result is required.')
  const envelope = { schemaVersion: 1, state, record }
  const text = `${stableJson(envelope)}\n`
  if (Buffer.byteLength(text) > LIMIT) throw new Error('Publishing state exceeds the storage limit.')
  return text
}

function decode(text) {
  if (Buffer.byteLength(text) > LIMIT) throw new Error('Retained publishing state exceeds the storage limit.')
  let value
  try { value = JSON.parse(text) } catch { throw new Error('Retained publishing state is not valid JSON.') }
  if (value?.schemaVersion !== 1 || Object.keys(value).sort().join(',') !== 'record,schemaVersion,state') throw new Error('Unsupported retained publishing envelope.')
  encode(value.state, value.record)
  return value
}

/** Durable append-only JSON state on a dedicated Git branch.
 * request(method, API path, body?) returns parsed GitHub REST JSON and throws
 * an error with .status on HTTP failures. It must authenticate on the caller's
 * behalf; this module never handles a token or invokes a shell.
 *
 * Each update creates a child of expectedHead. GitHub's force:false reference
 * update rejects a concurrent sibling commit, including the race after our
 * final read. A failed update may leave harmless unreachable Git objects, but
 * can never discard a newer state commit. The branch is never force-pushed.
 */
export function createGitStateStore({ request, repository = 'abdulhameed-developer/filecompresser', branch = 'cms-publishing-state' }) {
  if (typeof request !== 'function' || !/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repository)) throw new Error('A repository-scoped REST adapter is required.')
  if (!/^cms-publishing-state(?:-[a-z0-9-]+)?$/.test(branch)) throw new Error('State must use a dedicated CMS publishing branch.')
  const prefix = `/repos/${repository}`
  const refPath = `${prefix}/git/ref/heads/${branch}`
  const updatePath = `${prefix}/git/refs/heads/${branch}`

  async function head() {
    try {
      const ref = await request('GET', refPath)
      if (ref.ref !== `refs/heads/${branch}` || ref.object?.type !== 'commit') throw new Error('Unexpected publishing state reference.')
      return sha(ref.object.sha)
    } catch (error) { if (error.status === 404) return null; throw error }
  }

  async function read() {
    const revision = await head()
    if (!revision) return null // Seeding is always explicit and separate.
    const commit = await request('GET', `${prefix}/git/commits/${revision}`)
    if (sha(commit.sha) !== revision) throw new Error('Publishing state commit differs from its reference.')
    const tree = await request('GET', `${prefix}/git/trees/${sha(commit.tree?.sha)}?recursive=1`)
    if (tree.truncated || !Array.isArray(tree.tree)) throw new Error('Cannot verify the complete publishing state tree.')
    let stateBlob
    for (const entry of tree.tree) {
      sha(entry.sha)
      if (entry.path === 'state.json' && entry.type === 'blob' && entry.mode === '100644') stateBlob = entry.sha
      else if (entry.path === 'checks' && entry.type === 'tree' && entry.mode === '040000') continue
      else if (/^checks\/[a-f0-9]{64}\.json$/.test(entry.path) && entry.type === 'blob' && entry.mode === '100644') continue
      else throw new Error('Publishing state branch contains unexpected or executable files.')
    }
    if (!stateBlob) throw new Error('Publishing state branch has no state.json.')
    const blob = await request('GET', `${prefix}/git/blobs/${stateBlob}`)
    if (sha(blob.sha) !== stateBlob || blob.encoding !== 'base64' || typeof blob.content !== 'string' || !Number.isSafeInteger(blob.size) || blob.size < 0 || blob.size > LIMIT) throw new Error('Cannot read a bounded publishing state blob.')
    const bytes = Buffer.from(blob.content, 'base64')
    if (bytes.length !== blob.size || bytes.toString('base64') !== blob.content.replace(/[\r\n]/g, '')) throw new Error('Malformed retained publishing state encoding.')
    const text = bytes.toString('utf8')
    const value = decode(text)
    return { head: revision, state: value.state, record: value.record }
  }

  async function commitState(expectedHead, state, record) {
    const text = encode(state, record)
    const digest = createHash('sha256').update(text).digest('hex')
    let baseTree
    if (expectedHead) {
      const base = await request('GET', `${prefix}/git/commits/${expectedHead}`)
      if (sha(base.sha) !== expectedHead) throw new Error('Unexpected state parent.')
      baseTree = sha(base.tree?.sha)
    }
    const blob = await request('POST', `${prefix}/git/blobs`, { content: text, encoding: 'utf-8' })
    const tree = await request('POST', `${prefix}/git/trees`, {
      ...(baseTree ? { base_tree: baseTree } : {}),
      tree: [
        { path: 'state.json', mode: '100644', type: 'blob', sha: sha(blob.sha) },
        { path: `checks/${digest}.json`, mode: '100644', type: 'blob', sha: blob.sha },
      ],
    })
    const commit = await request('POST', `${prefix}/git/commits`, {
      message: `CMS publishing checkpoint: ${record.status}`,
      tree: sha(tree.sha), parents: expectedHead ? [expectedHead] : [],
    })
    const nextHead = sha(commit.sha)
    // Detect a moved reference early; force:false is the authoritative final CAS.
    if (await head() !== expectedHead) throw conflict()
    try {
      const ref = expectedHead
        ? await request('PATCH', updatePath, { sha: nextHead, force: false })
        : await request('POST', `${prefix}/git/refs`, { ref: `refs/heads/${branch}`, sha: nextHead })
      if (ref.ref !== `refs/heads/${branch}` || sha(ref.object?.sha) !== nextHead) throw new Error('GitHub did not acknowledge the requested state commit.')
    } catch (error) {
      if (error.status === 409 || error.status === 422) throw conflict()
      // Unknown transport outcomes remain unknown. The caller must reread the
      // branch and compare state before retrying any publication side effect.
      throw error
    }
    return { head: nextHead, state: structuredClone(state), record: structuredClone(record), changed: true }
  }

  async function seed({ state, record }) {
    encode(state, record)
    if (await head() !== null) throw new Error('Publishing state already exists; refusing to reseed or overwrite it.')
    return commitState(null, state, record)
  }

  async function write({ expectedHead, state, record }) {
    sha(expectedHead); const text = encode(state, record)
    const current = await read()
    if (!current || current.head !== expectedHead) throw conflict()
    if (text === encode(current.state, current.record)) return { ...current, changed: false }
    return commitState(expectedHead, state, record)
  }

  return { read, seed, write }
}
