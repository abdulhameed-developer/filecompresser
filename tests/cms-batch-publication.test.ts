import { zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { captureManifest } from '../scripts/cms-batch/core.mjs'
import { collectBatchPublication, decodePublicationArtifact, selectPublicationArtifact, assertPublicationAttemptProof } from '../scripts/cms-batch/publication.mjs'

const repository = 'abdulhameed-developer/filecompresser', prefix = `/repos/${repository}`
const A = 'a'.repeat(40), B = 'b'.repeat(40), M = 'c'.repeat(40), S = 'd'.repeat(40), T = 'e'.repeat(40), F = 'f'.repeat(40), P = '1'.repeat(40), U = '2'.repeat(40)
const deploymentId = '9e2b2f2e-79eb-489a-953e-19f1e8c995f0', origin = 'https://filecompresser.com'
const bytes = (value: unknown) => new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value))

function fixture() {
  const branch = 'cms-publish/123456789abcdef', route = 'content/home/home.json'
  const manifest = { schemaVersion: 1, origin, sourceRef: 'WORKING_TREE', committedHead: M, allContentMatchesCommittedHead: true, canonicalRoutes: ['/'], pages: [{ route: '/', kind: 'home', heading: 'Published', title: 'Site', description: 'Tools' }], redirects: [], sitemapLastmod: {} }
  const proof = { passed: true, identity: { passed: true, expectedCommit: M, base: origin }, finalIdentity: { passed: true, expectedCommit: M, base: origin }, content: { passed: true, sourceStable: true, expectedRobots: { indexable: true }, manifest, reports: [{ base: origin, passed: true, pages: [{ passed: true }], sitemap: { passed: true }, drafts: [{ passed: true }] }] } }
  const pending = { prNumber: 10, branch, candidateRevision: B, mergeBase: A, mergeRevision: M, sourceRevision: S, publicDigest: captureManifest({ ...manifest, sourceRef: M }, M).publicDigest, expectedPaths: [{ path: route, oid: F }, { path: 'content/posts/removed.json', oid: null }] }
  const pr = { number: 10, state: 'closed', merged: true, draft: false, merged_at: '2026-12-03T06:00:00Z', merge_commit_sha: M, head: { ref: branch, sha: B, repo: { full_name: repository } }, base: { ref: 'main', sha: A, repo: { full_name: repository } } }
  const run = { id: 123, event: 'push', head_branch: 'main', head_sha: M, path: '.github/workflows/ci.yml', created_at: '2026-12-03T06:00:00Z', run_attempt: 1, status: 'completed', conclusion: 'success', check_suite_id: 456, repository: { id: 1402802401, full_name: repository }, head_repository: { id: 1402802401, full_name: repository } }
  const ci = { id: 789, name: 'check', app: { id: 15368, slug: 'github-actions' }, status: 'completed', conclusion: 'success', head_sha: M, details_url: `https://github.com/${repository}/actions/runs/123/job/789`, check_suite: { id: 456 } }
  const cloudflare = { id: 987, name: 'Cloudflare Pages', app: { id: 85455, slug: 'cloudflare-workers-and-pages' }, status: 'completed', conclusion: 'success', head_sha: M, external_id: deploymentId, details_url: `https://dash.cloudflare.com/?to=/708c1ba74477f0b298e759aa29cb2b8b/pages/view/filecompresser/${deploymentId}`, output: { summary: `<strong>Preview URL:</strong><a href='https://9e2b2f2e.filecompresser.pages.dev'>Deployment</a>` } }
  const archive = zipSync({ 'publication-verification.json': bytes(proof) })
  const artifact = { id: 234, name: 'publication-verification-123', size_in_bytes: archive.length, expired: false, workflow_run: { id: 123, head_branch: 'main', head_sha: M, repository_id: 1402802401, head_repository_id: 1402802401 } }
  const responses: Record<string, unknown> = {
    [`${prefix}/pulls/10`]: pr,
    [`${prefix}/git/ref/heads/main`]: { ref: 'refs/heads/main', url: `https://api.github.com/repos/${repository}/git/refs/heads/main`, object: { type: 'commit', sha: M } },
    [`${prefix}/git/commits/${M}`]: { sha: M, tree: { sha: T }, parents: [{ sha: A }, { sha: B }] },
    [`${prefix}/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${M}&per_page=100&page=1`]: { total_count: 1, workflow_runs: [run] },
    [`${prefix}/commits/${M}/check-runs?filter=all&per_page=100&page=1`]: { total_count: 2, check_runs: [ci, cloudflare] },
    [`${prefix}/actions/runs/123/artifacts?per_page=100&page=1`]: { total_count: 1, artifacts: [artifact] },
    [`${prefix}/git/trees/${T}?recursive=1`]: { sha: T, truncated: false, tree: [{ path: route, sha: F, type: 'blob', mode: '100644' }] },
  }
  const requests: string[] = [], downloads: string[] = []
  const request = async (method: string, path: string) => { expect(method).toBe('GET'); requests.push(path); if (!(path in responses)) throw new Error(`Unexpected request ${path}`); return structuredClone(responses[path]) }
  const downloadArtifact = async (path: string, options: { maxBytes: number }) => { expect(options.maxBytes).toBe(10_000_000); downloads.push(path); return archive }
  return { pending, pr, run, ci, cloudflare, artifact, archive, proof, responses, requests, downloads, request, downloadArtifact }
}


