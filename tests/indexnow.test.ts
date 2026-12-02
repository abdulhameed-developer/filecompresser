import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { snapshotFromManifest, seedLedger, createChangePlan, checkpointAttempt, finishAttempt, assertPublishedProof, submissionBody, validateProtocolKey } from '../scripts/indexnow/core.mjs'
import { dispatchPrepared, verifyPublishedKey, verifyDeletions, assertProductionContext } from '../scripts/indexnow/transport.mjs'
import { trustedPublicationRun, trustedLedgerRun, selectLedgerArtifact } from '../scripts/indexnow/workflow-state.mjs'

const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40), D = 'd'.repeat(40)
const origin = 'https://filecompresser.com', key = 'TEST-PROTOCOL-KEY-1234'
const page = (route = '/', text = 'Read the guide.') => ({ route, kind: 'home', title: 'FileCompresser', description: 'Private browser tools.', heading: 'Choose a file', editorial: { heading: 'Guide', sections: [{ heading: 'Start', body: text }], faqMode: 'default', faq: [{ q: 'Unselected', a: 'Old' }] }, faq: [{ q: 'Visible', a: 'Answer' }] })
type ManifestPage = { route: string; canonical?: string; [field: string]: unknown }
const snapshot = (pages: ManifestPage[] = [page()], revision = A) => snapshotFromManifest({ origin, pages, canonicalRoutes: pages.filter(p => !('canonical' in p)).map(p => p.route) }, revision)
function changed() {
  const ledger = seedLedger(snapshot()), after = snapshot([page('/', 'A revised guide.')], B)
  const plan = createChangePlan(ledger, after)
  return { ledger, plan, checkpoint: checkpointAttempt(ledger, plan) }
}
const environment = { NODE_ENV: 'test' as const, GITHUB_REPOSITORY: 'abdulhameed-developer/filecompresser', GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'workflow_run', INDEXNOW_ENABLED: 'true' }
const proof = () => ({ passed: true, identity: { passed: true, expectedCommit: B, base: origin }, finalIdentity: { passed: true, expectedCommit: B, base: origin }, content: { passed: true, sourceStable: true, expectedRobots: { indexable: true }, manifest: { origin, committedHead: B, allContentMatchesCommittedHead: true, pages: [{}] }, reports: [{ base: origin, passed: true, pages: [{ passed: true }], sitemap: { passed: true }, drafts: [{ passed: true }] }] } })

