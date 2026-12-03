import { checkpointBatch, finishBatch, planBatch } from './core.mjs'

/** One bounded transition. The scheduler is the only automatic entry allowed
 * to capture NEW work. CI completion events reconcile the frozen snapshot;
 * they never turn each CMS save into another publishing operation. All remote
 * effects are behind injected, independently tested ports. */
export async function publishingCheck({ store, ports, allowNewBatch = false, allowMerge = false, scheduledWindow = /** @type {string | null} */ (null), now = () => new Date(), runId = 'local' }) {
  const windowNumber = value => {
    if (typeof value !== 'string' || !/^(?:0|[1-9][0-9]{0,14})$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error('Publishing slots must be canonical nonnegative schedule identifiers.')
    return Number(value)
  }
  if (scheduledWindow !== null) windowNumber(scheduledWindow)
  let retained = await store.read()
  if (!retained) throw new Error('Publishing is not initialized. Verify and explicitly seed a successful production baseline first.')
  let state = structuredClone(retained.state)
  if (!state.core || (Boolean(state.core.inFlight) !== Boolean(state.pending))) throw new Error('The retained publishing checkpoint is inconsistent.')
  const observed = await ports.observe()
  const stamp = now().toISOString()
  let report = { schemaVersion: 1, timestamp: stamp, karachiTimestamp: new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', dateStyle: 'short', timeStyle: 'long', hour12: false }).format(new Date(stamp)), runId: String(runId), authoringRevision: observed.sourceRevision, mainRevision: observed.mainRevision, publishedSourceRevision: state.core.watermark.sourceRevision, status: 'NO_CHANGES', changedPaths: [], eligiblePaths: [], draftOnlyPaths: [], validation: 'NOT_RUN', batchId: null, prNumber: null, ciResult: 'NOT_REQUESTED', cloudflareDeploymentId: null, deploymentResult: 'NOT_REQUESTED', newSuccessfulWatermark: null }
  const save = async (next, status) => {
    report = { ...report, status, ...(next.pending ? { batchId: next.pending.batchId, prNumber: next.pending.prNumber } : {}) }
    retained = await store.write({ expectedHead: retained.head, state: next, record: report })
    state = structuredClone(retained.state)
  }
  if (!state.pending) {
    if (!allowNewBatch) return { ...report, reason: 'No in-flight batch to reconcile.' }
    if (scheduledWindow !== null && state.lastScheduledWindow != null && windowNumber(scheduledWindow) <= windowNumber(state.lastScheduledWindow)) return { ...report, status: 'RETRY_PENDING', deferred: true, reason: 'This scheduled window or a newer one already published a batch. Later saves remain pending for the next window.' }
    let prepared
    try {
      prepared = await ports.prepare({ watermarkRevision: state.core.watermark.sourceRevision, sourceRevision: observed.sourceRevision, mainRevision: observed.mainRevision })
    } catch (error) {
      // Validation has no publication side effect or watermark write. The
      // workflow retains this failed decision as an artifact and retries on the
      // next scheduled check after the editor corrects the saved input.
      return { ...report, status: 'VALIDATION_FAILED', validation: 'FAILED', error: error.message }
    }
    report = { ...report, changedPaths: prepared.changedPaths, eligiblePaths: prepared.eligiblePaths, draftOnlyPaths: prepared.draftOnlyPaths, ignoredAssetPaths: prepared.ignoredAssetPaths, validation: 'PASSED' }
    if (!prepared.publicChanged) return { ...report, reason: 'The eligible public source matches current production main; no commit, PR, deployment, or watermark write.' }
    const plan = planBatch(state.core, prepared.candidateCapture, prepared.mainCapture.publicDigest)
    if (plan.action !== 'prepare') throw new Error('A changed public candidate must create one captured publishing plan.')
    const pending = {
      batchId: plan.batch.id, branch: `cms-publish/${plan.batch.id.slice(0, 24)}`,
      sourceRevision: observed.sourceRevision, publicDigest: prepared.candidateCapture.publicDigest,
      baseMain: observed.mainRevision, candidateTree: prepared.candidateTree,
      candidateRevision: null, prNumber: null, mergeRevision: null, mergeBase: null,
      createdAt: stamp, scheduledWindow, stage: 'CHANGES_DETECTED', expectedPaths: ports.expectedPaths(prepared),
    }
    await save({ ...state, core: checkpointBatch(state.core, plan), pending }, 'CHANGES_DETECTED')
  }
  let pending = state.pending
  report = { ...report, batchId: pending.batchId, prNumber: pending.prNumber, capturedSourceRevision: pending.sourceRevision }
  if (pending.batchId !== state.core.inFlight?.id || pending.sourceRevision !== state.core.inFlight.source.sourceRevision || pending.publicDigest !== state.core.inFlight.source.publicDigest) throw new Error('Captured source and durable in-flight plan differ.')
  if (!pending.candidateRevision) {
    const prepared = await ports.prepare({ watermarkRevision: state.core.watermark.sourceRevision, sourceRevision: pending.sourceRevision, mainRevision: pending.baseMain })
    if (prepared.candidateTree !== pending.candidateTree || prepared.candidateCapture.publicDigest !== pending.publicDigest) throw new Error('The frozen source no longer produces its exact validated candidate.')
    pending = await ports.ensureCandidate(pending, prepared)
    await save({ ...state, pending }, 'BATCH_CREATED')
  }
  if (!pending.prNumber) {
    pending = await ports.ensurePr(pending)
    await save({ ...state, pending: { ...pending, stage: 'AWAITING_CHECKS' } }, 'AWAITING_CHECKS')
    pending = state.pending
  }
  if (pending.updateIntent) {
    const updated = await ports.updateCandidateBase(pending)
    if (JSON.stringify(updated) !== JSON.stringify(pending)) await save({ ...state, pending: updated }, 'AWAITING_CHECKS')
    return { ...report, status: 'AWAITING_CHECKS', reason: updated.updateIntent ? 'A previously submitted normal base update remains unconfirmed; it is not submitted twice.' : 'The same captured content now includes current main and must pass fresh strict CI.' }
  }
  const inspected = await ports.inspectPr(pending)
  report = { ...report, ciResult: inspected.checksPassed ? 'PASSED' : inspected.checksFailed ? 'FAILED' : 'PENDING' }
  if (inspected.headRevision !== pending.candidateRevision) throw new Error('The publishing PR head changed outside this captured batch. Review it before continuing.')
  if (inspected.merged) {
    if (!pending.mergeRevision) {
      if (!inspected.mergeBase) throw new Error('Cannot recover the exact normal-merge parent identity.')
      pending = { ...pending, mergeRevision: inspected.mergeRevision, mergeBase: inspected.mergeBase, stage: 'AWAITING_CHECKS' }
      await save({ ...state, pending }, 'AWAITING_CHECKS')
    }
  } else {
    if (inspected.state !== 'open') return { ...report, status: 'RETRY_PENDING', reason: 'The captured PR was closed without merging; retained for owner recovery, not duplicated.' }
    if (inspected.mergeableState === 'behind' && typeof ports.planCandidateUpdate === 'function') {
      pending = await ports.planCandidateUpdate(pending)
      if (pending.updateIntent) {
        await save({ ...state, pending }, 'AWAITING_CHECKS')
        try { pending = await ports.updateCandidateBase(pending, { submit: true }) }
        catch (error) {
          if (error.code !== 'BASE_UPDATE_NOT_SENT') throw error
          // This specific adapter error is raised before ANY update request.
          // It is safe to discard only that unsent intent and plan anew later.
          await save({ ...state, pending: { ...pending, updateIntent: null, stage: 'AWAITING_CHECKS' } }, 'RETRY_PENDING')
          return { ...report, status: 'RETRY_PENDING', reason: 'Main moved before the base update was sent. A fresh plan is required; no request was duplicated.' }
        }
        await save({ ...state, pending }, 'AWAITING_CHECKS')
      }
      return { ...report, status: 'AWAITING_CHECKS', reason: 'Normal GitHub branch update preserves the frozen source; fresh CI is required before merge.' }
    }
    if (!inspected.checksPassed) return { ...report, status: inspected.checksFailed ? 'VALIDATION_FAILED' : 'AWAITING_CHECKS', validation: inspected.checksFailed ? 'FAILED' : 'PENDING', reason: 'The same protected PR and frozen source remain pending.' }
    if (inspected.mergeableState !== 'clean' || inspected.mergeable !== true) return { ...report, status: 'RETRY_PENDING', reason: 'GitHub requires the captured PR to be updated or conflicts resolved. No protection bypass or production deployment was attempted.' }
    if (!allowMerge) return { ...report, status: 'AWAITING_CHECKS', reason: 'The candidate passed CI; automatic merge is disabled for controlled acceptance. An owner may perform the same normal protected merge.' }
    // Retain the expected base before the merge request. If the request times
    // out after GitHub merged, a later check recovers this exact PR rather than
    // creating another commit or another deployment.
    pending = { ...pending, mergeBase: inspected.baseRevision }
    await save({ ...state, pending }, 'AWAITING_CHECKS')
    try { pending = await ports.merge(pending) }
    catch (error) { return { ...report, status: 'RETRY_PENDING', error: error.message, reason: 'Normal protected merge was rejected or its outcome is uncertain; reread this PR next time.' } }
    await save({ ...state, pending }, 'AWAITING_CHECKS')
  }
  const publication = await ports.publication(pending)
  report = { ...report, deploymentResult: publication.outcome === 'success' ? 'PASSED' : publication.outcome === 'failed' ? 'FAILED' : 'PENDING' }
  if (publication.outcome !== 'success') return { ...report, status: publication.outcome === 'failed' ? 'DEPLOYMENT_FAILED' : 'AWAITING_CHECKS', ...publication, reason: 'Successful watermark remains unchanged until authenticated main CI and actual production publication both pass.' }
  const finished = finishBatch(state.core, pending.batchId, publication.evidence)
  if (finished === state.core || finished.inFlight) throw new Error('Publication evidence did not acknowledge the captured snapshot.')
  const lastPublication = { batchId: pending.batchId, sourceRevision: pending.sourceRevision, mergeRevision: pending.mergeRevision, publishedRevision: publication.evidence.publishedRevision, prNumber: pending.prNumber, ciRunId: publication.ciRunId, cloudflareDeploymentId: publication.cloudflareDeploymentId, verifiedAt: stamp, scheduledWindow: pending.scheduledWindow ?? null }
  report = { ...report, ...lastPublication, ciResult: 'PASSED', deploymentResult: 'PASSED', publishedSourceRevision: finished.watermark.sourceRevision, newSuccessfulWatermark: finished.watermark }
  await save({ ...state, core: finished, pending: null, lastPublication, lastScheduledWindow: pending.scheduledWindow ?? state.lastScheduledWindow ?? null }, 'PUBLISHED')
  return { ...report, ...lastPublication, publishedSourceRevision: finished.watermark.sourceRevision, newSuccessfulWatermark: finished.watermark, laterAuthoringSourcePending: observed.sourceRevision !== finished.watermark.sourceRevision }
}
