import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createGitStateStore } from '../scripts/cms-batch/store.mjs'
import { checkpointBatch, planBatch, seedBatchState } from '../scripts/cms-batch/core.mjs'

const sha = (value: string) => createHash('sha1').update(value).digest('hex')
const source = (letter: string) => ({ sourceRevision: letter.repeat(40), publicDigest: letter.repeat(64) })
const initial = () => seedBatchState(source('a'))
const record = (status = 'CHANGES_DETECTED') => ({ status, utc: '2026-12-03T05:30:00.000Z', karachi: '2026-12-03T10:30:00+05:00' })
const fail = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status })
type Entry = { path: string, mode: string, type: string, sha: string }
type Commit = { sha: string, tree: { sha: string }, parents: Array<{ sha: string }> }
type Blob = { sha: string, content: string, encoding: string, size: number }
type Body = Partial<{ content: string, base_tree: string, tree: Entry[] | string, parents: string[], message: string, ref: string, sha: string, force: boolean }>

/** In-memory Git object store, with real parent ancestry and force:false rules.
 * Tests do not mutate GitHub or create production branches. */
function api() {
  const blobs = new Map<string, Blob>(), trees = new Map<string, Entry[]>(), commits = new Map<string, Commit>()
  const mutations: Array<{ method: string, path: string, body: Body }> = []
  let ref: string | null = null, beforeUpdate: (() => void) | null = null, sequence = 0
  const addCommit = (tree: string, parents: string[], message: string) => {
    const identity = sha(JSON.stringify({ tree, parents, message, sequence: sequence++ }))
    commits.set(identity, { sha: identity, tree: { sha: tree }, parents: parents.map(parent => ({ sha: parent })) })
    return identity
  }
  const responseRef = () => ({ ref: 'refs/heads/cms-publishing-state', object: { sha: ref, type: 'commit' } })
  const ancestor = (parent: string, child: string): boolean => parent === child || (commits.get(child)?.parents ?? []).some((item: { sha: string }) => ancestor(parent, item.sha))
  const request = async (method: string, path: string, body: Body = {}) => {
    if (method !== 'GET') mutations.push({ method, path, body: structuredClone(body) })
    const relative = path.replace('/repos/abdulhameed-developer/filecompresser', '')
    if (method === 'GET' && relative === '/git/ref/heads/cms-publishing-state') { if (!ref) throw fail(404); return responseRef() }
    if (method === 'GET' && relative.startsWith('/git/commits/')) { const value = commits.get(relative.split('/').at(-1)!); if (!value) throw fail(404); return structuredClone(value) }
    if (method === 'GET' && relative.startsWith('/git/trees/')) {
      const identity = relative.split('/').at(-1)!.split('?')[0], tree = trees.get(identity)
      if (!tree) throw fail(404)
      const expanded = tree.some(item => item.path.startsWith('checks/')) ? [{ path: 'checks', mode: '040000', type: 'tree', sha: sha('checks') }, ...tree] : tree
      return { sha: identity, truncated: false, tree: structuredClone(expanded) }
    }
    if (method === 'GET' && relative.startsWith('/git/blobs/')) { const value = blobs.get(relative.split('/').at(-1)!); if (!value) throw fail(404); return structuredClone(value) }
    if (method === 'POST' && relative === '/git/blobs') {
      const identity = sha(body.content!)
      blobs.set(identity, { sha: identity, content: Buffer.from(body.content!).toString('base64'), encoding: 'base64', size: Buffer.byteLength(body.content!) })
      return { sha: identity }
    }
    if (method === 'POST' && relative === '/git/trees') {
      const entries = new Map((body.base_tree ? trees.get(body.base_tree)! : []).map(item => [item.path, item]))
      for (const item of body.tree as Entry[]) entries.set(item.path, item)
      const tree = [...entries.values()], identity = sha(JSON.stringify(tree))
      trees.set(identity, tree); return { sha: identity }
    }
    if (method === 'POST' && relative === '/git/commits') return { sha: addCommit(body.tree as string, body.parents!, body.message!) }
    if (method === 'POST' && relative === '/git/refs') {
      beforeUpdate?.(); beforeUpdate = null
      if (ref) throw fail(422)
      if (body.ref !== 'refs/heads/cms-publishing-state') throw fail(422)
      ref = body.sha!; return responseRef()
    }
    if (method === 'PATCH' && relative === '/git/refs/heads/cms-publishing-state') {
      beforeUpdate?.(); beforeUpdate = null
      if (!ref || body.force !== false || !ancestor(ref, body.sha!)) throw fail(422)
      ref = body.sha!; return responseRef()
    }
    throw new Error(`Unexpected fake request: ${method} ${relative}`)
  }
  return {
    request, mutations, blobs, trees, commits,
    get head() { return ref },
    sibling() { const current = commits.get(ref!)!; ref = addCommit(current.tree.sha, [ref!], 'Concurrent writer') },
    raceNextUpdate() { beforeUpdate = () => { const current = commits.get(ref!)!; ref = addCommit(current.tree.sha, [ref!], 'Concurrent writer at final CAS') } },
    corrupt(text: string) { const tree = trees.get(commits.get(ref!)!.tree.sha)!; const identity = tree.find(item => item.path === 'state.json')!.sha; blobs.get(identity)!.content = Buffer.from(text).toString('base64'); blobs.get(identity)!.size = Buffer.byteLength(text) },
    addExecutable() { const tree = trees.get(commits.get(ref!)!.tree.sha)!; tree.push({ path: 'run.sh', mode: '100755', type: 'blob', sha: sha('malicious') }) },
  }
}