describe('controlled canonical notification changes', () => {
  it('ignores serialization, inactive FAQ, draft inventory and date-only edits', () => {
    const first = page(), second = structuredClone(first)
    second.editorial.faq[0].a = 'Saved but not selected'
    Object.assign(second, { drafts: [{ title: 'Private unfinished draft' }], updated: '2026-11-30' })
    expect(createChangePlan(seedLedger(snapshot([first])), snapshot([second], B)).changes).toEqual([])
    const reordered = JSON.parse(JSON.stringify(first, Object.keys(first).reverse()))
    // Property order is irrelevant; use a full reverse-order object.
    Object.assign(reordered, first)
    expect(snapshot([reordered], B).contentDigest).toBe(snapshot([first]).contentDigest)
  })

  it('finds exact added, updated and deleted canonical URLs, excluding aliases', () => {
    const before = snapshot([page('/'), page('/old')])
    const after = snapshotFromManifest({ origin, canonicalRoutes: ['/', '/new'], pages: [page('/', 'Revised'), page('/new'), { ...page('/alias'), kind: 'alias', canonical: '/' }] }, B)
    expect(createChangePlan(seedLedger(before), after).changes.map(x => [x.type, x.url])).toEqual([
      ['updated', origin + '/'], ['added', origin + '/new'], ['deleted', origin + '/old'],
    ])
  })

  it('notifies article body changes without treating related-card bodies as changed', () => {
    const post = { ...page('/blog/example'), kind: 'post', post: { slug: 'example', title: 'Guide', body: [{ text: 'Old' }], published: true } }
    const home = { ...page('/'), cards: [post.post] }
    const nextPost = structuredClone(post); nextPost.post.body[0].text = 'New'
    const nextHome = { ...home, cards: [nextPost.post] }
    expect(createChangePlan(seedLedger(snapshot([home, post])), snapshot([nextHome, nextPost], B)).changes.map(x => x.url)).toEqual([origin + '/blog/example'])
  })

  it('notifies real About eyebrow and call-to-action text or destination changes, while ignoring its date-only edit', () => {
    const about = JSON.parse(readFileSync(new URL('../content/pages/about.json', import.meta.url), 'utf8'))
    expect(about.label).toBe('ABOUT FILECOMPRESSER'); expect(about.introCta).toEqual({ label: 'Choose your files', href: '/#compress' })
    const before = snapshot([{ ...page('/about'), managed: about }])
    for (const change of [{ label: 'About these browser tools' }, { introCta: { ...about.introCta, label: 'Choose a file tool' } }, { introCta: { ...about.introCta, href: '/#tools' } }]) {
      const after = snapshot([{ ...page('/about'), managed: { ...about, ...change } }], B)
      expect(createChangePlan(seedLedger(before), after).changes.map(item => item.url)).toEqual([origin + '/about'])
    }
    const dateOnly = snapshot([{ ...page('/about'), managed: { ...about, updated: '2026-11-30' } }], B)
    expect(createChangePlan(seedLedger(before), dateOnly).changes).toEqual([])
  })

  it.each(['/admin/', '/path?query=1', '//other.invalid', '/UPPER', '/a/../b'])('rejects noncanonical inventory %s', route => {
    expect(() => snapshot([page(route)])).toThrow()
  })

  it('rejects drafts and a fabricated empty initial baseline', () => {
    expect(() => snapshot([{ ...page('/blog/draft'), post: { published: false } }])).toThrow(/Draft/)
    expect(() => seedLedger(snapshot([], A))).toThrow(/nonempty/)
    expect(() => createChangePlan(undefined, snapshot())).toThrow(/persisted ledger/)
  })

  it('deduplicates an accepted publication and still recognizes a later genuine revert cycle', () => {
    const { plan, checkpoint } = changed()
    let state = finishAttempt(checkpoint, plan, { status: 200 })
    expect(createChangePlan(state, plan.after).changes).toEqual([])
    let next = createChangePlan(state, snapshot([page()], C))
    state = finishAttempt(checkpointAttempt(state, next), next, { status: 200 })
    next = createChangePlan(state, snapshot([page('/', 'A revised guide.')], D))
    expect(next.changes).toHaveLength(1)
    expect(next.changes[0].id).not.toBe(plan.changes[0].id)
  })

  it.each(['prepared', 'unknown'])('fails closed for ambiguous %s history', status => {
    const { ledger, plan, checkpoint } = changed()
    const state = status === 'prepared' ? checkpoint : finishAttempt(checkpoint, plan, { error: 'Timeout' })
    expect(() => createChangePlan(state, plan.after)).toThrow(/unresolved/)
    expect(ledger.attempts).toEqual({})
  })

  it('does not treat rejected requests as successful or silently retry them', () => {
    const { plan, checkpoint } = changed(), state = finishAttempt(checkpoint, plan, { status: 429, retryAfter: '600' })
    expect(state.baseline.revision).toBe(A)
    const next = createChangePlan(state, plan.after)
    expect(next.changes).toEqual([])
    expect(next.suppressed[0].priorStatus).toBe('rejected')
  })

  it('requires exact successful indexable publication, every page and sitemap', () => {
    expect(assertPublishedProof(proof(), B)).toBe(true)
    const mutations: Array<(p: ReturnType<typeof proof>) => void> = [p => { p.passed = false }, p => { p.finalIdentity.expectedCommit = A }, p => { p.content.sourceStable = false }, p => { p.content.expectedRobots.indexable = false }, p => { p.content.reports[0].pages[0].passed = false }, p => { p.content.reports[0].sitemap.passed = false }, p => { p.content.manifest.pages = []; p.content.reports[0].pages = [] }, p => { p.content.reports[0].drafts[0].passed = false }]
    for (const mutate of mutations) {
      const p = proof(); mutate(p); expect(() => assertPublishedProof(p, B)).toThrow()
    }
  })

  it.each(['short', 'key/with/path', 'key?query=anything', 'a'.repeat(129)])('rejects invalid protocol key %s', value => {
    expect(() => validateProtocolKey(value)).toThrow()
  })

  it('constructs one host-bound payload without aliases, credentials or arbitrary endpoints', () => {
    const { plan } = changed()
    expect(submissionBody(plan, key)).toEqual({ host: 'filecompresser.com', key, keyLocation: `${origin}/${key}.txt`, urlList: [origin + '/'] })
    expect(() => submissionBody({ ...plan, changes: [{ ...plan.changes[0], url: 'https://other.invalid/' }] }, key)).toThrow()
  })
})

