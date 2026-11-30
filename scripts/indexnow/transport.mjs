import { INDEXNOW_ENDPOINT, INDEXNOW_ORIGIN, validateProtocolKey, submissionBody, finishAttempt, assertPreparedPlan } from './core.mjs'

async function boundedText(response, limit) {
  if (!response.body) return ''
  const reader = response.body.getReader(), chunks = []
  let size = 0
  try {
    for (;;) {
      const next = await reader.read()
      if (next.done) break
      size += next.value.byteLength
      if (size > limit) throw new Error('Notification verification response exceeded its size limit.')
      chunks.push(Buffer.from(next.value))
    }
  } finally { await reader.cancel().catch(() => {}) }
  return Buffer.concat(chunks).toString('utf8')
}

export function assertProductionContext(environment, operation) {
  if (environment.GITHUB_REPOSITORY !== 'abdulhameed-developer/filecompresser' || environment.GITHUB_REF !== 'refs/heads/main' || !['workflow_run', 'workflow_dispatch'].includes(environment.GITHUB_EVENT_NAME)) throw new Error('IndexNow only runs from the trusted main-branch publication workflow, never a PR or preview.')
  if (operation !== 'seed' && environment.INDEXNOW_ENABLED !== 'true') throw new Error('IndexNow is disabled. Publish and verify the protocol key before owner activation.')
}

export async function verifyLiveRevision(revision, fetcher = fetch) {
  const response = await fetcher(`${INDEXNOW_ORIGIN}/release.json`, { redirect: 'error', signal: AbortSignal.timeout(10000) })
  if (response.status !== 200 || JSON.parse(await boundedText(response, 100000)).sha !== revision) throw new Error('Production identity changed or could not be verified; no notification was sent.')
}

export async function verifyPublishedKey(key, fetcher = fetch) {
  validateProtocolKey(key)
  const response = await fetcher(`${INDEXNOW_ORIGIN}/${key}.txt`, { redirect: 'error', signal: AbortSignal.timeout(10000) })
  if (response.status !== 200 || await boundedText(response, 1024) !== key) throw new Error('The real protocol key must be publicly delivered with HTTP 200 and exact contents before notification.')
}

export async function verifyDeletions(plan, fetcher = fetch) {
  for (const change of plan.changes.filter(item => item.type === 'deleted')) {
    const response = await fetcher(change.url, { redirect: 'manual', signal: AbortSignal.timeout(10000) })
    if ([404, 410].includes(response.status)) continue
    if ([301, 308].includes(response.status)) {
      const location = response.headers.get('location')
      if (!location?.trim()) throw new Error('A removed canonical URL has no permanent redirect destination; no notification was sent.')
      const target = new URL(location, change.url).href
      if (plan.after.urls[target]) continue
    }
    throw new Error('A removed canonical URL is still live or lacks a verified permanent redirect; no notification was sent.')
  }
}

/** One POST only, after an externally persisted attempt checkpoint. A timeout
 * remains unknown and blocks automatic retries rather than duplicating URLs. */
export async function dispatchPrepared({ checkpoint, plan, key, checkpointArtifactId, environment = process.env, fetcher = fetch }) {
  assertProductionContext(environment, 'notify')
  if (!/^\d+$/.test(String(checkpointArtifactId ?? '')) || Number(checkpointArtifactId) < 1) throw new Error('Persist the attempt artifact successfully before dispatching any URL.')
  assertPreparedPlan(checkpoint, plan)
  const payload = submissionBody(plan, key)
  for (const change of plan.changes) if (checkpoint.attempts?.[change.id]?.status !== 'prepared' || checkpoint.attempts[change.id].planId !== plan.id) throw new Error('Missing prepared notification checkpoint.')
  await verifyLiveRevision(plan.toRevision, fetcher)
  let status, error, retryAfter
  try {
    const response = await fetcher(INDEXNOW_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(payload), redirect: 'error', signal: AbortSignal.timeout(15000) })
    status = response.status
    retryAfter = response.headers.get('retry-after') ?? undefined
    await boundedText(response, 65536)
  } catch (cause) { error = cause instanceof Error ? cause.message : 'Unknown notification network outcome' }
  const ledger = finishAttempt(checkpoint, plan, { status, error, retryAfter })
  return { ledger, receipt: { planId: plan.id, checkpointArtifactId: String(checkpointArtifactId), httpStatus: status ?? null, status: status === 200 ? 'ACCEPTED_NOT_INDEXING_PROOF' : status === 202 ? 'RECEIVED_KEY_VALIDATION_PENDING_NOT_INDEXING_PROOF' : status ? 'REJECTED_NO_AUTOMATIC_RETRY' : 'UNKNOWN_NO_AUTOMATIC_RETRY', urlCount: plan.changes.length, urlList: payload.urlList, ...(retryAfter ? { retryAfter } : {}), ...(error ? { error } : {}), requestRetries: 0 }, passed: status === 200 || status === 202 }
}
