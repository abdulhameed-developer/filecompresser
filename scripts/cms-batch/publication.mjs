import { unzipSync } from 'fflate'
import { assertBatchPublication, assertCloudflareProductionCheck, assertPublishedPaths, assertRequiredCiCheck, assertPublishedSuccessor } from './proof.mjs'

const REPOSITORY = 'abdulhameed-developer/filecompresser'
const REPOSITORY_ID = 1402802401
const PREFIX = `/repos/${REPOSITORY}`
const LIMIT = 10_000_000
const revision = value => { if (!/^[a-f0-9]{40}$/.test(value ?? '')) throw new Error('A full captured publication revision is required.'); return value }
const positiveId = value => { if (!Number.isSafeInteger(value) || value < 1) throw new Error('An exact publication provider/run ID is required.'); return value }

/** Decode in memory only. Filter before inflation to bound decompressed bytes;
 * no archive path, symlink or script is ever written to a filesystem. */
export function decodePublicationArtifact(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > LIMIT) throw new Error('Publication archive is not bounded binary data.')
  let count = 0
  const files = unzipSync(bytes, { filter(file) {
    if (++count !== 1 || file.name !== 'publication-verification.json' || !Number.isSafeInteger(file.originalSize) || file.originalSize < 1 || file.originalSize > LIMIT) throw new Error('Publication archive must contain one bounded verification JSON file.')
    return true
  } })
  const file = files['publication-verification.json']
  if (count !== 1 || !file || file.byteLength > LIMIT) throw new Error('Publication verification JSON is missing or oversized.')
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(file)) }
  catch { throw new Error('Publication verification JSON is not valid UTF-8 JSON.') }
}

async function pages(request, endpoint, key) {
  const items = []
  for (let page = 1; page <= 10; page++) {
    const result = await request('GET', `${PREFIX}${endpoint}${endpoint.includes('?') ? '&' : '?'}per_page=100&page=${page}`)
    if (!Array.isArray(result?.[key]) || result[key].length > 100 || result.total_count > 1000) throw new Error('Publication provider inventory is incomplete or exceeds its safety bound.')
    items.push(...result[key])
    if (result[key].length < 100) return items
  }
  throw new Error('Publication provider inventory exceeds its pagination bound.')
}

/** Select by authenticated attempt chronology, never by a proof's outcome or
 * API ordering. Earlier failed receipts remain retained as recovery evidence. */
export function selectPublicationArtifact(artifacts, run) {
  if (!Array.isArray(artifacts) || artifacts.length > 1000 || run?.status !== 'completed' || run.conclusion !== 'success') throw new Error('A bounded inventory and successful publication run are required.')
  positiveId(run.id)
  const attempt = run.run_attempt ?? 1
  if (!Number.isSafeInteger(attempt) || attempt < 1) throw new Error('Invalid publication attempt identity.')
  const named = artifacts.filter(artifact => artifact.name === `publication-verification-${run.id}`)
  for (const artifact of named) {
    positiveId(artifact.id)
    if (artifact.workflow_run?.id !== run.id || artifact.workflow_run.head_branch !== 'main' || artifact.workflow_run.head_sha !== run.head_sha || artifact.workflow_run.repository_id !== REPOSITORY_ID || artifact.workflow_run.head_repository_id !== REPOSITORY_ID) throw new Error('Publication artifact differs from its authenticated main CI source.')
  }
  let candidates = named
  if (attempt > 1) {
    const start = Date.parse(run.run_started_at), created = Date.parse(run.created_at), end = Date.parse(run.updated_at)
    if (![start, created, end].every(Number.isFinite) || created > start || start > end) throw new Error('Publication retry chronology is unavailable or inconsistent.')
    if (named.some(artifact => !Number.isFinite(Date.parse(artifact.created_at)))) throw new Error('Publication artifact chronology is unavailable.')
    candidates = named.filter(artifact => Date.parse(artifact.created_at) >= start && Date.parse(artifact.created_at) <= end + 1000)
  }
  if (candidates.length !== 1) throw new Error('An unambiguous retained publication verification artifact is required for the current attempt.')
  const artifact = candidates[0]
  if (artifact.expired !== false || !Number.isSafeInteger(artifact.size_in_bytes) || artifact.size_in_bytes < 1 || artifact.size_in_bytes > LIMIT) throw new Error('Publication artifact is expired or exceeds its safety bound.')
  return artifact
}

export function assertPublicationAttemptProof(proof, artifact, run) {
  if ((run.run_attempt ?? 1) === 1) return
  const start = Date.parse(proof?.startedAt), end = Date.parse(proof?.finishedAt)
  // Provider artifact timestamps have second precision; proof timestamps have
  // millisecond precision. Only the upper upload boundary gets that tolerance.
  if (![start, end].every(Number.isFinite) || start < Date.parse(run.run_started_at) || end < start || end > Date.parse(artifact.created_at) + 1000 || end > Date.parse(run.updated_at) + 1000) throw new Error('Publication proof does not belong to the current CI attempt.')
}

