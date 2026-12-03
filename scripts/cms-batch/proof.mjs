import { assertPublishedProof } from '../indexnow/core.mjs'
import { trustedPublicationRun } from '../indexnow/workflow-state.mjs'
import { captureManifest } from './core.mjs'
import { safeEditorialImagePath } from '../../lib/editorial-constraints.mjs'

const REPOSITORY = 'abdulhameed-developer/filecompresser'
const REPOSITORY_ID = 1402802401
const ACCOUNT = '708c1ba74477f0b298e759aa29cb2b8b'
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
const revision = value => { if (!/^[a-f0-9]{40}$/.test(value ?? '')) throw new Error('Full immutable publication revisions are required.'); return value }
const positiveId = value => { if (!Number.isSafeInteger(value) || value < 1) throw new Error('An exact provider/run identity is required.'); return value }
const editorialPath = value => {
  if (typeof value !== 'string') return false
  if (/^content\/(?:home|tools|pages|posts|settings|redirects)\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(value)) return true
  if (!value.startsWith('public/uploads/')) return false
  try {
    // Git paths contain decoded filenames. Encode each segment before using
    // the shared CMS reader policy, retaining supported spaces and Unicode.
    const local = value.slice('public'.length)
    const encoded = local.split('/').map(segment => encodeURIComponent(segment)).join('/')
    return decodeURIComponent(safeEditorialImagePath(encoded)) === local
  } catch { return false }
}

function exactPr({ pr, expectedHead, expectedBranch, expectedBase }) {
  revision(expectedHead); revision(expectedBase)
  if (typeof expectedBranch !== 'string' || expectedBranch === 'main' || !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,119}$/.test(expectedBranch) || expectedBranch.includes('..')) throw new Error('An explicit safe batch PR branch is required.')
  positiveId(pr?.number)
  if (pr.head?.repo?.full_name !== REPOSITORY || pr.base?.repo?.full_name !== REPOSITORY || pr.base?.ref !== 'main' ||
      pr.head?.ref !== expectedBranch || pr.head?.sha !== expectedHead || pr.base?.sha !== expectedBase) throw new Error('The batch PR differs from its exact retained original-repository snapshot.')
  return { prNumber: pr.number, headRevision: expectedHead, baseRevision: expectedBase }
}

/** Read-only predicates, not an authorization mechanism. Callers must retrieve
 * these records directly from authenticated provider APIs, never PR files or
 * issue comments. GitHub's normal merge operation remains the final gate. */
export function assertProtectedBatchPr(input) {
  const identity = exactPr(input), { pr } = input
  if (pr.state !== 'open' || pr.merged !== false || pr.draft !== false || pr.mergeable !== true || pr.mergeable_state !== 'clean') throw new Error('The protected batch PR is not currently ready for a normal merge.')
  return identity
}

export function assertRequiredCiCheck({ check, expectedRevision, expectedRunId }) {
  revision(expectedRevision)
  if (check?.name !== 'check' || check.app?.id !== 15368 || check.app?.slug !== 'github-actions' ||
      check.status !== 'completed' || check.conclusion !== 'success' || check.head_sha !== expectedRevision) throw new Error('The exact required GitHub Actions check has not passed.')
  positiveId(check.id)
  const url = new URL(check.details_url)
  const match = /^\/abdulhameed-developer\/filecompresser\/actions\/runs\/(\d+)\/job\/\d+$/.exec(url.pathname)
  if (url.origin !== 'https://github.com' || url.username || url.password || url.search || url.hash || !match) throw new Error('Required CI details do not identify the original workflow run.')
  const runId = positiveId(Number(match[1]))
  if (expectedRunId !== undefined && runId !== positiveId(expectedRunId)) throw new Error('The required check belongs to another CI run.')
  return { checkId: check.id, revision: expectedRevision, runId }
}

