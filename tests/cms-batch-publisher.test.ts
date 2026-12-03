import { describe, it, expect } from 'vitest'
import { publishingCheck } from '../scripts/cms-batch/publisher.mjs'
import { seedBatchState } from '../scripts/cms-batch/core.mjs'
type CoreState = ReturnType<typeof seedBatchState>
interface ExpectedPath { path: string; oid: string | null }
interface UpdateIntent { oldHead: string; oldTree: string; oldBase: string; newBase: string; newBaseTree: string }
interface PendingBatch {
  batchId: string; branch: string; sourceRevision: string; publicDigest: string; baseMain: string; candidateTree: string;
  candidateRevision: string | null; prNumber: number | null; mergeRevision: string | null; mergeBase: string | null;
  createdAt: string; stage: string; scheduledWindow?: string | null; expectedPaths: ExpectedPath[]; preparedMain?: string; updateIntent?: UpdateIntent | null;
}
interface PublishingState { core: CoreState; pending: PendingBatch | null; lastPublication: Record<string, unknown> | null; lastScheduledWindow?: string | null }
interface PublishingRecord { status: string; [key: string]: unknown }
interface Retained { head: string; state: PublishingState; record?: PublishingRecord }
interface Prepared {
  changedPaths: string[]; eligiblePaths: string[]; draftOnlyPaths: string[]; ignoredAssetPaths: string[]; publicChanged: boolean;
  candidateTree: string; candidateCapture: { sourceRevision: string; publicDigest: string }; mainCapture: { sourceRevision: string; publicDigest: string };
}
interface Inspection {
  headRevision: string; baseRevision?: string; state?: string; merged?: boolean; mergeRevision?: string; mergeBase?: string;
  mergeable?: boolean; mergeableState?: string; checksPassed?: boolean; checksFailed?: boolean;
}
interface Publication {
  outcome: 'pending' | 'failed' | 'success'; ciRunId?: number; cloudflareDeploymentId?: string;
  evidence?: { ciPassed: boolean; productionPassed: boolean; protectedPrMerged: boolean; sourceRevision: string; publicDigest: string; publishedRevision: string };
}
interface Ports {
  observe(): Promise<{ mainRevision: string; sourceRevision: string }>;
  prepare(input: { watermarkRevision: string; sourceRevision: string; mainRevision: string }): Promise<Prepared>;
  expectedPaths(prepared: Prepared): ExpectedPath[];
  ensureCandidate(pending: PendingBatch, prepared: Prepared): Promise<PendingBatch>;
  ensurePr(pending: PendingBatch): Promise<PendingBatch>;
  inspectPr(pending: PendingBatch): Promise<Inspection>;
  merge(pending: PendingBatch): Promise<PendingBatch>;
  publication(pending: PendingBatch): Promise<Publication>;
  planCandidateUpdate?(pending: PendingBatch): Promise<PendingBatch>;
  updateCandidateBase?(pending: PendingBatch, options?: { submit?: boolean }): Promise<PendingBatch>;
}
const sha = (c: string) => c.repeat(40), digest = (c: string) => c.repeat(64)
function fixture() {
  let retained: Retained = { head: sha('a'), state: { core: seedBatchState({ sourceRevision: sha('a'), publicDigest: digest('a') }), pending: null, lastPublication: null } }
  const effects: string[] = []
  const store = { read: async () => structuredClone(retained), write: async ({ expectedHead, state, record }: { expectedHead: string; state: PublishingState; record: PublishingRecord }) => {
    expect(expectedHead).toBe(retained.head); effects.push(`state:${record.status}`)
    retained = { head: sha('d'), state: structuredClone(state), record }; return retained
  } }
  const prepared: Prepared = { changedPaths: ['content/home/home.json'], eligiblePaths: ['content/home/home.json'], draftOnlyPaths: [], ignoredAssetPaths: [], publicChanged: true, candidateTree: sha('b'), candidateCapture: { sourceRevision: sha('b'), publicDigest: digest('b') }, mainCapture: { sourceRevision: sha('a'), publicDigest: digest('a') } }
  const ports: Ports = {
    observe: async () => ({ mainRevision: sha('a'), sourceRevision: sha('b') }), prepare: async () => prepared,
    expectedPaths: () => [{ path: 'content/home/home.json', oid: sha('b') }],
    ensureCandidate: async (p: PendingBatch) => { effects.push('candidate'); return { ...p, candidateRevision: sha('b') } },
    ensurePr: async (p: PendingBatch) => { effects.push('pr'); return { ...p, prNumber: 10 } },
    inspectPr: async () => ({ headRevision: sha('b'), baseRevision: sha('a'), state: 'open', merged: false, mergeable: true, mergeableState: 'clean', checksPassed: false }),
    merge: async (p: PendingBatch) => { effects.push('merge'); return { ...p, mergeRevision: sha('c'), mergeBase: sha('a') } },
    publication: async () => ({ outcome: 'pending' }),
  }
  return { store, ports, effects, prepared, allowMerge: true, retained: () => retained }
}
describe('bounded protected CMS publication transitions', () => {
  it('holds a fully checked candidate when automatic merge is disabled for hosted acceptance', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), baseRevision: sha('a'), state: 'open', merged: false, mergeable: true, mergeableState: 'clean', checksPassed: true })
    expect((await publishingCheck({ ...f, allowMerge: false })).status).toBe('AWAITING_CHECKS')
    expect(f.effects).not.toContain('merge')
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('a'))
  })
  it('does absolutely no remote write for a public no-op including draft/format saves', async () => {
    const f = fixture(); f.prepared.publicChanged = false
    const before = f.retained()
    expect((await publishingCheck({ ...f, allowNewBatch: true })).status).toBe('NO_CHANGES')
    expect(f.effects).toEqual([]); expect(f.retained()).toBe(before)
  })
  it('CI completion cannot capture a fresh edit outside the publishing window', async () => {
    const f = fixture(); f.ports.prepare = async () => { throw Error('must not inspect new edits') }
    expect((await publishingCheck(f)).status).toBe('NO_CHANGES'); expect(f.effects).toEqual([])
  })
  it('multiple saved edits create exactly one frozen candidate and one PR', async () => {
    const f = fixture(); f.prepared.changedPaths.push('content/posts/guide.json')
    expect((await publishingCheck({ ...f, allowNewBatch: true })).status).toBe('AWAITING_CHECKS')
    f.ports.observe = async () => ({ mainRevision: sha('a'), sourceRevision: sha('c') })
    await publishingCheck({ ...f, allowNewBatch: true })
    expect(f.effects.filter(s => s === 'pr')).toHaveLength(1); expect(f.effects.filter(s => s === 'candidate')).toHaveLength(1)
    expect(f.retained().state.pending!.sourceRevision).toBe(sha('b'))
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('a'))
  })
  it('a failed validation preserves the original checkpoint and creates nothing', async () => {
    const f = fixture(); f.ports.prepare = async () => { throw Error('Invalid selected image') }
    expect((await publishingCheck({ ...f, allowNewBatch: true })).status).toBe('VALIDATION_FAILED'); expect(f.effects).toEqual([])
  })
  it('a failed CI or deployment never acknowledges the snapshot', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), state: 'open', checksPassed: false, checksFailed: true })
    expect((await publishingCheck(f)).status).toBe('VALIDATION_FAILED')
    expect(f.effects).not.toContain('merge')
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), baseRevision: sha('a'), state: 'open', merged: false, mergeable: true, mergeableState: 'clean', checksPassed: true })
    f.ports.publication = async () => ({ outcome: 'failed' })
    expect((await publishingCheck(f)).status).toBe('DEPLOYMENT_FAILED')
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('a'))
    expect(f.retained().state.pending!.mergeRevision).toBe(sha('c'))
  })
  it('success acknowledges captured B, while later saved C remains pending', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.observe = async () => ({ mainRevision: sha('c'), sourceRevision: sha('c') })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), merged: true, mergeRevision: sha('c'), mergeBase: sha('a') })
    f.ports.publication = async () => ({ outcome: 'success', evidence: { ciPassed: true, productionPassed: true, protectedPrMerged: true, sourceRevision: sha('b'), publicDigest: digest('b'), publishedRevision: sha('c') }, ciRunId: 123, cloudflareDeploymentId: 'verified-provider-id' })
    const result = await publishingCheck(f)
    expect(result.status).toBe('PUBLISHED'); expect(result.laterAuthoringSourcePending).toBe(true)
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('b'))
    expect(f.retained().state.pending).toBeNull()
    expect(f.retained().record).toMatchObject({ status: 'PUBLISHED', publishedSourceRevision: sha('b'), ciResult: 'PASSED', deploymentResult: 'PASSED', ciRunId: 123, cloudflareDeploymentId: 'verified-provider-id', newSuccessfulWatermark: { sourceRevision: sha('b') } })
  })
  it('publishes at most one captured batch per scheduled window and defers later C until a different window', async () => {
    const f = fixture(), windowX = '100', windowY = '101'
    await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: windowX })
    expect(f.retained().state.pending!.scheduledWindow).toBe(windowX)
    f.ports.observe = async () => ({ mainRevision: sha('c'), sourceRevision: sha('c') })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), merged: true, mergeRevision: sha('c'), mergeBase: sha('a') })
    f.ports.publication = async () => ({ outcome: 'success', evidence: { ciPassed: true, productionPassed: true, protectedPrMerged: true, sourceRevision: sha('b'), publicDigest: digest('b'), publishedRevision: sha('c') }, ciRunId: 123, cloudflareDeploymentId: 'verified-provider-id' })
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: windowX })).status).toBe('PUBLISHED')
    expect(f.retained().state.lastPublication).toMatchObject({ scheduledWindow: windowX, sourceRevision: sha('b') })
    const effects = [...f.effects], retained = f.retained()
    f.ports.prepare = async () => { throw Error('The same scheduled window must not inspect later C') }
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: windowX })).status).toBe('RETRY_PENDING')
    expect(f.effects).toEqual(effects); expect(f.retained()).toBe(retained)
    f.ports.prepare = async input => {
      expect(input).toEqual({ watermarkRevision: sha('b'), sourceRevision: sha('c'), mainRevision: sha('c') })
      return { ...f.prepared, candidateTree: sha('e'), candidateCapture: { sourceRevision: sha('c'), publicDigest: digest('c') }, mainCapture: { sourceRevision: sha('c'), publicDigest: digest('b') } }
    }
    f.ports.ensureCandidate = async pending => { f.effects.push('candidate'); return { ...pending, candidateRevision: sha('e') } }
    f.ports.ensurePr = async pending => { f.effects.push('pr'); return { ...pending, prNumber: 11 } }
    f.ports.inspectPr = async pending => ({ headRevision: pending.candidateRevision!, baseRevision: sha('c'), state: 'open', merged: false, checksPassed: false })
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: windowY })).status).toBe('AWAITING_CHECKS')
    expect(f.retained().state.pending).toMatchObject({ sourceRevision: sha('c'), scheduledWindow: windowY, prNumber: 11 })
    expect(f.effects.filter(effect => effect === 'candidate')).toHaveLength(2)
    expect(f.effects.filter(effect => effect === 'pr')).toHaveLength(2)
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('b'))
    f.ports.observe = async () => ({ mainRevision: sha('f'), sourceRevision: sha('d') })
    f.ports.inspectPr = async () => ({ headRevision: sha('e'), merged: true, mergeRevision: sha('f'), mergeBase: sha('c') })
    f.ports.publication = async () => ({ outcome: 'success', evidence: { ciPassed: true, productionPassed: true, protectedPrMerged: true, sourceRevision: sha('c'), publicDigest: digest('c'), publishedRevision: sha('f') }, ciRunId: 124, cloudflareDeploymentId: 'verified-provider-id' })
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: windowY })).status).toBe('PUBLISHED')
    expect(f.retained().state.lastScheduledWindow).toBe(windowY)
    const finalEffects = [...f.effects], finalRetained = f.retained()
    f.ports.prepare = async () => { throw Error('An older scheduled rerun must not capture D') }
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: '99' })).status).toBe('RETRY_PENDING')
    expect(f.effects).toEqual(finalEffects); expect(f.retained()).toBe(finalRetained)
  })
  it('an urgent manual publication cannot erase the completed scheduled-window guard', async () => {
    const f = fixture(), windowX = '100'
    f.ports.inspectPr = async pending => ({ headRevision: pending.candidateRevision!, baseRevision: pending.baseMain, state: 'open', merged: false, mergeable: true, mergeableState: 'clean', checksPassed: true })
    f.ports.publication = async pending => ({ outcome: 'success', evidence: { ciPassed: true, productionPassed: true, protectedPrMerged: true, sourceRevision: pending.sourceRevision, publicDigest: pending.publicDigest, publishedRevision: pending.mergeRevision! }, ciRunId: 123, cloudflareDeploymentId: 'verified-provider-id' })
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: windowX })).status).toBe('PUBLISHED')
    expect(f.retained().state.lastScheduledWindow).toBe(windowX)
    f.ports.observe = async () => ({ mainRevision: sha('c'), sourceRevision: sha('c') })
    f.ports.prepare = async () => ({ ...f.prepared, candidateTree: sha('e'), candidateCapture: { sourceRevision: sha('c'), publicDigest: digest('c') }, mainCapture: { sourceRevision: sha('c'), publicDigest: digest('b') } })
    f.ports.ensureCandidate = async pending => { f.effects.push('candidate'); return { ...pending, candidateRevision: sha('e') } }
    f.ports.ensurePr = async pending => { f.effects.push('pr'); return { ...pending, prNumber: 11 } }
    f.ports.merge = async pending => { f.effects.push('merge'); return { ...pending, mergeRevision: sha('f'), mergeBase: sha('c') } }
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: null })).status).toBe('PUBLISHED')
    expect(f.retained().state.lastPublication).toMatchObject({ sourceRevision: sha('c'), scheduledWindow: null })
    expect(f.retained().state.lastScheduledWindow).toBe(windowX)
    const effects = [...f.effects], retained = f.retained()
    f.ports.observe = async () => ({ mainRevision: sha('f'), sourceRevision: sha('d') })
    f.ports.prepare = async () => { throw Error('Manual publication must not reopen the same automatic window') }
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: windowX })).status).toBe('RETRY_PENDING')
    expect(f.effects).toEqual(effects); expect(f.retained()).toBe(retained)
    expect((await publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: '99' })).status).toBe('RETRY_PENDING')
    expect(f.effects).toEqual(effects); expect(f.retained()).toBe(retained)
    expect(f.effects.filter(effect => effect === 'pr')).toHaveLength(2)
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('c'))
  })
  it('rejects noncanonical scheduled identifiers before observation or any side effect', async () => {
    for (const invalid of ['', '-1', '01', '1.5', '100x', '2026-12-03T10:00+05:00', '9007199254740992']) {
      const f = fixture(), before = f.retained()
      f.ports.observe = async () => { throw Error('Invalid input must not inspect remote branches') }
      await expect(publishingCheck({ ...f, allowNewBatch: true, scheduledWindow: invalid })).rejects.toThrow(/canonical nonnegative/)
      expect(f.effects).toEqual([]); expect(f.retained()).toBe(before)
    }
  })
  it('unknown merge outcome is recovered through the same PR without another merge', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), baseRevision: sha('a'), state: 'open', merged: false, mergeable: true, mergeableState: 'clean', checksPassed: true })
    f.ports.merge = async () => { f.effects.push('unknown-merge'); throw Error('Lost response') }
    expect((await publishingCheck(f)).status).toBe('RETRY_PENDING')
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), merged: true, mergeRevision: sha('c'), mergeBase: sha('a') })
    expect((await publishingCheck(f)).status).toBe('AWAITING_CHECKS')
    expect(f.effects.filter(s => s === 'unknown-merge')).toHaveLength(1)
  })
  it('persists a behind-main update intent before one normal branch update and requires fresh CI', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.observe = async () => ({ mainRevision: sha('f'), sourceRevision: sha('c') })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), baseRevision: sha('f'), state: 'open', merged: false, mergeable: true, mergeableState: 'behind', checksPassed: true })
    f.ports.planCandidateUpdate = async pending => ({ ...pending, preparedMain: pending.baseMain, updateIntent: { oldHead: pending.candidateRevision!, oldTree: pending.candidateTree, oldBase: pending.baseMain, newBase: sha('f'), newBaseTree: sha('e') } })
    f.ports.updateCandidateBase = async (pending, options = {}) => {
      expect(options.submit).toBe(true)
      expect(f.retained().state.pending!.updateIntent).toEqual(pending.updateIntent)
      f.effects.push('normal-base-update')
      return { ...pending, baseMain: sha('f'), candidateRevision: sha('e'), candidateTree: sha('f'), updateIntent: null, stage: 'AWAITING_CHECKS' }
    }
    const result = await publishingCheck(f)
    expect(result.status).toBe('AWAITING_CHECKS')
    expect(f.retained().state.pending).toMatchObject({ sourceRevision: sha('b'), candidateRevision: sha('e'), baseMain: sha('f'), preparedMain: sha('a'), updateIntent: null })
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('a'))
    expect(f.effects.filter(effect => effect === 'normal-base-update')).toHaveLength(1)
    expect(f.effects).not.toContain('merge')
    f.ports.inspectPr = async () => ({ headRevision: sha('e'), baseRevision: sha('f'), state: 'open', merged: false, checksPassed: false })
    expect((await publishingCheck(f)).status).toBe('AWAITING_CHECKS')
    expect(f.effects.filter(effect => effect === 'pr')).toHaveLength(1)
    expect(f.effects.filter(effect => effect === 'candidate')).toHaveLength(1)
    expect(f.effects).not.toContain('merge')
  })
  it('recovers an unknown base-update outcome from durable intent without resubmitting or capturing later C', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), baseRevision: sha('f'), state: 'open', merged: false, mergeable: true, mergeableState: 'behind', checksPassed: true })
    f.ports.planCandidateUpdate = async pending => ({ ...pending, updateIntent: { oldHead: pending.candidateRevision!, oldTree: pending.candidateTree, oldBase: pending.baseMain, newBase: sha('f'), newBaseTree: sha('e') } })
    f.ports.updateCandidateBase = async (pending, options = {}) => {
      expect(f.retained().state.pending!.updateIntent).toEqual(pending.updateIntent)
      if (options.submit) { f.effects.push('unknown-base-update'); throw Error('Lost asynchronous update response') }
      f.effects.push('read-base-update')
      return { ...pending, baseMain: sha('f'), candidateRevision: sha('e'), candidateTree: sha('f'), updateIntent: null, stage: 'AWAITING_CHECKS' }
    }
    await expect(publishingCheck(f)).rejects.toThrow(/Lost asynchronous/)
    expect(f.retained().state.pending!.updateIntent).toBeTruthy()
    f.ports.observe = async () => ({ mainRevision: sha('f'), sourceRevision: sha('c') })
    f.ports.prepare = async () => { throw Error('Must not capture C while B is pending') }
    expect((await publishingCheck({ ...f, allowNewBatch: true })).status).toBe('AWAITING_CHECKS')
    expect(f.retained().state.pending).toMatchObject({ sourceRevision: sha('b'), candidateRevision: sha('e'), updateIntent: null })
    expect(f.effects.filter(effect => effect === 'unknown-base-update')).toHaveLength(1)
    expect(f.effects.filter(effect => effect === 'read-base-update')).toHaveLength(1)
    expect(f.effects.filter(effect => effect === 'pr')).toHaveLength(1)
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('a'))
  })
  it('waits on an unconfirmed asynchronous base update without a duplicate send or checkpoint', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), state: 'open', mergeableState: 'behind' })
    f.ports.planCandidateUpdate = async pending => ({ ...pending, updateIntent: { oldHead: pending.candidateRevision!, oldTree: pending.candidateTree, oldBase: pending.baseMain, newBase: sha('f'), newBaseTree: sha('e') } })
    f.ports.updateCandidateBase = async (pending, options = {}) => { if (options.submit) f.effects.push('submit-update'); return pending }
    await publishingCheck(f)
    const effects = [...f.effects], retained = f.retained()
    expect((await publishingCheck(f)).status).toBe('AWAITING_CHECKS')
    expect(f.effects).toEqual(effects); expect(f.retained()).toBe(retained)
    expect(f.effects.filter(effect => effect === 'submit-update')).toHaveLength(1)
  })
  it('clears only a proven unsent update intent when main moves before the request', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), state: 'open', mergeableState: 'behind' })
    f.ports.planCandidateUpdate = async pending => ({ ...pending, updateIntent: { oldHead: pending.candidateRevision!, oldTree: pending.candidateTree, oldBase: pending.baseMain, newBase: sha('f'), newBaseTree: sha('e') } })
    f.ports.updateCandidateBase = async () => { throw Object.assign(Error('No update was sent'), { code: 'BASE_UPDATE_NOT_SENT' }) }
    expect((await publishingCheck(f)).status).toBe('RETRY_PENDING')
    expect(f.retained().state.pending!.updateIntent).toBeNull()
    expect(f.retained().state.pending!.sourceRevision).toBe(sha('b'))
    expect(f.retained().state.core.watermark.sourceRevision).toBe(sha('a'))
    expect(f.effects).not.toContain('merge')
  })
  it('an externally changed head or rejected strict merge is never bypassed', async () => {
    const f = fixture(); await publishingCheck({ ...f, allowNewBatch: true })
    f.ports.inspectPr = async () => ({ headRevision: sha('e') })
    await expect(publishingCheck(f)).rejects.toThrow(/head changed/)
    f.ports.inspectPr = async () => ({ headRevision: sha('b'), state: 'open', checksPassed: true, mergeable: true, mergeableState: 'behind' })
    expect((await publishingCheck(f)).status).toBe('RETRY_PENDING'); expect(f.effects).not.toContain('merge')
  })
})