describe('durable CMS publishing Git state store', () => {
  it('does not seed implicitly and creates an explicit data-only recoverable root', async () => {
    const remote = api(), store = createGitStateStore(remote)
    expect(await store.read()).toBeNull(); expect(remote.mutations).toHaveLength(0)
    const saved = await store.seed({ state: initial(), record: record() })
    expect(saved.changed).toBe(true)
    expect(await store.read()).toEqual({ head: saved.head, state: initial(), record: record() })
    expect(remote.commits.get(saved.head)!.parents).toEqual([])
    expect(remote.mutations.some(item => item.path.endsWith('/git/refs') && item.body.ref === 'refs/heads/cms-publishing-state')).toBe(true)
    const root = remote.trees.get(remote.commits.get(saved.head)!.tree.sha)!
    expect(root.every(item => item.mode === '100644' && (item.path === 'state.json' || /^checks\/[a-f0-9]{64}\.json$/.test(item.path)))).toBe(true)
    await expect(store.seed({ state: initial(), record: record() })).rejects.toThrow(/already exists/)
  })

  it('writes normal child history and returns a no-op without any mutation', async () => {
    const remote = api(), store = createGitStateStore(remote)
    const first = await store.seed({ state: initial(), record: record() })
    const before = remote.mutations.length
    expect(await store.write({ expectedHead: first.head, state: initial(), record: record() })).toEqual({ ...first, changed: false })
    expect(remote.mutations).toHaveLength(before)
    const held = checkpointBatch(initial(), planBatch(initial(), source('b')))
    const next = await store.write({ expectedHead: first.head, state: held, record: record('BATCH_CREATED') })
    expect(remote.commits.get(next.head)!.parents).toEqual([{ sha: first.head }])
    expect((await store.read())?.state).toEqual(held)
    expect(remote.trees.get(remote.commits.get(next.head)!.tree.sha)!.filter(item => item.path.startsWith('checks/'))).toHaveLength(2)
    expect(remote.mutations.filter(item => item.method === 'PATCH').every(item => item.body.force === false)).toBe(true)
  })

  it('refuses a stale expected head before creating replacement Git objects', async () => {
    const remote = api(), store = createGitStateStore(remote), first = await store.seed({ state: initial(), record: record() })
    remote.sibling(); const latest = remote.head, count = remote.mutations.length
    await expect(store.write({ expectedHead: first.head, state: initial(), record: record('RETRY_PENDING') })).rejects.toMatchObject({ code: 'STATE_CONFLICT' })
    expect(remote.head).toBe(latest); expect(remote.mutations).toHaveLength(count)
  })

  it('loses a final compare-and-swap race safely without force pushing or advancing state', async () => {
    const remote = api(), store = createGitStateStore(remote), first = await store.seed({ state: initial(), record: record() })
    remote.raceNextUpdate()
    const held = checkpointBatch(initial(), planBatch(initial(), source('b')))
    await expect(store.write({ expectedHead: first.head, state: held, record: record('BATCH_CREATED') })).rejects.toMatchObject({ code: 'STATE_CONFLICT' })
    expect(remote.head).not.toBe(first.head)
    expect((await store.read())?.state).toEqual(initial())
    expect(remote.mutations.filter(item => item.method === 'PATCH')).toHaveLength(1)
    expect(remote.mutations.at(-1)?.body.force).toBe(false)
  })

  it('retains failed/in-flight evidence without acknowledging the captured source', async () => {
    const remote = api(), store = createGitStateStore(remote), first = await store.seed({ state: initial(), record: record() })
    const state = { ...checkpointBatch(initial(), planBatch(initial(), source('b'))), runtime: { pr: 10, failedRun: '123', deployment: 'failed', capturedMain: 'd'.repeat(40) } }
    const result = await store.write({ expectedHead: first.head, state, record: record('DEPLOYMENT_FAILED') })
    const read = await store.read()
    expect(read?.state.watermark).toEqual(source('a')); expect(read?.state.inFlight.source).toEqual(source('b'))
    expect(read?.state.runtime).toEqual(state.runtime); expect(read?.head).toBe(result.head)
  })

  it('round-trips runtime envelope evidence while validating its captured core', async () => {
    const remote = api(), store = createGitStateStore(remote)
    const state = { core: initial(), pending: null, lastPublication: { commit: 'd'.repeat(40), ciRun: 123, deployment: 'retained-proof' } }
    const first = await store.seed({ state, record: record('PUBLISHED') })
    const next = { ...state, core: checkpointBatch(state.core, planBatch(state.core, source('b'))), pending: { source: source('b'), pr: 10, exactHead: 'e'.repeat(40) } }
    await store.write({ expectedHead: first.head, state: next, record: record('AWAITING_CHECKS') })
    expect((await store.read())?.state).toEqual(next)
    await expect(store.write({ expectedHead: remote.head, state: { ...next, core: { ...next.core, generation: -1 } }, record: record() })).rejects.toThrow(/Retained/)
  })

  it('fails closed on corrupt, unsupported, executable or oversized retained data', async () => {
    for (const corrupt of ['{invalid', JSON.stringify({ schemaVersion: 2, state: initial(), record: record() }), JSON.stringify({ schemaVersion: 1, state: { ...initial(), generation: -1 }, record: record() }), 'x'.repeat(256 * 1024 + 1)]) {
      const remote = api(), store = createGitStateStore(remote)
      await store.seed({ state: initial(), record: record() }); remote.corrupt(corrupt)
      await expect(store.read()).rejects.toThrow()
    }
    const remote = api(), store = createGitStateStore(remote)
    await store.seed({ state: initial(), record: record() }); remote.addExecutable()
    await expect(store.read()).rejects.toThrow(/executable/)
  })

  it('rejects invalid state, non-JSON metadata and unsafe branch targets before mutation', async () => {
    const remote = api(), store = createGitStateStore(remote)
    expect(() => createGitStateStore({ ...remote, branch: 'main' })).toThrow(/dedicated/)
    expect(() => createGitStateStore({ ...remote, repository: '../outside' })).toThrow(/repository/)
    await expect(store.seed({ state: initial(), record: { status: 'PUBLISHED', secret: undefined } })).rejects.toThrow(/plain JSON/)
    await expect(store.seed({ state: initial(), record: record('invented') })).rejects.toThrow(/recognized/)
    await expect(store.seed({ state: { ...initial(), generation: -1 }, record: record() })).rejects.toThrow(/Retained/)
    await expect(store.seed({ state: initial(), record: { status: 'PUBLISHED', text: 'x'.repeat(256 * 1024) } })).rejects.toThrow(/storage limit/)
    expect(remote.mutations).toHaveLength(0)
  })
})