function successorFixture() {
  const value = fixture()
  const comparison = { url: `https://api.github.com/repos/${repository}/compare/${M}...${P}`, html_url: `https://github.com/${repository}/compare/${M}...${P}`, base_commit: { sha: M }, merge_base_commit: { sha: M }, status: 'ahead', ahead_by: 1 }
  value.responses[`${prefix}/git/ref/heads/main`] = { ref: 'refs/heads/main', url: `https://api.github.com/repos/${repository}/git/refs/heads/main`, object: { type: 'commit', sha: P } }
  value.responses[`${prefix}/compare/${M}...${P}`] = comparison
  value.responses[`${prefix}/git/commits/${P}`] = { sha: P, tree: { sha: U }, parents: [{ sha: M }] }
  value.run.head_sha = P; value.ci.head_sha = P; value.cloudflare.head_sha = P; value.artifact.workflow_run.head_sha = P
  value.proof.identity.expectedCommit = P; value.proof.finalIdentity.expectedCommit = P; value.proof.content.manifest.committedHead = P
  // Application content may legitimately change; every B editorial blob must
  // still match independently, so digest equality alone is not used here.
  value.proof.content.manifest.pages[0].heading = 'New application release'
  value.responses[`${prefix}/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${P}&per_page=100&page=1`] = { total_count: 1, workflow_runs: [value.run] }
  value.responses[`${prefix}/commits/${P}/check-runs?filter=all&per_page=100&page=1`] = { total_count: 2, check_runs: [value.ci, value.cloudflare] }
  value.responses[`${prefix}/git/trees/${U}?recursive=1`] = { sha: U, truncated: false, tree: [{ path: 'content/home/home.json', sha: F, type: 'blob', mode: '100644' }] }
  const downloadArtifact = async (path: string, options: { maxBytes: number }) => { expect(options.maxBytes).toBe(10_000_000); value.downloads.push(path); return zipSync({ 'publication-verification.json': bytes(value.proof) }) }
  return { ...value, comparison, downloadArtifact }
}

