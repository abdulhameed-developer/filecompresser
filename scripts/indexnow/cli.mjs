import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, appendFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildContentManifest } from '../content-parity.mjs'
import { configuredKeyAsset } from './config.mjs'
import { assertPublishedProof, snapshotFromManifest, seedLedger, validateLedger, createChangePlan, checkpointAttempt } from './core.mjs'
import { assertProductionContext, verifyLiveRevision, verifyPublishedKey, verifyDeletions, dispatchPrepared } from './transport.mjs'

const json = file => JSON.parse(readFileSync(file, 'utf8'))
function atomicJson(file, value) {
  writeFileSync(file + '.tmp', JSON.stringify(value, null, 2) + '\n')
  renameSync(file + '.tmp', file)
}
const output = (name, value) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`) }

export async function prepareNotification({ projectRoot = process.cwd(), directory, operation, expectedRevision, proof, priorLedger, baselineRef, environment = process.env, fetcher = fetch }) {
  assertProductionContext(environment, operation)
  assertPublishedProof(proof, expectedRevision)
  const key = configuredKeyAsset(projectRoot)?.key
  if (!key) throw new Error('No real IndexNow key is configured; nothing was submitted.')
  await verifyLiveRevision(expectedRevision, fetcher)
  await verifyPublishedKey(key, fetcher)
  const snapshot = async revision => snapshotFromManifest(await buildContentManifest({ projectRoot, sourceRef: revision }), revision)
  if (operation === 'seed') {
    if (environment.GITHUB_EVENT_NAME !== 'workflow_dispatch' || priorLedger) throw new Error('A baseline is seeded explicitly once by the owner; existing receipts are never overwritten.')
    if (!/^[a-f0-9]{40}$/.test(baselineRef ?? '')) throw new Error('Choose the full previously verified production baseline revision.')
    const ledger = seedLedger(await snapshot(baselineRef))
    atomicJson(path.join(directory, 'ledger.json'), ledger)
    atomicJson(path.join(directory, 'receipt.json'), { status: 'BASELINE_SEEDED_NO_NOTIFICATION', baselineRef, verifiedCurrentProduction: expectedRevision, urlCount: 0, requestCount: 0 })
    return { hasChanges: false, seeded: true }
  }
  if (!priorLedger) throw new Error('Persisted IndexNow baseline is missing. Owner must seed a verified baseline; historical URLs are never automatically resubmitted.')
  validateLedger(priorLedger)
  const plan = createChangePlan(priorLedger, await snapshot(expectedRevision))
  await verifyDeletions(plan, fetcher)
  atomicJson(path.join(directory, 'plan.json'), plan)
  atomicJson(path.join(directory, 'ledger.json'), checkpointAttempt(priorLedger, plan))
  atomicJson(path.join(directory, 'receipt.json'), { status: plan.changes.length ? 'PREPARED_NOT_YET_SUBMITTED' : plan.suppressed.length ? 'NO_NEW_URLS_PRIOR_RECEIPTS_RETAINED' : 'NO_SUBSTANTIVE_PUBLIC_CHANGES_NO_NOTIFICATION', planId: plan.id, verifiedCurrentProduction: expectedRevision, changes: plan.changes.map(change => ({ url: change.url, type: change.type })), suppressed: plan.suppressed, requestCount: 0 })
  return { hasChanges: plan.changes.length > 0, seeded: false }
}

export async function runIndexNowCli(command, environment = process.env) {
  const directory = path.resolve(environment.INDEXNOW_OUTPUT_DIRECTORY ?? '.qa-results/indexnow')
  if (/[\r\n]/.test(directory)) throw new Error('Invalid notification output directory.')
  if (command === 'prepare') {
    if (existsSync(directory)) throw new Error('Use a new notification evidence directory; prior attempts are never overwritten.')
    mkdirSync(directory, { recursive: true })
    const startedAt = new Date().toISOString()
    try {
      const result = await prepareNotification({ directory, operation: environment.INDEXNOW_OPERATION || 'notify', expectedRevision: environment.INDEXNOW_PUBLISHED_COMMIT, proof: json(environment.INDEXNOW_PUBLICATION_PROOF), priorLedger: environment.INDEXNOW_PRIOR_LEDGER ? json(environment.INDEXNOW_PRIOR_LEDGER) : undefined, baselineRef: environment.INDEXNOW_BASELINE_REF, environment })
      output('has_changes', String(result.hasChanges))
      output('seeded', String(result.seeded))
      output('directory', directory)
      console.log(result.hasChanges ? 'Changed canonical URLs prepared; a persisted checkpoint is still required before dispatch.' : 'No notification sent. Baseline/unchanged/previous receipt outcome recorded.')
      return 0
    } catch (error) {
      atomicJson(path.join(directory, 'prepare-failure.json'), { startedAt, finishedAt: new Date().toISOString(), status: 'FAILED_CLOSED_NO_POST', error: error instanceof Error ? error.message : 'Unknown preparation error', requestCount: 0 })
      throw error
    }
  }
  if (command !== 'dispatch') throw new Error('Use the prepare or dispatch command.')
  const plan = json(path.join(directory, 'plan.json')), checkpoint = json(path.join(directory, 'ledger.json'))
  const key = configuredKeyAsset()?.key
  const result = await dispatchPrepared({ checkpoint, plan, key, checkpointArtifactId: environment.INDEXNOW_CHECKPOINT_ARTIFACT_ID, environment })
  atomicJson(path.join(directory, 'ledger.json'), result.ledger)
  atomicJson(path.join(directory, 'receipt.json'), { ...result.receipt, finishedAt: new Date().toISOString() })
  console.log(`IndexNow outcome: ${result.receipt.status}; ${result.receipt.urlCount} canonical URLs. This is not search-index inclusion.`)
  return result.passed ? 0 : 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = await runIndexNowCli(process.argv[2]) }
  catch (error) { console.error(error instanceof Error ? error.message : 'Notification refused.'); process.exitCode = 1 }
}
