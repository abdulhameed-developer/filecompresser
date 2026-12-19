import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createPublishingGitHub, CMS_REPOSITORY } from '../scripts/cms-batch/github.mjs'

const sha = (letter: string) => letter.repeat(40)
const id = (letter: string) => letter.repeat(64)
const prefix = `/repos/${CMS_REPOSITORY}`
const data = Buffer.from('{"title":"Generated content fixture"}\n')
const oid = createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex')
const text = (value: unknown) => { if (typeof value !== 'string') throw new Error('Expected fixture string'); return value }
const commit = (identity: string, tree: string, parents: string[] = [], message = 'Fixture') => ({ sha: identity, tree: { sha: tree }, parents: parents.map(value => ({ sha: value })), message, author: { date: '2026-12-03T05:00:00Z' }, committer: { date: '2026-12-03T05:00:00Z' } })
function fixture() {
  const pending = { batchId: id('a'), publicDigest: id('b'), branch: `cms-publish/${'a'.repeat(24)}`, sourceRevision: sha('b'), baseMain: sha('a'), candidateTree: sha('e'), candidateRevision: null as string | null, prNumber: null as number | null, mergeRevision: null as string | null, mergeBase: null as string | null, expectedPaths: [{ path: 'content/posts/guide.json', oid }] }
  const prepared = { publicChanged: true, sourceRevision: pending.sourceRevision, mainRevision: pending.baseMain, candidateTree: pending.candidateTree, candidateCapture: { publicDigest: pending.publicDigest }, changes: [{ path: 'content/posts/guide.json', mode: '100644', content: data.toString('base64') }] }
  const commits = new Map([[sha('a'), commit(sha('a'), sha('1'))], [sha('b'), commit(sha('b'), sha('2'))]])
  const pr = { number: 23, state: 'open', merged: false, merge_commit_sha: null as string | null, draft: false, mergeable: true, mergeable_state: 'clean', head: { ref: pending.branch, sha: sha('c'), repo: { full_name: CMS_REPOSITORY } }, base: { ref: 'main', sha: pending.baseMain, repo: { full_name: CMS_REPOSITORY } } }
  const checks = [{ name: 'check', app: { id: 15368 }, head_sha: sha('c'), status: 'completed', conclusion: 'success', started_at: '2026-12-03T05:02:00Z', details_url: `https://github.com/${CMS_REPOSITORY}/actions/runs/52/job/99`, check_suite: { id: 51 } }]
  const run = { id: 52, repository: { full_name: CMS_REPOSITORY }, head_repository: { full_name: CMS_REPOSITORY }, head_sha: sha('c'), head_branch: pending.branch, event: 'pull_request', path: '.github/workflows/ci.yml', check_suite_id: 51, pull_requests: [{ number: 23 }], status: 'completed', conclusion: 'success' }
  const trees = new Map<string, Array<{ path: string; mode: string; type: string; sha: string }>>()
  const state = { mainHead: sha('a'), delayUpdate: false, unknownUpdate: false, refHead: null as string | null, hasPr: false, raceOnCreate: false, wrongBlob: false, wrongTree: false, unrelatedPrCount: 0 }
  const calls: Array<{ method: string; path: string; body?: Record<string, unknown> }> = []
  const request = async (method: string, path: string, body?: Record<string, unknown>) => {
    calls.push({ method, path, body: body ? structuredClone(body) : undefined })
    if (method === 'GET' && path === `${prefix}/git/ref/heads/main`) return { ref: 'refs/heads/main', object: { type: 'commit', sha: state.mainHead } }
    if (method === 'GET' && path.startsWith(`${prefix}/compare/`)) {
      const [base, head] = path.split('/').at(-1)!.split('...')
      return { status: head === base ? 'identical' : 'ahead', base_commit: { sha: base }, merge_base_commit: { sha: base } }
    }
    if (method === 'GET' && path.startsWith(`${prefix}/git/trees/`) && path.endsWith('?recursive=1')) {
      const identity = path.split('/').at(-1)!.split('?')[0]
      return { sha: identity, truncated: false, tree: trees.get(identity) }
    }
    if (method === 'GET' && path === `${prefix}/git/ref/heads/${pending.branch}`) {
      if (!state.refHead) throw Object.assign(new Error('Not found'), { status: 404 })
      return { ref: `refs/heads/${pending.branch}`, object: { type: 'commit', sha: state.refHead } }
    }
    if (method === 'GET' && path.startsWith(`${prefix}/git/commits/`)) {
      const result = commits.get(path.split('/').at(-1)!)
      if (!result) throw Object.assign(new Error('Missing commit'), { status: 404 })
      return structuredClone(result)
    }
    if (method === 'POST' && path === `${prefix}/git/blobs`) {
      const bytes = Buffer.from(text(body?.content), 'base64')
      return { sha: state.wrongBlob ? sha('f') : createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') }
    }
    if (method === 'POST' && path === `${prefix}/git/trees`) return { sha: state.wrongTree ? sha('f') : pending.candidateTree }
    if (method === 'POST' && path === `${prefix}/git/commits`) {
      const result = commit(sha('c'), text(body?.tree), body?.parents as string[], text(body?.message)); commits.set(result.sha, result); return result
    }
    if (method === 'POST' && path === `${prefix}/git/refs`) {
      state.refHead = text(body?.sha)
      if (state.raceOnCreate) throw Object.assign(new Error('Ambiguous create'), { status: 422 })
      return { ref: body?.ref, object: { type: 'commit', sha: body?.sha } }
    }
    if (method === 'GET' && path.startsWith(`${prefix}/pulls?`)) return state.hasPr ? Array.from({ length: 1 + state.unrelatedPrCount }, (_, index) => ({ number: pr.number + index })) : []
    if (method === 'GET' && path === `${prefix}/pulls/23`) return structuredClone(pr)
    if (method === 'POST' && path === `${prefix}/pulls`) { state.hasPr = true; return structuredClone(pr) }
    if (method === 'GET' && path.startsWith(`${prefix}/commits/${sha('c')}/check-runs?`)) return { check_runs: structuredClone(checks) }
    if (method === 'GET' && path === `${prefix}/actions/runs/52`) return structuredClone(run)
    if (method === 'PUT' && path === `${prefix}/pulls/23/update-branch`) {
      expect(body).toEqual({ expected_head_sha: sha('c') })
      if (!state.delayUpdate) { pr.head.sha = sha('f'); state.refHead = sha('f') }
      if (state.unknownUpdate) throw Object.assign(new Error('Unknown update outcome'), { code: 'ETIMEDOUT' })
      return { message: 'Updating pull request branch.', url: `https://api.github.com${prefix}/pulls/23` }
    }
    if (method === 'PUT' && path === `${prefix}/pulls/23/merge`) {
      expect(body).toEqual({ sha: sha('c'), merge_method: 'merge' })
      pr.merged = true; pr.state = 'closed'; pr.merge_commit_sha = sha('d')
      commits.set(sha('d'), commit(sha('d'), pending.candidateTree, [pending.baseMain, sha('c')]))
      return { merged: true, sha: sha('d') }
    }
    throw new Error(`Unexpected request: ${method} ${path}`)
  }
  const adapter = createPublishingGitHub({ request })
  const ready = async () => {
    const candidate = await adapter.ensureCandidate(pending, prepared)
    return adapter.ensurePr(candidate)
  }
  const behind = () => {
    state.mainHead = sha('7'); pr.base.sha = sha('7'); pr.mergeable_state = 'behind'
    commits.set(sha('7'), commit(sha('7'), sha('8'), [sha('a')]))
    commits.set(sha('f'), commit(sha('f'), sha('9'), [sha('c'), sha('7')]))
    trees.set(sha('8'), [{ path: 'application.js', mode: '100644', type: 'blob', sha: sha('6') }, { path: 'content/posts/guide.json', mode: '100644', type: 'blob', sha: sha('3') }])
    trees.set(sha('9'), [{ path: 'application.js', mode: '100644', type: 'blob', sha: sha('6') }, { path: 'content/posts/guide.json', mode: '100644', type: 'blob', sha: oid }])
  }
  return { pending, prepared, commits, trees, pr, checks, run, state, calls, request, adapter, ready, behind }
}

describe('repository-scoped protected CMS publishing REST adapter', () => {
  it('creates exact blobs/tree/one-parent candidate and reuses the same branch without overwriting', async () => {
    const f = fixture(), candidate = await f.adapter.ensureCandidate(f.pending, f.prepared)
    expect(candidate.candidateRevision).toBe(sha('c'))
    const firstWrites = f.calls.filter(call => call.method !== 'GET').length
    const again = await f.adapter.ensureCandidate(f.pending, f.prepared)
    expect(again.candidateRevision).toBe(candidate.candidateRevision)
    expect(f.calls.filter(call => call.method !== 'GET')).toHaveLength(firstWrites)
    expect(f.calls.some(call => call.method === 'PATCH')).toBe(false)
    const creation = f.calls.find(call => call.path.endsWith('/git/commits') && call.method === 'POST')!
    expect(creation.body).toMatchObject({ parents: [f.pending.baseMain], tree: f.pending.candidateTree, author: { date: '2026-12-03T05:00:00.000Z' }, committer: { date: '2026-12-03T05:00:00.000Z' } })
  })
  it('recovers an ambiguous successful ref creation by exact readback', async () => {
    const f = fixture(); f.state.raceOnCreate = true
    expect((await f.adapter.ensureCandidate(f.pending, f.prepared)).candidateRevision).toBe(sha('c'))
    expect(f.calls.filter(call => call.method === 'POST' && call.path.endsWith('/git/refs'))).toHaveLength(1)
  })
  it('refuses changed bytes, wrong GitHub blob/tree hashes and no-op candidates before creating a branch', async () => {
    for (const kind of ['bytes', 'blob', 'tree', 'noop']) {
      const f = fixture()
      if (kind === 'bytes') f.prepared.changes[0].content = Buffer.from('different bytes').toString('base64')
      if (kind === 'blob') f.state.wrongBlob = true
      if (kind === 'tree') f.state.wrongTree = true
      if (kind === 'noop') f.prepared.publicChanged = false
      await expect(f.adapter.ensureCandidate(f.pending, f.prepared)).rejects.toThrow()
      expect(f.calls.some(call => call.method === 'POST' && call.path.endsWith('/git/refs'))).toBe(false)
    }
  })
  it('refuses an unchanged candidate tree even if a caller incorrectly flags it as public changed', async () => {
    const f = fixture(); f.commits.set(sha('a'), commit(sha('a'), f.pending.candidateTree))
    await expect(f.adapter.ensureCandidate(f.pending, f.prepared)).rejects.toThrow(/tree is unchanged/)
    expect(f.calls.every(call => call.method === 'GET')).toBe(true)
  })
  it('blocks an existing branch with a different parent/tree and never rewrites it', async () => {
    const f = fixture(); f.state.refHead = sha('c'); f.commits.set(sha('c'), commit(sha('c'), sha('f'), [sha('a')]))
    await expect(f.adapter.ensureCandidate(f.pending, f.prepared)).rejects.toThrow(/unexpected tree/)
    expect(f.calls.every(call => call.method === 'GET')).toBe(true)
  })
  it('creates only one PR and reuses its exact identity after an uncertain checkpoint', async () => {
    const f = fixture(), candidate = await f.adapter.ensureCandidate(f.pending, f.prepared)
    const first = await f.adapter.ensurePr(candidate), second = await f.adapter.ensurePr(candidate)
    expect(first.prNumber).toBe(23); expect(second.prNumber).toBe(23)
    expect(f.calls.filter(call => call.method === 'POST' && call.path.endsWith('/pulls'))).toHaveLength(1)
    expect(f.calls.find(call => call.method === 'POST' && call.path.endsWith('/pulls'))!.body).toMatchObject({ base: 'main', head: f.pending.branch, draft: false, maintainer_can_modify: false })
  })
  it('preserves closed or duplicate PRs and refuses to manufacture replacements', async () => {
    for (const kind of ['closed', 'duplicates', 'foreign']) {
      const f = fixture(), candidate = await f.adapter.ensureCandidate(f.pending, f.prepared); f.state.hasPr = true
      if (kind === 'closed') f.pr.state = 'closed'
      if (kind === 'duplicates') f.state.unrelatedPrCount = 1
      if (kind === 'foreign') f.pr.head.repo.full_name = 'someone/else'
      await expect(f.adapter.ensurePr(candidate)).rejects.toThrow()
      expect(f.calls.some(call => call.method === 'POST' && call.path.endsWith('/pulls'))).toBe(false)
    }
  })
  it('authenticates required check App, head, CI workflow and exact PR before normal expected-head merge', async () => {
    const f = fixture(), pending = await f.ready(), inspected = await f.adapter.inspectPr(pending)
    expect(inspected).toMatchObject({ checksPassed: true, checksFailed: false, ciRunId: 52, headRevision: sha('c'), mergeableState: 'clean' })
    const merged = await f.adapter.merge(pending)
    expect(merged).toMatchObject({ mergeRevision: sha('d'), mergeBase: sha('a') })
    expect(f.calls.filter(call => call.method === 'PUT')).toHaveLength(1)
    expect(await f.adapter.merge(merged)).toMatchObject({ mergeRevision: sha('d') })
    expect(f.calls.filter(call => call.method === 'PUT')).toHaveLength(1)
  })
  it('rejects stale, spoofed, skipped and pending checks without any merge operation', async () => {
    for (const kind of ['app', 'head', 'workflow', 'event', 'fork', 'pr', 'suite', 'pending', 'skipped', 'url']) {
      const f = fixture(), pending = await f.ready()
      if (kind === 'app') f.checks[0].app.id = 9
      if (kind === 'head') f.checks[0].head_sha = sha('f')
      if (kind === 'workflow') f.run.path = '.github/workflows/unrelated.yml'
      if (kind === 'event') f.run.event = 'workflow_dispatch'
      if (kind === 'fork') f.run.head_repository.full_name = 'someone/else'
      if (kind === 'pr') f.run.pull_requests = [{ number: 24 }]
      if (kind === 'suite') f.run.check_suite_id = 999
      if (kind === 'pending') { f.checks[0].status = 'in_progress'; f.run.status = 'in_progress'; f.run.conclusion = '' }
      if (kind === 'skipped') f.checks[0].conclusion = 'skipped'
      if (kind === 'url') f.checks[0].details_url = 'https://evil.invalid/actions/runs/52'
      expect((await f.adapter.inspectPr(pending)).checksPassed).toBe(false)
      await expect(f.adapter.merge(pending)).rejects.toThrow(/not ready/)
      expect(f.calls.some(call => call.method === 'PUT')).toBe(false)
    }
  })
  it('accepts an empty historical Actions PR association only with the exact independently verified PR/head/branch/workflow', async () => {
    const f = fixture(), pending = await f.ready(); f.run.pull_requests = []
    expect((await f.adapter.inspectPr(pending)).checksPassed).toBe(true)
    f.run.head_branch = 'different-branch'
    expect((await f.adapter.inspectPr(pending)).checksPassed).toBe(false)
  })
  it('keeps a strict-behind PR pending rather than forcing/updating its frozen snapshot', async () => {
    const f = fixture(), pending = await f.ready(); f.pr.base.sha = sha('f'); f.pr.mergeable_state = 'behind'
    await expect(f.adapter.merge(pending)).rejects.toThrow(/not ready/)
    expect(f.calls.some(call => ['PATCH', 'PUT'].includes(call.method))).toBe(false)
  })
  it('refuses head movement, wrong merge ancestry and equal-time CI ambiguity', async () => {
    const f = fixture(), pending = await f.ready(); f.pr.head.sha = sha('f')
    await expect(f.adapter.inspectPr(pending)).rejects.toThrow(/exact captured/)
    f.pr.head.sha = sha('c'); f.checks.push({ ...f.checks[0] })
    expect((await f.adapter.inspectPr(pending)).checksPassed).toBe(false)
    f.checks.pop(); f.pr.state = 'closed'; f.pr.merged = true; f.pr.merge_commit_sha = sha('d')
    f.commits.set(sha('d'), commit(sha('d'), f.pending.candidateTree, [sha('f'), sha('c')]))
    await expect(f.adapter.inspectPr(pending)).rejects.toThrow(/normal merge ancestry/)
  })
  it('plans read-only and updates a behind branch through one guarded normal main merge while retaining captured B', async () => {
    const f = fixture(), pending = await f.ready(); f.behind()
    const before = f.calls.length, planned = await f.adapter.planCandidateUpdate(pending)
    expect(f.calls.slice(before).every(call => call.method === 'GET')).toBe(true)
    expect(planned.updateIntent).toMatchObject({ oldHead: sha('c'), newBase: sha('7') })
    const updated = await f.adapter.updateCandidateBase(planned, { submit: true })
    expect(updated).toMatchObject({ baseMain: sha('7'), preparedMain: sha('a'), candidateRevision: sha('f'), candidateTree: sha('9'), sourceRevision: pending.sourceRevision, publicDigest: pending.publicDigest, batchId: pending.batchId, expectedPaths: pending.expectedPaths, updateIntent: null, stage: 'AWAITING_CHECKS' })
    expect(f.calls.filter(call => call.method === 'PUT' && call.path.endsWith('/update-branch'))).toHaveLength(1)
    expect(f.calls.some(call => call.method === 'PATCH')).toBe(false)
  })
  it('updates a behind PR whose base SHA still identifies its exact captured base', async () => {
    const f = fixture(), pending = await f.ready(); f.behind()
    f.pr.base.sha = pending.baseMain
    const before = f.calls.length, planned = await f.adapter.planCandidateUpdate(pending)
    expect(f.calls.slice(before).every(call => call.method === 'GET')).toBe(true)
    expect(planned.updateIntent).toMatchObject({ oldBase: pending.baseMain, newBase: sha('7'), oldHead: pending.candidateRevision })
    const updated = await f.adapter.updateCandidateBase(planned, { submit: true })
    expect(updated).toMatchObject({ baseMain: sha('7'), candidateRevision: sha('f'), sourceRevision: pending.sourceRevision, publicDigest: pending.publicDigest, expectedPaths: pending.expectedPaths, updateIntent: null })
    expect(f.calls.filter(call => call.method === 'PUT' && call.path.endsWith('/update-branch'))).toHaveLength(1)
    await f.adapter.updateCandidateBase(planned)
    expect(f.calls.filter(call => call.method === 'PUT' && call.path.endsWith('/update-branch'))).toHaveLength(1)
  })
  it('rejects an unrelated PR base snapshot before planning or sending an update', async () => {
    const f = fixture(), pending = await f.ready(); f.behind()
    f.pr.base.sha = sha('4')
    await expect(f.adapter.planCandidateUpdate(pending)).rejects.toThrow(/verified descendant/)
    expect(f.calls.some(call => call.method === 'PUT')).toBe(false)
    f.pr.base.sha = pending.baseMain
    const planned = await f.adapter.planCandidateUpdate(pending)
    f.pr.base.sha = sha('4')
    await expect(f.adapter.updateCandidateBase(planned, { submit: true })).rejects.toMatchObject({ code: 'BASE_UPDATE_NOT_SENT' })
    expect(f.calls.some(call => call.method === 'PUT')).toBe(false)
  })
  it('still rejects a rewritten main when the PR retains its captured base snapshot', async () => {
    const f = fixture(), pending = await f.ready(); f.behind()
    f.pr.base.sha = pending.baseMain
    const adapter = createPublishingGitHub({ request: async (method: string, path: string, body?: Record<string, unknown>) => {
      if (method === 'GET' && path.includes('/compare/')) return { status: 'diverged', base_commit: { sha: pending.baseMain }, merge_base_commit: { sha: sha('4') } }
      return f.request(method, path, body)
    } })
    await expect(adapter.planCandidateUpdate(pending)).rejects.toThrow(/verified descendant/)
    expect(f.calls.some(call => call.method === 'PUT')).toBe(false)
  })
  it('recovers an unknown successful update and a crash before checkpointing without a second update send', async () => {
    const f = fixture(), pending = await f.ready(); f.behind(); f.state.unknownUpdate = true
    const planned = await f.adapter.planCandidateUpdate(pending)
    expect((await f.adapter.updateCandidateBase(planned, { submit: true })).candidateRevision).toBe(sha('f'))
    // Simulate a process dying before persisting the returned new candidate.
    expect((await f.adapter.updateCandidateBase(planned)).candidateRevision).toBe(sha('f'))
    expect(f.calls.filter(call => call.method === 'PUT' && call.path.endsWith('/update-branch'))).toHaveLength(1)
  })
  it('waits read-only for an asynchronous/unknown update instead of resubmitting it', async () => {
    const f = fixture(), pending = await f.ready(); f.behind(); f.state.delayUpdate = true
    const planned = await f.adapter.planCandidateUpdate(pending), waiting = await f.adapter.updateCandidateBase(planned, { submit: true })
    expect(waiting.stage).toBe('AWAITING_BASE_UPDATE'); expect(waiting.updateIntent).toEqual(planned.updateIntent)
    await f.adapter.updateCandidateBase(waiting)
    expect(f.calls.filter(call => call.method === 'PUT' && call.path.endsWith('/update-branch'))).toHaveLength(1)
    f.pr.head.sha = sha('f'); f.state.refHead = sha('f')
    expect((await f.adapter.updateCandidateBase(waiting)).candidateRevision).toBe(sha('f'))
  })
  it('rejects updates that alter captured content, introduce unrelated code, or lose old candidate ancestry', async () => {
    for (const kind of ['content', 'code', 'parent']) {
      const f = fixture(), pending = await f.ready(); f.behind()
      const planned = await f.adapter.planCandidateUpdate(pending)
      if (kind === 'content') f.trees.get(sha('9'))![1].sha = sha('5')
      if (kind === 'code') f.trees.get(sha('9'))![0].sha = sha('5')
      if (kind === 'parent') f.commits.set(sha('f'), commit(sha('f'), sha('9'), [sha('5'), sha('7')]))
      await expect(f.adapter.updateCandidateBase(planned, { submit: true })).rejects.toThrow()
      expect(planned.candidateRevision).toBe(sha('c')); expect(planned.baseMain).toBe(sha('a'))
    }
  })
  it('refuses to send when main moved after planning or no durable intent exists', async () => {
    const f = fixture(), pending = await f.ready(); f.behind()
    await expect(f.adapter.updateCandidateBase(pending, { submit: true })).rejects.toThrow(/durable/)
    const planned = await f.adapter.planCandidateUpdate(pending); f.state.mainHead = sha('4')
    await expect(f.adapter.updateCandidateBase(planned, { submit: true })).rejects.toMatchObject({ code: 'BASE_UPDATE_NOT_SENT', message: expect.stringMatching(/Main moved/) })
    expect(f.calls.some(call => call.method === 'PUT')).toBe(false)
  })
  it('cannot target another repository or arbitrary authoring/main branch', async () => {
    expect(() => createPublishingGitHub({ request: fixture().request, repository: 'someone/else' })).toThrow(/restricted/)
    const f = fixture()
    await expect(f.adapter.ensureCandidate({ ...f.pending, branch: 'main' }, f.prepared)).rejects.toThrow(/repository-scoped/)
    await expect(f.adapter.ensureCandidate({ ...f.pending, branch: 'content-review' }, f.prepared)).rejects.toThrow(/repository-scoped/)
    expect(f.calls).toEqual([])
  })
})
