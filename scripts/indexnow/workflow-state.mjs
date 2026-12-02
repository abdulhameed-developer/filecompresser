import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, lstatSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateLedger } from './core.mjs'

const REPO = 'abdulhameed-developer/filecompresser'
const names = new Set(['indexnow-ledger-prepared', 'indexnow-ledger-final'])
const output = (name, value) => {
  if (/[\r\n]/.test(String(value))) throw new Error('Invalid workflow output.')
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`)
}
const gh = args => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 12000000 })
const api = endpoint => JSON.parse(gh(['api', endpoint]))

export function trustedPublicationRun(run, expectedSha) {
  return run?.event === 'push' && run.head_branch === 'main' && run.head_repository?.full_name === REPO && run.repository?.full_name === REPO &&
    run.path === '.github/workflows/ci.yml' && run.status === 'completed' && run.conclusion === 'success' && /^[a-f0-9]{40}$/.test(run.head_sha ?? '') && (!expectedSha || run.head_sha === expectedSha)
}

export function trustedLedgerRun(run) {
  return ['workflow_run', 'workflow_dispatch'].includes(run?.event) && run.head_branch === 'main' && run.head_repository?.full_name === REPO && run.repository?.full_name === REPO && run.path === '.github/workflows/indexnow.yml'
}

/** Artifact IDs are opaque: a final receipt can have a lower ID than its
 * checkpoint. Choose the newest trusted run first, then its latest receipt.
 * A final receipt wins a same-second tie only within that same run. */
export function selectLedgerArtifact(artifacts, runs) {
  const groups = new Map()
  for (const artifact of artifacts) {
    const run = runs.find(item => item.id === artifact.workflow_run?.id)
    if (!trustedLedgerRun(run)) continue
    if (!names.has(artifact.name) || artifact.expired || artifact.workflow_run?.head_branch !== 'main' ||
      artifact.workflow_run.head_sha !== run.head_sha || artifact.workflow_run.repository_id !== run.repository.id ||
      artifact.workflow_run.head_repository_id !== run.head_repository.id) throw new Error('Notification artifact does not match its trusted source run.')
    const runTime = Date.parse(run.created_at), artifactTime = Date.parse(artifact.created_at)
    if (!Number.isFinite(runTime) || !Number.isFinite(artifactTime)) throw new Error('Notification receipt chronology is unavailable.')
    if (!groups.has(run.id)) groups.set(run.id, { run, runTime, artifacts: [] })
    groups.get(run.id).artifacts.push({ artifact, artifactTime })
  }
  const ordered = [...groups.values()].sort((a, b) => {
    if (a.runTime !== b.runTime) return b.runTime - a.runTime
    if (!Number.isSafeInteger(a.run.run_number) || !Number.isSafeInteger(b.run.run_number) || a.run.run_number === b.run.run_number) throw new Error('Notification run chronology is ambiguous.')
    return b.run.run_number - a.run.run_number
  })
  if (!ordered.length) return undefined
  const newest = ordered[0]
  if (new Set(newest.artifacts.map(item => item.artifact.name)).size !== newest.artifacts.length) throw new Error('Multiple notification artifacts have the same receipt name.')
  newest.artifacts.sort((a, b) => b.artifactTime - a.artifactTime || Number(b.artifact.name === 'indexnow-ledger-final') - Number(a.artifact.name === 'indexnow-ledger-final'))
  return { run: newest.run, artifact: newest.artifacts[0].artifact }
}

export function loadWorkflowState(environment = process.env) {
  if (environment.GITHUB_REPOSITORY !== REPO || environment.GITHUB_REF !== 'refs/heads/main') throw new Error('Notification workflow is restricted to the original main branch.')
  const event = JSON.parse(readFileSync(environment.GITHUB_EVENT_PATH, 'utf8'))
  const manual = environment.GITHUB_EVENT_NAME === 'workflow_dispatch'
  const operation = manual ? event.inputs?.operation : 'notify'
  if (!['seed', 'notify'].includes(operation)) throw new Error('Choose seed or notify.')
  const runId = manual ? event.inputs?.publication_run_id : event.workflow_run?.id
  if (!/^\d+$/.test(String(runId ?? ''))) throw new Error('An actual successful publication CI run is required.')
  const expectedSha = manual ? event.inputs?.published_commit : event.workflow_run?.head_sha
  if (!/^[a-f0-9]{40}$/.test(expectedSha ?? '')) throw new Error('Use the full actual published commit.')
  const publication = api(`repos/${REPO}/actions/runs/${runId}`)
  if (!trustedPublicationRun(publication, expectedSha)) throw new Error('The source CI run is not an exact successful original-repository main publication.')
  const root = path.resolve(environment.INDEXNOW_STATE_DIRECTORY)
  if (existsSync(root)) throw new Error('Use a new workflow evidence directory.')
  mkdirSync(root, { recursive: true })
  const proofDirectory = path.join(root, 'publication')
  gh(['run', 'download', String(runId), '--repo', REPO, '--name', `publication-verification-${runId}`, '--dir', proofDirectory])
  const proof = path.join(proofDirectory, 'publication-verification.json')
  if (!lstatSync(proof).isFile() || lstatSync(proof).size > 10000000) throw new Error('Invalid publication artifact.')
  const candidates = []
  for (let page = 1; page <= 10; page++) {
    const result = api(`repos/${REPO}/actions/artifacts?per_page=100&page=${page}`)
    candidates.push(...result.artifacts.filter(artifact => names.has(artifact.name) && !artifact.expired && artifact.workflow_run?.head_branch === 'main' && artifact.workflow_run.head_repository_id === artifact.workflow_run.repository_id))
    if (result.artifacts.length < 100) break
  }
  const runs = [...new Set(candidates.map(artifact => artifact.workflow_run.id))].map(id => api(`repos/${REPO}/actions/runs/${id}`))
  const selected = selectLedgerArtifact(candidates, runs)
  let restored
  if (selected) {
    const { artifact, run } = selected
    const ledgerDirectory = path.join(root, 'prior-ledger')
    gh(['run', 'download', String(run.id), '--repo', REPO, '--name', artifact.name, '--dir', ledgerDirectory])
    const file = path.join(ledgerDirectory, 'ledger.json')
    if (!lstatSync(file).isFile() || lstatSync(file).size > 2000000) throw new Error('Invalid persisted notification ledger.')
    validateLedger(JSON.parse(readFileSync(file, 'utf8')))
    restored = { artifactId: artifact.id, runId: run.id, name: artifact.name, file }
  }
  // Canceled/failed runs' prepared receipts are intentionally retained. They
  // may represent an uncertain request and must not be skipped for a green run.
  const record = { operation, publishedCommit: expectedSha, publicationRunId: Number(runId), restored: restored ?? null, status: 'READ_ONLY_STATE_LOADED', submissionPerformed: false }
  writeFileSync(path.join(root, 'state-source.json'), JSON.stringify(record, null, 2) + '\n')
  output('operation', operation); output('published_commit', expectedSha); output('publication_proof', proof)
  output('prior_ledger', restored?.file ?? ''); output('baseline_ref', manual ? event.inputs?.baseline_ref ?? '' : '')
  return record
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(loadWorkflowState())) }
  catch (error) { console.error(error instanceof Error ? error.message : 'Workflow state refused.'); process.exitCode = 1 }
}
