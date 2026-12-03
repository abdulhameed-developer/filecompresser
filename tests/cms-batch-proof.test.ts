import { describe, expect, it } from 'vitest'
import { captureManifest } from '../scripts/cms-batch/core.mjs'
import { assertProtectedBatchPr, assertRequiredCiCheck, assertCloudflareProductionCheck, assertPublishedPaths, assertPublishedSuccessor, assertBatchPublication } from '../scripts/cms-batch/proof.mjs'

const repository = 'abdulhameed-developer/filecompresser'
const A = 'a'.repeat(40), B = 'b'.repeat(40), M = 'c'.repeat(40), S = 'd'.repeat(40)
const P = 'e'.repeat(40)
const origin = 'https://filecompresser.com'
const deploymentId = '9e2b2f2e-79eb-489a-953e-19f1e8c995f0'
const branch = 'cms-batch/example'

function fixture() {
  const manifest = { schemaVersion: 1, origin, sourceRef: 'WORKING_TREE', committedHead: M, allContentMatchesCommittedHead: true, canonicalRoutes: ['/'], pages: [{ route: '/', kind: 'home', heading: 'Published', title: 'Site', description: 'Tools' }], redirects: [], sitemapLastmod: {} }
  const pr = { number: 10, state: 'closed', draft: false, merged: true, merged_at: '2026-12-03T06:00:00Z', merge_commit_sha: M, mergeable: true, mergeable_state: 'clean', head: { ref: branch, sha: B, repo: { full_name: repository } }, base: { ref: 'main', sha: A, repo: { full_name: repository } } }
  const publicationRun = { id: 123, event: 'push', head_branch: 'main', head_sha: M, path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success', check_suite_id: 456, repository: { id: 1402802401, full_name: repository }, head_repository: { id: 1402802401, full_name: repository } }
  const ciCheck = { id: 789, name: 'check', app: { id: 15368, slug: 'github-actions' }, status: 'completed', conclusion: 'success', head_sha: M, details_url: `https://github.com/${repository}/actions/runs/123/job/789`, check_suite: { id: 456 } }
  const cloudflareCheck = { id: 987, name: 'Cloudflare Pages', app: { id: 85455, slug: 'cloudflare-workers-and-pages' }, status: 'completed', conclusion: 'success', head_sha: M, external_id: deploymentId, details_url: `https://dash.cloudflare.com/?to=/708c1ba74477f0b298e759aa29cb2b8b/pages/view/filecompresser/${deploymentId}`, output: { summary: `<table><tr><td><strong>Preview URL:</strong></td><td><a href='https://9e2b2f2e.filecompresser.pages.dev'>Deployment</a></td></tr></table>` } }
  const publicationProof = { passed: true, identity: { passed: true, expectedCommit: M, base: origin }, finalIdentity: { passed: true, expectedCommit: M, base: origin }, content: { passed: true, sourceStable: true, expectedRobots: { indexable: true }, manifest, reports: [{ base: origin, passed: true, pages: [{ passed: true }], sitemap: { passed: true }, drafts: [{ passed: true }] }] } }
  const source = { sourceRevision: S, publicDigest: captureManifest({ ...manifest, sourceRef: M }, M).publicDigest }
  return { pr, expectedHead: B, expectedBranch: branch, expectedBase: A, mergeCommit: { sha: M, parents: [{ sha: A }, { sha: B }] }, publicationRun, publicationProof, ciCheck, cloudflareCheck, source }
}

function successorFixture() {
  const value = fixture()
  value.publicationRun.head_sha = P; value.ciCheck.head_sha = P; value.cloudflareCheck.head_sha = P
  value.publicationProof.identity.expectedCommit = P; value.publicationProof.finalIdentity.expectedCommit = P
  value.publicationProof.content.manifest.committedHead = P
  value.publicationProof.content.manifest.pages[0].heading = 'Later application release'
  return {
    ...value, publishedRevision: P,
    descendantProof: {
      currentMainRef: { ref: 'refs/heads/main', url: `https://api.github.com/repos/${repository}/git/refs/heads/main`, object: { type: 'commit', sha: P } },
      comparison: { url: `https://api.github.com/repos/${repository}/compare/${M}...${P}`, html_url: `https://github.com/${repository}/compare/${M}...${P}`, status: 'ahead', ahead_by: 1, base_commit: { sha: M }, merge_base_commit: { sha: M } },
    },
    expectedPaths: [{ path: 'content/posts/example.json', oid: B }],
    publishedPaths: [{ path: 'content/posts/example.json', oid: B, mode: '100644' }],
  }
}

describe('authenticated CMS batch publication predicates', () => {
  it('accepts only a ready original-repository PR before a normal merge', () => {
    const value = fixture(); value.pr.state = 'open'; value.pr.merged = false
    expect(assertProtectedBatchPr(value)).toEqual({ prNumber: 10, headRevision: B, baseRevision: A })
    for (const change of [{ merged: true }, { draft: true }, { mergeable: false }, { mergeable_state: 'blocked' }, { state: 'closed' }]) {
      expect(() => assertProtectedBatchPr({ ...value, pr: { ...value.pr, ...change } })).toThrow(/normal merge/)
    }
  })
  it('rejects forks, changed heads, wrong base and another batch branch', () => {
    for (const mutate of [
      (value: ReturnType<typeof fixture>) => { value.pr.head.repo.full_name = 'attacker/filecompresser' },
      (value: ReturnType<typeof fixture>) => { value.pr.head.sha = A },
      (value: ReturnType<typeof fixture>) => { value.pr.base.ref = 'content-review' },
      (value: ReturnType<typeof fixture>) => { value.pr.base.sha = B },
      (value: ReturnType<typeof fixture>) => { value.pr.head.ref = 'other-branch' },
    ]) { const value = fixture(); mutate(value); expect(() => assertBatchPublication(value)).toThrow(/snapshot/) }
  })
  it('accepts an exact GitHub Actions check and binds its actual run URL', () => {
    const { ciCheck } = fixture()
    expect(assertRequiredCiCheck({ check: ciCheck, expectedRevision: M, expectedRunId: 123 })).toEqual({ checkId: 789, revision: M, runId: 123 })
    for (const check of [{ ...ciCheck, app: { ...ciCheck.app, id: 999 } }, { ...ciCheck, head_sha: B }, { ...ciCheck, conclusion: 'neutral' }, { ...ciCheck, status: 'in_progress' }, { ...ciCheck, details_url: 'https://attacker.example/actions/runs/123/job/789' }, { ...ciCheck, details_url: `https://github.com/${repository}/actions/runs/999/job/789` }]) {
      expect(() => assertRequiredCiCheck({ check, expectedRevision: M, expectedRunId: 123 })).toThrow()
    }
  })
  it('rejects a same-SHA Cloudflare authoring preview with a successful name/context', () => {
    const { cloudflareCheck } = fixture()
    expect(assertCloudflareProductionCheck({ check: cloudflareCheck, expectedRevision: M }).deploymentId).toBe(deploymentId)
    cloudflareCheck.output.summary += '<strong>Branch Preview URL:</strong><a href="https://content-review.filecompresser.pages.dev">Review</a>'
    expect(() => assertCloudflareProductionCheck({ check: cloudflareCheck, expectedRevision: M })).toThrow(/preview/)
  })
  it('rejects forged provider identity, other project/account, mismatched deployment and unknown summary', () => {
    const { cloudflareCheck } = fixture()
    for (const check of [
      { ...cloudflareCheck, app: { ...cloudflareCheck.app, id: 15368 } },
      { ...cloudflareCheck, head_sha: B }, { ...cloudflareCheck, conclusion: 'failure' },
      { ...cloudflareCheck, details_url: cloudflareCheck.details_url.replace('/filecompresser/', '/different-project/') },
      { ...cloudflareCheck, details_url: cloudflareCheck.details_url.replace('708c1ba74477f0b298e759aa29cb2b8b', 'another-account') },
      { ...cloudflareCheck, external_id: '61e03740-69ec-4072-b456-837d557b085a' },
      { ...cloudflareCheck, output: { summary: 'Successful deployment' } },
      { ...cloudflareCheck, output: { summary: '<strong>Preview URL:</strong><a href="https://attacker.example">Output</a>' } },
    ]) expect(() => assertCloudflareProductionCheck({ check, expectedRevision: M })).toThrow()
  })
  it('returns advancement evidence only for the exact merge, CI, public content and provider deployment', () => {
    const result = assertBatchPublication(fixture())
    expect(result).toMatchObject({ sourceRevision: S, publishedRevision: M, ciPassed: true, productionPassed: true, protectedPrMerged: true, ciRunId: 123, cloudflareDeploymentId: deploymentId })
  })
  it('does not accept squash/one-parent commits or a merge with different parents', () => {
    for (const mergeCommit of [{ sha: M, parents: [{ sha: B }] }, { sha: M, parents: [{ sha: B }, { sha: A }] }, { sha: B, parents: [{ sha: A }, { sha: B }] }]) expect(() => assertBatchPublication({ ...fixture(), mergeCommit })).toThrow(/normal protected/)
  })
  it('rejects preview/manual/fork/failed CI and a check from a different suite', () => {
    for (const mutate of [
      (value: ReturnType<typeof fixture>) => { value.publicationRun.event = 'pull_request' },
      (value: ReturnType<typeof fixture>) => { value.publicationRun.event = 'workflow_dispatch' },
      (value: ReturnType<typeof fixture>) => { value.publicationRun.head_branch = branch },
      (value: ReturnType<typeof fixture>) => { value.publicationRun.head_repository.id = 999 },
      (value: ReturnType<typeof fixture>) => { value.publicationRun.conclusion = 'failure' },
      (value: ReturnType<typeof fixture>) => { value.publicationRun.head_sha = B },
      (value: ReturnType<typeof fixture>) => { value.ciCheck.check_suite.id = 999 },
    ]) { const value = fixture(); mutate(value); expect(() => assertBatchPublication(value)).toThrow() }
  })
  it('keeps publication pending after partial content, broken sitemap/draft delivery or stale live identity', () => {
    for (const mutate of [
      (value: ReturnType<typeof fixture>) => { value.publicationProof.content.reports[0].pages[0].passed = false },
      (value: ReturnType<typeof fixture>) => { value.publicationProof.content.reports[0].sitemap.passed = false },
      (value: ReturnType<typeof fixture>) => { value.publicationProof.content.reports[0].drafts[0].passed = false },
      (value: ReturnType<typeof fixture>) => { value.publicationProof.finalIdentity.expectedCommit = B },
      (value: ReturnType<typeof fixture>) => { value.publicationProof.content.manifest.allContentMatchesCommittedHead = false },
      (value: ReturnType<typeof fixture>) => { value.publicationProof.content.manifest.pages[0].heading = 'Other content' },
    ]) { const value = fixture(); mutate(value); expect(() => assertBatchPublication(value)).toThrow() }
  })
  it('allows a separate application release only with exact authenticated captured CMS blobs', () => {
    const value = fixture()
    value.publicationProof.content.manifest.pages[0].heading = 'New application heading'
    const expectedPaths = [{ path: 'content/posts/example.json', oid: B }, { path: 'public/uploads/picture.png', oid: A }, { path: 'content/posts/removed.json', oid: null }]
    const publishedPaths = expectedPaths.map(item => ({ ...item, mode: item.oid === null ? undefined : '100644' }))
    expect(() => assertBatchPublication(value)).toThrow(/actual production content/)
    const result = assertBatchPublication({ ...value, expectedPaths, publishedPaths })
    expect(result.publicDigest).toBe(value.source.publicDigest)
    expect(result.observedPublicDigest).not.toBe(result.publicDigest)
    expect(() => assertBatchPublication({ ...value, expectedPaths, publishedPaths: publishedPaths.map(item => ({ ...item, oid: A })) })).toThrow(/exact captured/)
  })
  it('rejects incomplete, duplicate, executable, foreign and empty Git path evidence', () => {
    const expectedPaths = [{ path: 'content/posts/example.json', oid: B }], publishedPaths = [{ path: 'content/posts/example.json', oid: B, mode: '100644' }]
    expect(assertPublishedPaths({ expectedPaths, publishedPaths })).toBe(true)
    for (const pair of [
      { expectedPaths: [], publishedPaths: [] }, { expectedPaths, publishedPaths: [] },
      { expectedPaths: [...expectedPaths, ...expectedPaths], publishedPaths: [...publishedPaths, ...publishedPaths] },
      { expectedPaths, publishedPaths: [{ ...publishedPaths[0], mode: '120000' }] },
      { expectedPaths: [{ path: '.github/workflows/ci.yml', oid: B }], publishedPaths: [{ path: '.github/workflows/ci.yml', oid: B, mode: '100644' }] },
      { expectedPaths: [{ path: 'public/uploads/../secret.png', oid: B }], publishedPaths: [{ path: 'public/uploads/../secret.png', oid: B, mode: '100644' }] },
    ]) expect(() => assertPublishedPaths(pair)).toThrow()
  })
  it('retains existing CMS support for decoded raster filenames with spaces and Unicode', () => {
    for (const path of ['public/uploads/team photo.png', 'public/uploads/مثال.webp', 'public/uploads/a folder/landscape..jpg']) {
      expect(assertPublishedPaths({ expectedPaths: [{ path, oid: B }], publishedPaths: [{ path, oid: B, mode: '100644' }] })).toBe(true)
    }
    for (const path of ['public/uploads/.hidden.png', 'public/uploads/../private.png', 'public/uploads/a\\b.png', 'public/uploads/a\u0000.png', 'public/uploads/photo.svg']) {
      expect(() => assertPublishedPaths({ expectedPaths: [{ path, oid: B }], publishedPaths: [{ path, oid: B, mode: '100644' }] })).toThrow()
    }
  })
  it('acknowledges B through verified current-main successor P without claiming merge M deployed', () => {
    const value = successorFixture(), result = assertBatchPublication(value)
    expect(result).toMatchObject({ mergeRevision: M, publishedRevision: P, sourceRevision: S, publicDigest: value.source.publicDigest, ciRunId: 123, productionPassed: true })
    expect(result.observedPublicDigest).not.toBe(result.publicDigest)
    expect(assertPublishedSuccessor({ mergeRevision: M, publishedRevision: M })).toEqual({ mergeRevision: M, publishedRevision: M, successor: false })
  })
  it('rejects forged successor ancestry, unrelated current refs and mismatched compare endpoints', () => {
    for (const mutate of [
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.currentMainRef.ref = 'refs/heads/content-review' },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.currentMainRef.object.sha = A },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.currentMainRef.url = 'https://api.github.com/repos/attacker/fork/git/refs/heads/main' },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.currentMainRef.object.type = 'tag' },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.comparison.url = `https://api.github.com/repos/attacker/fork/compare/${M}...${P}` },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.comparison.html_url = `https://github.com/${repository}/compare/${P}...${M}` },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.comparison.base_commit.sha = A },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.comparison.merge_base_commit.sha = A },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.comparison.status = 'diverged' },
      (value: ReturnType<typeof successorFixture>) => { value.descendantProof.comparison.ahead_by = 0 },
    ]) { const value = successorFixture(); mutate(value); expect(() => assertBatchPublication(value)).toThrow(/authenticated current-main descendant/) }
    const value = successorFixture()
    expect(() => assertBatchPublication({ ...value, descendantProof: undefined })).toThrow(/authenticated current-main descendant/)
  })
  it('requires preserved captured B blobs even when successor P has a successful build and identical public digest', () => {
    const value = successorFixture()
    value.publicationProof.content.manifest.pages[0].heading = 'Published'
    expect(captureManifest({ ...value.publicationProof.content.manifest, sourceRef: P }, P).publicDigest).toBe(value.source.publicDigest)
    expect(() => assertBatchPublication({ ...value, expectedPaths: undefined, publishedPaths: undefined })).toThrow(/exact captured editorial/)
    expect(() => assertBatchPublication({ ...value, publishedPaths: [{ ...value.publishedPaths[0], oid: A }] })).toThrow(/exact captured editorial/)
    expect(() => assertBatchPublication({ ...value, publishedPaths: [{ ...value.publishedPaths[0], oid: null }] })).toThrow(/exact captured editorial/)
  })
  it('binds successor acceptance to P CI, Cloudflare, live proof and the original protected normal merge', () => {
    for (const mutate of [
      (value: ReturnType<typeof successorFixture>) => { value.publicationRun.head_sha = M },
      (value: ReturnType<typeof successorFixture>) => { value.ciCheck.head_sha = M },
      (value: ReturnType<typeof successorFixture>) => { value.cloudflareCheck.head_sha = M },
      (value: ReturnType<typeof successorFixture>) => { value.publicationProof.finalIdentity.expectedCommit = M },
      (value: ReturnType<typeof successorFixture>) => { value.publicationProof.content.manifest.committedHead = M },
      (value: ReturnType<typeof successorFixture>) => { value.mergeCommit.parents[1].sha = A },
    ]) { const value = successorFixture(); mutate(value); expect(() => assertBatchPublication(value)).toThrow() }
  })
})