describe('offline notification transport controls', () => {
  it('verifies deletion HTTP status and resolves declared redirects against the removed URL', async () => {
    const plan = createChangePlan(seedLedger(snapshot([page('/'), page('/image-compressor'), page('/blog/retired-guide')])), snapshot([page('/'), page('/image-compressor')], B))
    for (const response of [new Response('', { status: 301 }), new Response('', { status: 301, headers: { location: 'image-compressor' } }), new Response('', { status: 302, headers: { location: '/image-compressor' } }), new Response('', { status: 301, headers: { location: 'https://other.invalid/' } }), new Response('', { status: 200 }), new Response('', { status: 403 })]) {
      await expect(verifyDeletions(plan, async () => response)).rejects.toThrow(/removed canonical/)
    }
    for (const response of [new Response('', { status: 404 }), new Response('', { status: 410 }), new Response('', { status: 301, headers: { location: '/image-compressor' } }), new Response('', { status: 308, headers: { location: '../image-compressor' } })]) {
      await expect(verifyDeletions(plan, async () => response)).resolves.toBeUndefined()
    }
  })

  it('refuses PR, preview and disabled contexts before any fetch', () => {
    expect(() => assertProductionContext({ ...environment, GITHUB_EVENT_NAME: 'pull_request' }, 'notify')).toThrow()
    expect(() => assertProductionContext({ ...environment, GITHUB_REF: 'refs/heads/review-article' }, 'notify')).toThrow()
    expect(() => assertProductionContext({ ...environment, INDEXNOW_ENABLED: '' }, 'notify')).toThrow(/disabled/)
  })

  it('requires published HTTP200 exact key contents', async () => {
    for (const response of [new Response('Not found', { status: 404 }), new Response(key + '\n'), new Response('wrong-key')]) {
      const fetcher = vi.fn(async () => response)
      await expect(verifyPublishedKey(key, fetcher)).rejects.toThrow(/exact contents/)
      expect(fetcher).toHaveBeenCalledTimes(1)
    }
  })

  it('refuses dispatch without a retained checkpoint or after plan tampering', async () => {
    const { checkpoint, plan } = changed(), fetcher = vi.fn()
    await expect(dispatchPrepared({ checkpoint, plan, key, checkpointArtifactId: undefined, environment, fetcher })).rejects.toThrow(/artifact/)
    const tampered = { ...plan, changes: [{ ...plan.changes[0], url: origin + '/another' }] }
    await expect(dispatchPrepared({ checkpoint, plan: tampered, key, checkpointArtifactId: 123, environment, fetcher })).rejects.toThrow(/checkpoint|plan/)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([200, 202])('records mocked HTTP%s without claiming indexed pages', async status => {
    const { checkpoint, plan } = changed()
    const fetcher = vi.fn(async (_url: Parameters<typeof fetch>[0], init?: RequestInit) => init?.method === 'POST' ? new Response('', { status }) : Response.json({ sha: B }))
    const result = await dispatchPrepared({ checkpoint, plan, key, checkpointArtifactId: 123, environment, fetcher })
    expect(result.passed).toBe(true)
    expect(result.receipt.status).toMatch(/NOT_INDEXING_PROOF/)
    expect(fetcher.mock.calls.filter(call => call[1]?.method === 'POST')).toHaveLength(1)
    expect(result.receipt.requestRetries).toBe(0)
  })

  it('records an unknown mocked network outcome and blocks future automatic dispatch', async () => {
    const { checkpoint, plan } = changed()
    const fetcher = vi.fn(async (_url: Parameters<typeof fetch>[0], init?: RequestInit) => { if (init?.method === 'POST') throw new Error('Timeout'); return Response.json({ sha: B }) })
    const result = await dispatchPrepared({ checkpoint, plan, key, checkpointArtifactId: 123, environment, fetcher })
    expect(result.passed).toBe(false)
    expect(result.receipt.status).toBe('UNKNOWN_NO_AUTOMATIC_RETRY')
    expect(() => createChangePlan(result.ledger, plan.after)).toThrow(/unresolved/)
    expect(fetcher.mock.calls.filter(call => call[1]?.method === 'POST')).toHaveLength(1)
  })

  it('rejects CI runs from forks, nonmain events and forged same-name workflows', () => {
    const run = { event: 'push', head_branch: 'main', head_repository: { full_name: 'abdulhameed-developer/filecompresser' }, repository: { full_name: 'abdulhameed-developer/filecompresser' }, path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success', head_sha: B }
    expect(trustedPublicationRun(run, B)).toBe(true)
    expect(trustedPublicationRun({ ...run, event: 'pull_request' }, B)).toBe(false)
    expect(trustedPublicationRun({ ...run, path: '.github/workflows/other.yml' }, B)).toBe(false)
    expect(trustedPublicationRun({ ...run, head_repository: { full_name: 'other/fork' } }, B)).toBe(false)
    expect(trustedLedgerRun({ ...run, event: 'workflow_dispatch', path: '.github/workflows/indexnow.yml' })).toBe(true)
  })
})

describe('persisted notification receipt selection', () => {
  const run = (id = 10, created_at = '2026-12-01T07:53:12Z') => ({ id, run_number: id, created_at, event: 'workflow_run', head_branch: 'main', head_sha: B, path: '.github/workflows/indexnow.yml', repository: { id: 123, full_name: 'abdulhameed-developer/filecompresser' }, head_repository: { id: 123, full_name: 'abdulhameed-developer/filecompresser' } })
  const artifact = (name: string, id: number, created_at: string, source = run()) => ({ name, id, created_at, expired: false, workflow_run: { id: source.id, head_branch: 'main', head_sha: source.head_sha, repository_id: 123, head_repository_id: 123 } })

  it('restores the real later final receipt even when its artifact ID is lower', () => {
    const source = run(), prepared = artifact('indexnow-ledger-prepared', 15463479345, '2026-12-01T07:54:39Z'), final = artifact('indexnow-ledger-final', 15463349929, '2026-12-01T07:54:42Z')
    expect(selectLedgerArtifact([prepared, final], [source])?.artifact).toEqual(final)
    const { checkpoint, plan } = changed(), accepted = finishAttempt(checkpoint, plan, { status: 202 })
    expect(createChangePlan(accepted, plan.after).changes).toEqual([])
  })

  it('still blocks a final receipt whose transport outcome is unknown', () => {
    const source = run(), prepared = artifact('indexnow-ledger-prepared', 20, '2026-12-01T07:54:39Z'), final = artifact('indexnow-ledger-final', 19, '2026-12-01T07:54:42Z')
    expect(selectLedgerArtifact([prepared, final], [source])?.artifact).toEqual(final)
    const { checkpoint, plan } = changed(), unknown = finishAttempt(checkpoint, plan, { error: 'Connection interrupted' })
    expect(() => createChangePlan(unknown, plan.after)).toThrow(/unresolved/)
  })

  it('never skips a newer run checkpoint in favor of an older final receipt', () => {
    const older = run(), newer = run(11, '2026-12-02T07:53:12Z')
    const final = artifact('indexnow-ledger-final', 999, '2026-12-01T07:54:42Z', older), prepared = artifact('indexnow-ledger-prepared', 1, '2026-12-02T07:54:39Z', newer)
    expect(selectLedgerArtifact([final, prepared], [older, newer])?.artifact).toEqual(prepared)
    const { checkpoint, plan } = changed()
    expect(() => createChangePlan(checkpoint, plan.after)).toThrow(/unresolved/)
  })

  it('prefers the same-run final receipt deterministically when timestamps tie', () => {
    const source = run(), prepared = artifact('indexnow-ledger-prepared', 100, '2026-12-01T07:54:39Z'), final = artifact('indexnow-ledger-final', 1, '2026-12-01T07:54:39Z')
    expect(selectLedgerArtifact([prepared, final], [source])?.artifact).toEqual(final)
    expect(selectLedgerArtifact([final, prepared], [source])?.artifact).toEqual(final)
  })

  it('retains a later checkpoint instead of reusing an older same-run final receipt', () => {
    const source = run(), prepared = artifact('indexnow-ledger-prepared', 1, '2026-12-02T07:54:39Z'), final = artifact('indexnow-ledger-final', 999, '2026-12-01T07:54:39Z')
    expect(selectLedgerArtifact([final, prepared], [source])?.artifact).toEqual(prepared)
  })

  it('uses workflow sequence for run timestamp ties and fails closed on ambiguous source metadata', () => {
    const first = run(), second = run(11)
    const prepared = artifact('indexnow-ledger-prepared', 1, '2026-12-01T07:54:39Z', second), final = artifact('indexnow-ledger-final', 999, '2026-12-01T07:54:42Z', first)
    expect(selectLedgerArtifact([final, prepared], [first, second])?.artifact).toEqual(prepared)
    expect(() => selectLedgerArtifact([prepared], [{ ...second, created_at: 'unavailable' }])).toThrow(/chronology/)
    expect(() => selectLedgerArtifact([{ ...prepared, workflow_run: { ...prepared.workflow_run, head_sha: A } }], [second])).toThrow(/source run/)
    expect(() => selectLedgerArtifact([prepared, { ...prepared, id: 2 }], [second])).toThrow(/same receipt name/)
  })
})