export function assertCloudflareProductionCheck({ check, expectedRevision }) {
  revision(expectedRevision)
  if (check?.name !== 'Cloudflare Pages' || check.app?.id !== 85455 || check.app?.slug !== 'cloudflare-workers-and-pages' ||
      check.status !== 'completed' || check.conclusion !== 'success' || check.head_sha !== expectedRevision || !UUID.test(check.external_id ?? '')) throw new Error('An exact successful Cloudflare provider check is required.')
  positiveId(check.id)
  const deploymentId = check.external_id
  const url = new URL(check.details_url)
  const target = `/${ACCOUNT}/pages/view/filecompresser/${deploymentId}`
  if (url.origin !== 'https://dash.cloudflare.com' || url.username || url.password || url.hash || url.pathname !== '/' ||
      [...url.searchParams.keys()].length !== 1 || url.searchParams.get('to') !== target) throw new Error('Cloudflare evidence refers to another project, account or deployment.')
  const summary = check.output?.summary
  // Cloudflare's actual integration distinguishes previews with this extra
  // row. Read all check runs (filter=all): a later review build can share the
  // production SHA and replace the default latest context.
  if (typeof summary !== 'string' || summary.length > 20000 || /Branch\s+Preview\s+URL|content-review/i.test(summary)) throw new Error('A branch preview is not a production deployment.')
  const deploymentOrigin = `https://${deploymentId.slice(0, 8)}.filecompresser.pages.dev`
  const links = [...summary.matchAll(/\bhref\s*=\s*(['"])(.*?)\1/gi)].map(match => match[2])
  if (!/Preview\s+URL:/.test(summary) || !links.includes(deploymentOrigin)) throw new Error('Cloudflare did not identify the exact successful deployment URL.')
  return { checkId: check.id, deploymentId, deploymentOrigin }
}

/** The collector reads these exact paths from the authenticated published Git
 * tree. This permits a legitimate later application release to alter code or
 * other main content while preserving every captured B editorial blob. */
export function assertPublishedPaths({ expectedPaths, publishedPaths }) {
  if (!Array.isArray(expectedPaths) || expectedPaths.length < 1 || expectedPaths.length > 10000 || !Array.isArray(publishedPaths) || publishedPaths.length !== expectedPaths.length) throw new Error('A nonempty exact captured editorial path inventory is required.')
  const seen = new Set()
  for (const item of expectedPaths) {
    if (!editorialPath(item?.path) || seen.has(item.path) || item.oid !== null && !/^[a-f0-9]{40}$/.test(item.oid ?? '')) throw new Error('Invalid or duplicate captured editorial path evidence.')
    seen.add(item.path)
    const actual = publishedPaths.filter(entry => entry?.path === item.path)
    if (actual.length !== 1 || actual[0].oid !== item.oid || item.oid !== null && actual[0].mode !== '100644') throw new Error('Production does not contain the exact captured editorial blobs.')
  }
  return true
}

/** @typedef {{currentMainRef: {ref: string, url: string, object: {type: string, sha: string}}, comparison: {url: string, html_url: string, status: string, ahead_by: number, base_commit: {sha: string}, merge_base_commit: {sha: string}}}} PublishedDescendantProof */

/** A later application release may cancel M's main CI before acceptance. It
 * can acknowledge B only after an authenticated current-main descendant P has
 * its own successful production evidence and exact captured editorial blobs.
 * The collector must reread main after accepting the evidence to detect Q. */
export function assertPublishedSuccessor({ mergeRevision, publishedRevision,
  descendantProof = /** @type {PublishedDescendantProof | undefined} */ (undefined),
}) {
  revision(mergeRevision); revision(publishedRevision)
  if (mergeRevision === publishedRevision) return { mergeRevision, publishedRevision, successor: false }
  const current = descendantProof?.currentMainRef, comparison = descendantProof?.comparison
  if (current?.ref !== 'refs/heads/main' || current.url !== `https://api.github.com/repos/${REPOSITORY}/git/refs/heads/main` || current.object?.type !== 'commit' || current.object.sha !== publishedRevision ||
      comparison?.url !== `https://api.github.com/repos/${REPOSITORY}/compare/${mergeRevision}...${publishedRevision}` || comparison.html_url !== `https://github.com/${REPOSITORY}/compare/${mergeRevision}...${publishedRevision}` ||
      comparison.base_commit?.sha !== mergeRevision || comparison.merge_base_commit?.sha !== mergeRevision || comparison.status !== 'ahead' || !Number.isSafeInteger(comparison.ahead_by) || comparison.ahead_by < 1) throw new Error('The published successor is not an authenticated current-main descendant of the protected batch merge.')
  return { mergeRevision, publishedRevision, successor: true }
}

/** A Cloudflare check alone is never enough. Publication requires the normal
 * two-parent merge, exact main push CI, its authenticated complete live-content
 * artifact, and a successful non-branch-preview Cloudflare provider record.
 * Missing, failed or ambiguous evidence throws, leaving the watermark pending. */
export function assertBatchPublication({ pr, expectedHead, expectedBranch, expectedBase, mergeCommit, publicationRun, publicationProof, ciCheck, cloudflareCheck, source,
  expectedPaths = /** @type {Array<{ path: string, oid: string | null }> | undefined} */ (undefined),
  publishedPaths = /** @type {Array<{ path: string, oid: string | null, mode?: string }> | undefined} */ (undefined),
  publishedRevision: requestedPublishedRevision = /** @type {string | undefined} */ (undefined),
  descendantProof = /** @type {PublishedDescendantProof | undefined} */ (undefined),
}) {
  const identity = exactPr({ pr, expectedHead, expectedBranch, expectedBase })
  const mergeRevision = revision(pr.merge_commit_sha)
  if (pr.state !== 'closed' || pr.merged !== true || !pr.merged_at || mergeCommit?.sha !== mergeRevision ||
      !Array.isArray(mergeCommit.parents) || mergeCommit.parents.length !== 2 || mergeCommit.parents[0]?.sha !== expectedBase || mergeCommit.parents[1]?.sha !== expectedHead) throw new Error('A genuine normal protected PR merge with the retained parents is required.')
  const publishedRevision = requestedPublishedRevision === undefined ? mergeRevision : revision(requestedPublishedRevision)
  const { successor } = assertPublishedSuccessor({ mergeRevision, publishedRevision, descendantProof })
  if (successor && (expectedPaths === undefined || publishedPaths === undefined)) throw new Error('A successor publication requires exact captured editorial blob evidence.')
  if (!trustedPublicationRun(publicationRun, publishedRevision) || publicationRun.repository?.id !== REPOSITORY_ID || publicationRun.head_repository?.id !== REPOSITORY_ID) throw new Error('Publication CI is not the exact successful original main push run.')
  positiveId(publicationRun.id)
  const ci = assertRequiredCiCheck({ check: ciCheck, expectedRevision: publishedRevision, expectedRunId: publicationRun.id })
  if (ciCheck.check_suite?.id !== publicationRun.check_suite_id || !Number.isSafeInteger(publicationRun.check_suite_id)) throw new Error('Publication check suite differs from its authenticated main CI run.')
  assertPublishedProof(publicationProof, publishedRevision)
  const cloudflare = assertCloudflareProductionCheck({ check: cloudflareCheck, expectedRevision: publishedRevision })
  // The authenticated CI artifact verifies WORKING_TREE equals committed HEAD;
  // only after those checks may its full manifest be pinned for comparison.
  const published = captureManifest({ ...publicationProof.content.manifest, sourceRef: publishedRevision }, publishedRevision)
  revision(source?.sourceRevision)
  if (!/^[a-f0-9]{64}$/.test(source.publicDigest ?? '')) throw new Error('The captured batch public fingerprint is invalid.')
  if (expectedPaths !== undefined || publishedPaths !== undefined) assertPublishedPaths({ expectedPaths, publishedPaths })
  else if (source.publicDigest !== published.publicDigest) throw new Error('The actual production content differs from the captured authoring batch.')
  return {
    ...identity, sourceRevision: source.sourceRevision, publicDigest: source.publicDigest, observedPublicDigest: published.publicDigest, mergeRevision, publishedRevision,
    ciPassed: true, productionPassed: true, protectedPrMerged: true,
    ciRunId: publicationRun.id, ciCheckId: ci.checkId,
    cloudflareDeploymentId: cloudflare.deploymentId, cloudflareCheckId: cloudflare.checkId,
  }
}
