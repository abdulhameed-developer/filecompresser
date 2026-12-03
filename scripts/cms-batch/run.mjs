import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { seedBatchState } from './core.mjs'
import { createGitStateStore } from './store.mjs'
import { prepareSourceBatch } from './source.mjs'
import { publishingCheck } from './publisher.mjs'
import { createPublishingGitHub } from './github.mjs'
import { collectBatchPublication } from './publication.mjs'
import { assertPublishedProof } from '../indexnow/core.mjs'
import { trustedPublicationRun } from '../indexnow/workflow-state.mjs'
import { captureManifest } from './core.mjs'
import { assertCloudflareProductionCheck } from './proof.mjs'
import { decodePublicationArtifact } from './publication.mjs'
import { waitForPublishedCommit } from '../verify-publication.mjs'

const REPOSITORY = 'abdulhameed-developer/filecompresser'
const fullSha = value => { if (!/^[a-f0-9]{40}$/.test(value ?? '')) throw new Error('Use a full immutable Git revision.'); return value }
const git = args => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 10000000 }).trim()
const gitBlob = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')

// Karachi has no DST. Bound the automatic slot to its even local hours at :17;
// a repeated/delayed schedule cannot publish two successful batches in a slot.
export function publishingWindow(date = new Date()) {
  const time = date.getTime()
  if (!Number.isFinite(time)) throw new Error('A valid publishing window timestamp is required.')
  return String(Math.floor((time + 5 * 3600000 - 17 * 60000) / 7200000))
}

/** A retained CI receipt proves publication at CI time. Recheck the actual
 * custom domain before acknowledging B, so a later rollback/propagation delay
 * cannot be mistaken for the intended release. No installation token is sent. */
export async function verifyLivePublication(result, fetcher = fetch) {
  if (result.outcome !== 'success') return result
  const identity = await waitForPublishedCommit({ expectedCommit: result.evidence?.publishedRevision, timeoutMs: 1, intervalMs: 1, maxAttempts: 1, fetcher })
  if (!identity.passed) return { ...result, outcome: 'pending', reason: 'The retained proof passed, but the custom domain does not currently confirm that exact source. Keep the successful watermark unchanged.', liveIdentity: identity }
  return { ...result, liveIdentity: identity }
}

/** Fixed GitHub origin and bounded responses; no content-supplied URL is ever
 * fetched with the installation token. Download redirects are official GitHub
 * artifact storage only and never receive the authorization header. */