describe('read-only authenticated CMS batch publication collector', () => {
  it('recovers a successful retry without deleting or selecting its older failed receipt', async () => {
    const value = fixture()
    Object.assign(value.run, { run_attempt: 2, run_started_at: '2026-12-03T07:00:00Z', updated_at: '2026-12-03T07:10:01Z' })
    Object.assign(value.artifact, { created_at: '2026-12-03T07:10:00Z' })
    Object.assign(value.proof, { startedAt: '2026-12-03T07:09:00Z', finishedAt: '2026-12-03T07:10:00.500Z' })
    const old = { ...value.artifact, id: 233, created_at: '2026-12-03T06:10:00Z' }
    value.responses[`${prefix}/actions/runs/123/artifacts?per_page=100&page=1`] = { total_count: 2, artifacts: [old, value.artifact] }
    const downloadArtifact = async (path: string) => { value.downloads.push(path); return zipSync({ 'publication-verification.json': bytes(value.proof) }) }
    expect(await collectBatchPublication({ ...value, downloadArtifact })).toMatchObject({ outcome: 'success', artifactId: 234 })
    expect(value.downloads).toEqual([`${prefix}/actions/artifacts/234/zip`])
  })

  it('never accepts a stale or failed proof uploaded during a successful retry', async () => {
    for (const change of [{ startedAt: '2026-12-03T06:09:00Z' }, { finishedAt: '2026-12-03T07:11:00Z' }, { passed: false }]) {
      const value = fixture()
      Object.assign(value.run, { run_attempt: 2, run_started_at: '2026-12-03T07:00:00Z', updated_at: '2026-12-03T07:10:01Z' })
      Object.assign(value.artifact, { created_at: '2026-12-03T07:10:00Z' })
      Object.assign(value.proof, { startedAt: '2026-12-03T07:09:00Z', finishedAt: '2026-12-03T07:10:00Z' }, change)
      const downloadArtifact = async () => zipSync({ 'publication-verification.json': bytes(value.proof) })
      expect((await collectBatchPublication({ ...value, downloadArtifact })).outcome).toBe('failed')
    }
  })
  it('authenticates the exact normal merge, required main CI, downloaded content proof and production provider identity', async () => {
    const value = fixture(), result = await collectBatchPublication(value)
    expect(result).toMatchObject({ outcome: 'success', ciRunId: 123, cloudflareDeploymentId: deploymentId, artifactId: 234, evidence: { sourceRevision: S, publicDigest: value.pending.publicDigest, publishedRevision: M, protectedPrMerged: true, ciPassed: true, productionPassed: true } })
    expect(value.downloads).toEqual([`${prefix}/actions/artifacts/234/zip`])
    expect(value.requests.some(path => path.includes('check-runs?filter=all'))).toBe(true)
  })

  it('does not mistake a later same-SHA authoring preview for production', async () => {
    const value = fixture()
    const preview = { ...value.cloudflare, output: { summary: `${value.cloudflare.output.summary}<strong>Branch Preview URL:</strong><a href='https://content-review.filecompresser.pages.dev'>Preview</a>` } }
    value.responses[`${prefix}/commits/${M}/check-runs?filter=all&per_page=100&page=1`] = { total_count: 3, check_runs: [preview, value.ci, value.cloudflare] }
    expect((await collectBatchPublication(value)).outcome).toBe('success')
    value.responses[`${prefix}/commits/${M}/check-runs?filter=all&per_page=100&page=1`] = { total_count: 2, check_runs: [preview, value.ci] }
    expect(await collectBatchPublication(value)).toMatchObject({ outcome: 'pending', cloudflareDeploymentId: null })
  })

  it('keeps unmerged or still-running exact CI pending and treats failed publication as failed', async () => {
    const waiting = fixture(); waiting.pr.merged = false
    expect((await collectBatchPublication(waiting)).outcome).toBe('pending')
    expect(waiting.downloads).toHaveLength(0)
    const running = fixture(); running.run.status = 'in_progress'
    expect((await collectBatchPublication(running)).outcome).toBe('pending')
    const failed = fixture(); failed.run.conclusion = 'failure'
    expect(await collectBatchPublication(failed)).toMatchObject({ outcome: 'failed', ciRunId: 123 })
    expect(failed.downloads).toHaveLength(0)
  })

  it('does not substitute an older successful run when the latest main CI failed', async () => {
    const value = fixture()
    const newest = { ...value.run, id: 124, created_at: '2026-12-03T07:00:00Z', conclusion: 'failure' }
    value.responses[`${prefix}/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${M}&per_page=100&page=1`] = { total_count: 2, workflow_runs: [value.run, newest] }
    expect(await collectBatchPublication(value)).toMatchObject({ outcome: 'failed', ciRunId: 124 })
  })

  it('rejects artifact identities from a fork, wrong source/run, expired or duplicate receipts', async () => {
    for (const alter of [
      (value: ReturnType<typeof fixture>) => { value.artifact.workflow_run.head_repository_id = 99 },
      (value: ReturnType<typeof fixture>) => { value.artifact.workflow_run.head_sha = B },
      (value: ReturnType<typeof fixture>) => { value.artifact.workflow_run.id = 999 },
      (value: ReturnType<typeof fixture>) => { value.artifact.expired = true },
      (value: ReturnType<typeof fixture>) => { value.responses[`${prefix}/actions/runs/123/artifacts?per_page=100&page=1`] = { total_count: 2, artifacts: [value.artifact, value.artifact] } },
    ]) {
      const value = fixture(); alter(value)
      expect((await collectBatchPublication(value)).outcome).toBe('failed')
      expect(value.downloads).toHaveLength(0)
    }
  })

  it('rejects incomplete published trees, wrong blobs, restored deletions and partial content proofs', async () => {
    for (const tree of [
      { sha: T, truncated: true, tree: [] },
      { sha: T, truncated: false, tree: [{ path: 'content/home/home.json', sha: A, type: 'blob', mode: '100644' }] },
      { sha: T, truncated: false, tree: [{ path: 'content/home/home.json', sha: F, type: 'blob', mode: '120000' }] },
      { sha: T, truncated: false, tree: [{ path: 'content/home/home.json', sha: F, type: 'blob', mode: '100644' }, { path: 'content/posts/removed.json', sha: F, type: 'blob', mode: '100644' }] },
    ]) {
      const value = fixture(); value.responses[`${prefix}/git/trees/${T}?recursive=1`] = tree
      expect((await collectBatchPublication(value)).outcome).toBe('failed')
    }
    const value = fixture(); value.proof.content.reports[0].drafts[0].passed = false
    const downloadArtifact = async () => zipSync({ 'publication-verification.json': bytes(value.proof) })
    expect((await collectBatchPublication({ ...value, downloadArtifact })).outcome).toBe('failed')
  })

  it('bounds archives before decompression and rejects paths, duplicate files, invalid JSON and invalid UTF-8', () => {
    expect(() => decodePublicationArtifact(new Uint8Array(10_000_001))).toThrow(/bounded/)
    const invalidArchives: Array<Record<string, Uint8Array>> = [
      { '../publication-verification.json': bytes('{}') },
      { 'publication-verification.json': bytes('{}'), 'extra.json': bytes('{}') },
      { 'publication-verification.json': bytes('not JSON') },
      { 'publication-verification.json': new Uint8Array([255, 254]) },
      { 'publication-verification.json': new Uint8Array(10_000_001) },
    ]
    for (const files of invalidArchives) expect(() => decodePublicationArtifact(zipSync(files))).toThrow()
  })

  it('keeps unavailable provider outcomes unconfirmed without advancing any state', async () => {
    const value = fixture(), before = structuredClone(value.pending)
    const request = async () => { throw Object.assign(new Error('Provider unavailable'), { status: 503 }) }
    expect((await collectBatchPublication({ ...value, request })).outcome).toBe('pending')
    expect(value.pending).toEqual(before); expect(value.downloads).toHaveLength(0)
  })

  it('recovers a superseded or cancelled batch CI from a verified descendant application release', async () => {
    const value = successorFixture(), before = structuredClone(value.pending)
    value.responses[`${prefix}/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${M}&per_page=100&page=1`] = { total_count: 1, workflow_runs: [{ ...value.run, head_sha: M, conclusion: 'cancelled' }] }
    const result = await collectBatchPublication(value)
    expect(result).toMatchObject({ outcome: 'success', mergeRevision: M, publishedRevision: P, evidence: { mergeRevision: M, publishedRevision: P, sourceRevision: S, publicDigest: value.pending.publicDigest, ciPassed: true, productionPassed: true, protectedPrMerged: true } })
    expect(value.pending).toEqual(before)
    expect(value.requests).toContain(`${prefix}/compare/${M}...${P}`)
    expect(value.requests.some(path => path.includes(`head_sha=${M}`))).toBe(false)
    expect(value.requests.some(path => path.includes(`head_sha=${P}`))).toBe(true)
  })

  it('rejects a successor without exact authenticated protected-main ancestry', async () => {
    for (const change of [
      { url: `https://attacker.example/compare/${M}...${P}` },
      { html_url: `https://github.com/attacker/other/compare/${M}...${P}` },
      { base_commit: { sha: A } }, { merge_base_commit: { sha: A } },
      { status: 'diverged' }, { status: 'behind' }, { ahead_by: 0 },
    ]) {
      const value = successorFixture()
      Object.assign(value.comparison, change)
      expect((await collectBatchPublication(value)).outcome).toBe('failed')
      expect(value.downloads).toHaveLength(0)
    }
  })

  it('never acknowledges B when a successor changed its captured editorial blobs', async () => {
    const value = successorFixture()
    value.responses[`${prefix}/git/trees/${U}?recursive=1`] = { sha: U, truncated: false, tree: [{ path: 'content/home/home.json', sha: A, type: 'blob', mode: '100644' }] }
    expect(await collectBatchPublication(value)).toMatchObject({ outcome: 'failed', mergeRevision: M, publishedRevision: P })
  })

  it('requires the successor own successful CI, artifact and deployment instead of reusing M evidence', async () => {
    const failed = successorFixture(); failed.run.conclusion = 'failure'
    expect((await collectBatchPublication(failed)).outcome).toBe('failed')
    const running = successorFixture(); running.run.status = 'in_progress'
    expect((await collectBatchPublication(running)).outcome).toBe('pending')
    const staleCheck = successorFixture(); staleCheck.ci.head_sha = M
    expect((await collectBatchPublication(staleCheck)).outcome).toBe('failed')
    const staleArtifact = successorFixture(); staleArtifact.artifact.workflow_run.head_sha = M
    expect((await collectBatchPublication(staleArtifact)).outcome).toBe('failed')
    const staleDeployment = successorFixture(); staleDeployment.cloudflare.head_sha = M
    expect((await collectBatchPublication(staleDeployment)).outcome).toBe('pending')
  })

  it('defers acknowledgement if protected main advances again during verification', async () => {
    const value = successorFixture(); let mainReads = 0
    const request = async (method: string, path: string) => {
      const answer = await value.request(method, path)
      if (path === `${prefix}/git/ref/heads/main` && ++mainReads === 2) return { ref: 'refs/heads/main', object: { type: 'commit', sha: A } }
      return answer
    }
    expect(await collectBatchPublication({ ...value, request })).toMatchObject({ outcome: 'pending', mergeRevision: M, publishedRevision: P })
    expect(mainReads).toBe(2)
  })
})