function latestRun(runs, expectedRevision) {
  const matching = runs.filter(run => run.event === 'push' && run.head_branch === 'main' && run.head_sha === expectedRevision &&
    run.path === '.github/workflows/ci.yml' && run.repository?.id === REPOSITORY_ID && run.head_repository?.id === REPOSITORY_ID &&
    run.repository?.full_name === REPOSITORY && run.head_repository?.full_name === REPOSITORY)
  if (!matching.length) return null
  for (const run of matching) { positiveId(run.id); if (!Number.isFinite(Date.parse(run.created_at))) throw new Error('Publication CI chronology is unavailable.') }
  matching.sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at) || (right.run_attempt ?? 1) - (left.run_attempt ?? 1))
  if (matching[1] && matching[0].id !== matching[1].id && Date.parse(matching[0].created_at) === Date.parse(matching[1].created_at)) throw new Error('Publication CI chronology is ambiguous.')
  return matching[0]
}

/** Read-only authenticated evidence collector. request is a repository-scoped
 * REST JSON adapter. downloadArtifact(derivedApiPath,{maxBytes}) must bound its
 * authenticated binary response before buffering and retain TLS verification.
 * Never supply records from PR text, issue comments or authoring content. */
export async function collectBatchPublication({ request, downloadArtifact, pending }) {
  let ciRunId = null, cloudflareDeploymentId = null, publishedRevision = null
  const result = (outcome, reason, extra = {}) => ({ outcome, reason, ciRunId, cloudflareDeploymentId, mergeRevision: pending?.mergeRevision ?? null, publishedRevision, ...extra })
  try {
    if (typeof request !== 'function' || typeof downloadArtifact !== 'function') throw new Error('Authenticated read-only publication adapters are required.')
    positiveId(pending?.prNumber)
    revision(pending.candidateRevision); revision(pending.mergeBase); revision(pending.sourceRevision)
    if (!pending.mergeRevision) return result('pending', 'The protected batch PR has not recorded a production merge yet.')
    revision(pending.mergeRevision)
    const expectedPaths = pending.expectedPaths
    assertPublishedPaths({ expectedPaths, publishedPaths: expectedPaths?.map(item => ({ ...item, ...(item.oid === null ? {} : { mode: '100644' }) })) })
    const pr = await request('GET', `${PREFIX}/pulls/${pending.prNumber}`)
    if (pr.head?.sha !== pending.candidateRevision || pr.head?.ref !== pending.branch || pr.head?.repo?.full_name !== REPOSITORY || pr.base?.repo?.full_name !== REPOSITORY || pr.base?.ref !== 'main') throw new Error('The publication PR differs from its frozen original-repository candidate.')
    if (!pr.merged) return result('pending', 'The exact protected PR is not merged.')
    if (pr.merge_commit_sha !== pending.mergeRevision) throw new Error('The retained merge revision differs from the actual protected PR merge.')
    const mergeCommit = await request('GET', `${PREFIX}/git/commits/${pending.mergeRevision}`)
    if (mergeCommit.sha !== pending.mergeRevision || mergeCommit.parents?.length !== 2 || mergeCommit.parents[0]?.sha !== pending.mergeBase || mergeCommit.parents[1]?.sha !== pending.candidateRevision) throw new Error('The publication is not the retained normal two-parent PR merge.')
    // A normal application release can supersede/cancel M's publication run.
    // Only the actual protected main head P may recover that batch; authenticate
    // M→P ancestry and prove every captured editorial blob at P before success.
    const mainRef = await request('GET', `${PREFIX}/git/ref/heads/main`)
    if (mainRef.ref !== 'refs/heads/main' || mainRef.object?.type !== 'commit') throw new Error('Cannot authenticate the current production main reference.')
    publishedRevision = revision(mainRef.object.sha)
    let descendantProof
    let publishedCommit = mergeCommit
    if (publishedRevision !== pending.mergeRevision) {
      descendantProof = { currentMainRef: mainRef, comparison: await request('GET', `${PREFIX}/compare/${pending.mergeRevision}...${publishedRevision}`) }
      assertPublishedSuccessor({ mergeRevision: pending.mergeRevision, publishedRevision, descendantProof })
      publishedCommit = await request('GET', `${PREFIX}/git/commits/${publishedRevision}`)
      if (publishedCommit.sha !== publishedRevision) throw new Error('The published successor Git tree differs from current main.')
    }
    const runs = await pages(request, `/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${publishedRevision}`, 'workflow_runs')
    const publicationRun = latestRun(runs, publishedRevision)
    if (!publicationRun) return result('pending', 'The exact main-push production CI run has not appeared.')
    ciRunId = publicationRun.id
    if (publicationRun.status !== 'completed') return result('pending', 'The exact main-push CI and live publication verification are still running.')
    if (publicationRun.conclusion !== 'success') return result('failed', 'The exact main-push CI or live publication verification did not pass.')
    const checks = await pages(request, `/commits/${publishedRevision}/check-runs?filter=all`, 'check_runs')
    const ciChecks = checks.filter(check => { try { assertRequiredCiCheck({ check, expectedRevision: publishedRevision, expectedRunId: ciRunId }); return check.check_suite?.id === publicationRun.check_suite_id } catch { return false } })
    if (!ciChecks.length) throw new Error('The successful CI run has no matching required GitHub Actions check.')
    const productionChecks = checks.filter(check => { try { assertCloudflareProductionCheck({ check, expectedRevision: publishedRevision }); return true } catch { return false } })
    if (!productionChecks.length) return result('pending', 'A successful exact Cloudflare production deployment is not yet authenticated; previews do not count.')
    // Every accepted member is an independently identified production build of
    // this exact merge. Later same-SHA authoring previews cannot replace it.
    const cloudflareCheck = productionChecks[0]
    cloudflareDeploymentId = assertCloudflareProductionCheck({ check: cloudflareCheck, expectedRevision: publishedRevision }).deploymentId
    const artifacts = await pages(request, `/actions/runs/${ciRunId}/artifacts`, 'artifacts')
    const artifact = selectPublicationArtifact(artifacts, publicationRun)
    positiveId(artifact.id)
    if (artifact.expired !== false || !Number.isSafeInteger(artifact.size_in_bytes) || artifact.size_in_bytes < 1 || artifact.size_in_bytes > LIMIT ||
      artifact.workflow_run?.id !== ciRunId || artifact.workflow_run.head_branch !== 'main' || artifact.workflow_run.head_sha !== publishedRevision ||
      artifact.workflow_run.repository_id !== REPOSITORY_ID || artifact.workflow_run.head_repository_id !== REPOSITORY_ID) throw new Error('Publication artifact differs from the authenticated successful original main CI run.')
    const archive = await downloadArtifact(`${PREFIX}/actions/artifacts/${artifact.id}/zip`, { maxBytes: LIMIT })
    const publicationProof = decodePublicationArtifact(archive)
    assertPublicationAttemptProof(publicationProof, artifact, publicationRun)
    const tree = await request('GET', `${PREFIX}/git/trees/${revision(publishedCommit.tree?.sha)}?recursive=1`)
    if (tree.sha !== publishedCommit.tree.sha || tree.truncated !== false || !Array.isArray(tree.tree)) throw new Error('Cannot inspect the complete immutable published Git tree.')
    const publishedPaths = expectedPaths.map(item => {
      const matches = tree.tree.filter(entry => entry.path === item.path)
      if (matches.length > 1) throw new Error('The published Git tree has duplicate path evidence.')
      const entry = matches[0]
      return entry ? { path: item.path, oid: revision(entry.sha), mode: entry.type === 'blob' ? entry.mode : 'invalid' } : { path: item.path, oid: null }
    })
    const evidence = assertBatchPublication({
      pr, expectedHead: pending.candidateRevision, expectedBranch: pending.branch, expectedBase: pending.mergeBase,
      mergeCommit, publishedRevision, descendantProof, publicationRun, publicationProof, ciCheck: ciChecks[0], cloudflareCheck,
      source: { sourceRevision: pending.sourceRevision, publicDigest: pending.publicDigest }, expectedPaths, publishedPaths,
    })
    const finalMain = await request('GET', `${PREFIX}/git/ref/heads/main`)
    if (finalMain.ref !== 'refs/heads/main' || finalMain.object?.type !== 'commit' || finalMain.object.sha !== publishedRevision) return result('pending', 'Main advanced during publication verification; its successor must be checked before acknowledging this batch.')
    return result('success', 'The protected batch merge, current main ancestry, exact main CI, public content, editorial blobs and Cloudflare production deployment are verified.', { evidence, artifactId: artifact.id })
  } catch (error) {
    if (error.status === 429 || error.status >= 500 || error.name === 'AbortError' || error.code === 'ETIMEDOUT') return result('pending', 'Publication provider retrieval is unavailable; its outcome remains unconfirmed.', { error: error.message })
    return result('failed', 'Publication evidence is missing, invalid or inconsistent; the successful watermark must remain unchanged.', { error: error.message })
  }
}