export function createRequest(token, fetcher = fetch) {
  if (typeof token !== 'string' || !token || /[\s\u0000-\u001f\u007f]/.test(token)) throw new Error('A short-lived publishing App installation token is required.')
  async function bytes(response, maxBytes) {
    if (!response.ok) throw Object.assign(new Error(`GitHub returned HTTP ${response.status}.`), { status: response.status })
    if (Number(response.headers.get('content-length')) > maxBytes) throw new Error('GitHub response exceeds its bounded size.')
    const chunks = []; let size = 0
    for await (const chunk of response.body) {
      size += chunk.length
      if (size > maxBytes) throw new Error('GitHub response exceeds its bounded size.')
      chunks.push(chunk)
    }
    return Buffer.concat(chunks)
  }
  const headers = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' }
  const apiPath = value => {
    if (typeof value !== 'string' || !value.startsWith(`/repos/${REPOSITORY}/`) || /[\r\n\\]/.test(value)) throw new Error('GitHub request is outside the original repository.')
    const rawPath = value.split(/[?#]/, 1)[0]
    // GitHub's legitimate commit comparison is M...P. Reject traversal
    // segments/encoded paths, rather than every occurrence of two dots.
    if (rawPath.includes('%') || rawPath.split('/').some(part => part === '.' || part === '..')) throw new Error('GitHub request is outside the original repository.')
    const url = new URL(`https://api.github.com${value}`)
    let decoded
    try { decoded = decodeURIComponent(url.pathname) } catch { throw new Error('Invalid GitHub API path encoding.') }
    if (!url.pathname.startsWith(`/repos/${REPOSITORY}/`) || !decoded.startsWith(`/repos/${REPOSITORY}/`) || /[\u0000-\u001f\u007f\\]/.test(decoded) || url.pathname.includes('%') || decoded.split('/').some(part => part === '.' || part === '..') || url.hash) throw new Error('GitHub request is outside the original repository.')
    return url.href
  }
  async function request(method, endpoint, body) {
    const response = await fetcher(apiPath(endpoint), { method, headers, redirect: 'error', signal: AbortSignal.timeout(30000), ...(body ? { body: JSON.stringify(body) } : {}) })
    if (response.status === 204) return null
    return JSON.parse((await bytes(response, 16000000)).toString('utf8'))
  }
  async function downloadArtifact(endpoint, { maxBytes = 10000000 } = {}) {
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 10000000) throw new Error('Invalid artifact download byte limit.')
    const response = await fetcher(apiPath(endpoint), { headers, redirect: 'manual', signal: AbortSignal.timeout(30000) })
    if (response.status !== 302) return bytes(response, maxBytes)
    const target = new URL(response.headers.get('location'))
    if (target.protocol !== 'https:' || target.username || target.password || !['.blob.core.windows.net', '.githubusercontent.com', '.actions.githubusercontent.com'].some(suffix => target.hostname.endsWith(suffix))) throw new Error('Artifact redirect is not trusted GitHub storage.')
    return bytes(await fetcher(target, { redirect: 'error', signal: AbortSignal.timeout(30000) }), maxBytes)
  }
  return { request, downloadArtifact }
}

export async function runPublishing(environment = process.env) {
  if (environment.CMS_BATCH_ENABLED !== 'true' || environment.GITHUB_REPOSITORY !== REPOSITORY || environment.GITHUB_REF !== 'refs/heads/main' || !['schedule', 'workflow_dispatch', 'workflow_run'].includes(environment.GITHUB_EVENT_NAME)) throw new Error('Publishing is disabled or is not running from the trusted original main workflow.')
  const checkout = fullSha(git(['rev-parse', 'HEAD']))
  if (checkout !== fullSha(environment.GITHUB_SHA)) throw new Error('The publisher must execute the exact trusted workflow checkout.')
  const event = JSON.parse(readFileSync(environment.GITHUB_EVENT_PATH, 'utf8'))
  if (environment.GITHUB_EVENT_NAME === 'workflow_run' && (event.workflow_run?.head_repository?.full_name !== REPOSITORY || event.workflow_run.path !== '.github/workflows/ci.yml' || event.workflow_run.status !== 'completed')) throw new Error('Untrusted CI completion event.')
  const operation = environment.GITHUB_EVENT_NAME === 'workflow_dispatch' ? event.inputs?.operation ?? 'check' : 'check'
  if (!['check', 'seed'].includes(operation)) throw new Error('Unsupported publishing operation.')
  const { request, downloadArtifact } = createRequest(environment.CMS_BATCH_APP_TOKEN)
  const api = endpoint => request('GET', `/repos/${REPOSITORY}/${endpoint}`)
  const store = createGitStateStore({ request })
  const github = createPublishingGitHub({ request })
  const fetchRevision = revision => {
    fullSha(revision)
    try { git(['cat-file', '-e', `${revision}^{commit}`]) }
    catch { git(['fetch', '--no-tags', 'https://github.com/abdulhameed-developer/filecompresser.git', revision]) }
    return revision
  }
  const observe = async () => {
    const main = await api('git/ref/heads/main'), source = await api('git/ref/heads/content-review')
    const mainRevision = fetchRevision(main.object?.sha), sourceRevision = fetchRevision(source.object?.sha)
    if (checkout !== mainRevision) throw new Error('Main changed after this trusted workflow began. Retry from the latest main; do not evaluate new content with an outdated mapper.')
    return { mainRevision, sourceRevision }
  }
  const prepare = args => {
    for (const revision of [args.watermarkRevision, args.sourceRevision, args.mainRevision]) fetchRevision(revision)
    return prepareSourceBatch({ repoRoot: process.cwd(), ...args })
  }
  if (operation === 'seed') {
    if (await store.read()) throw new Error('Publishing is already seeded; never replace its successful history.')
    const { mainRevision, sourceRevision } = await observe()
    const baseline = fetchRevision(fullSha(event.inputs?.baseline_authoring_revision))
    git(['merge-base', '--is-ancestor', baseline, sourceRevision])
    git(['merge-base', '--is-ancestor', baseline, mainRevision])
    if (!/^\d+$/.test(event.inputs?.publication_run_id ?? '')) throw new Error('The exact successful production CI run is required for initial seeding.')
    const run = await api(`actions/runs/${event.inputs.publication_run_id}`)
    if (!trustedPublicationRun(run, mainRevision)) throw new Error('Initial baseline requires actual current successful main publication.')
    const artifacts = await api(`actions/runs/${run.id}/artifacts?per_page=100`)
    const matches = artifacts.artifacts.filter(a => !a.expired && a.name === `publication-verification-${run.id}`)
    if (matches.length !== 1) throw new Error('One authenticated publication receipt is required.')
    const artifact = matches[0]
    if (artifact.workflow_run?.id !== run.id || artifact.workflow_run.head_branch !== 'main' || artifact.workflow_run.head_sha !== mainRevision || artifact.workflow_run.repository_id !== run.repository.id || artifact.workflow_run.head_repository_id !== run.head_repository.id || !Number.isSafeInteger(artifact.size_in_bytes) || artifact.size_in_bytes < 1 || artifact.size_in_bytes > 10000000) throw new Error('Initial publication artifact differs from its authenticated main CI source.')
    const proof = decodePublicationArtifact(await downloadArtifact(`/repos/${REPOSITORY}/actions/artifacts/${matches[0].id}/zip`))
    assertPublishedProof(proof, mainRevision)
    const baselinePrepared = await prepare({ watermarkRevision: baseline, sourceRevision: baseline, mainRevision })
    const capture = { sourceRevision: baseline, publicDigest: captureManifest({ ...proof.content.manifest, sourceRef: mainRevision }, mainRevision).publicDigest }
    if (capture.publicDigest !== baselinePrepared.mainCapture.publicDigest) throw new Error('Verified publication and the trusted baseline public source differ.')
    const checks = await api(`commits/${mainRevision}/check-runs?filter=all&per_page=100`)
    const cloudflare = checks.check_runs.flatMap(check => { try { return [assertCloudflareProductionCheck({ check, expectedRevision: mainRevision })] } catch { return [] } })
    if (!cloudflare.length) throw new Error('Current production Cloudflare deployment must be independently identified.')
    const record = { status: 'PUBLISHED', kind: 'EXPLICIT_VERIFIED_INITIAL_BASELINE', timestamp: new Date().toISOString(), mainRevision, authoringRevision: sourceRevision, publishedSourceRevision: baseline, ciRunId: run.id, cloudflareDeploymentId: cloudflare[0].deploymentId }
    await store.seed({ state: { core: seedBatchState(capture), pending: null, lastPublication: record }, record })
    return record
  }
  return publishingCheck({ store, ports: { ...github, observe, prepare, expectedPaths: prepared => prepared.changes.map(change => ({ path: change.path, oid: change.content === null ? null : gitBlob(Buffer.from(change.content, 'base64')) })), publication: async pending => verifyLivePublication(await collectBatchPublication({ request, downloadArtifact, pending })) }, allowNewBatch: environment.GITHUB_EVENT_NAME !== 'workflow_run', allowMerge: environment.CMS_BATCH_AUTOMERGE_ENABLED === 'true', scheduledWindow: environment.GITHUB_EVENT_NAME === 'schedule' ? publishingWindow() : null, runId: `${environment.GITHUB_RUN_ID}-${environment.GITHUB_RUN_ATTEMPT}` })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let result
  try { result = await runPublishing(); console.log(`${result.status}: ${result.reason ?? result.kind ?? 'Captured publishing transition recorded.'}`); if (['VALIDATION_FAILED', 'DEPLOYMENT_FAILED', 'RETRY_PENDING'].includes(result.status) && result.deferred !== true) process.exitCode = 1 }
  catch (error) { result = { status: 'RETRY_PENDING', timestamp: new Date().toISOString(), error: error.message }; console.error(error.message); process.exitCode = 1 }
  finally {
    const root = '.qa-results/cms-publishing'; mkdirSync(root, { recursive: true })
    writeFileSync(path.join(root, 'check.json'), JSON.stringify(result, null, 2) + '\n')
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### CMS publishing: ${result.status}\n\n\`\`\`json\n${JSON.stringify(result, null, 2)}\n\`\`\`\n`)
  }
}