describe('shared baseline and reconciliation publication-attempt selection', () => {
  function retry() {
    const value = fixture()
    const run = { ...value.run, run_attempt: 2, run_started_at: '2026-12-03T07:00:00Z', updated_at: '2026-12-03T07:10:01Z' }
    const artifact = { ...value.artifact, created_at: '2026-12-03T07:10:00Z' }
    return { run, artifact }
  }
  it('preserves the original single-run path', () => {
    const value = fixture()
    expect(selectPublicationArtifact([value.artifact], value.run)).toBe(value.artifact)
  })
  it('rejects duplicate current-attempt receipts instead of choosing first or latest', () => {
    const { run, artifact } = retry()
    expect(() => selectPublicationArtifact([artifact, { ...artifact, id: 235 }], run)).toThrow(/unambiguous/)
  })
  it('rejects missing, forged and stale chronology, expired evidence and a failed latest run', () => {
    const { run, artifact } = retry()
    for (const changed of [{ run_started_at: undefined }, { run_started_at: 'invalid' }, { run_started_at: '2026-12-02T01:00:00Z' }, { updated_at: '2026-12-03T06:00:00Z' }, { conclusion: 'failure' }]) {
      expect(() => selectPublicationArtifact([artifact], { ...run, ...changed })).toThrow()
    }
    for (const changed of [{ created_at: undefined }, { created_at: 'invalid' }, { created_at: '2026-12-03T06:10:00Z' }, { created_at: '2026-12-03T08:00:00Z' }, { expired: true }, { size_in_bytes: 10_000_001 }]) {
      expect(() => selectPublicationArtifact([{ ...artifact, ...changed }], run)).toThrow()
    }
  })
  it('requires proof start and finish within the selected retry upload chronology', () => {
    const { run, artifact } = retry()
    for (const proof of [{}, { startedAt: '2026-12-03T07:09:00Z', finishedAt: '2026-12-03T07:08:00Z' }, { startedAt: '2026-12-03T06:59:59Z', finishedAt: '2026-12-03T07:10:00Z' }]) {
      expect(() => assertPublicationAttemptProof(proof, artifact, run)).toThrow()
    }
  })
})
