import { createHash } from 'node:crypto'
import { stableJson, snapshotFromManifest, publicPageProjection } from '../indexnow/core.mjs'

const hash = value => createHash('sha256').update(stableJson(value)).digest('hex')
const revision = value => { if (!/^[a-f0-9]{40}$/.test(value ?? '')) throw new Error('Full captured source revision required.'); return value }
const fingerprint = value => { if (!/^[a-f0-9]{64}$/.test(value ?? '')) throw new Error('Public manifest fingerprint required.'); return value }

/** Candidate detector only: uses the existing parity manifest, never raw draft
 * records. Runtime source ancestry, allowed paths and semantic preflight remain
 * obligations of a future adapter; this module performs no Git/network I/O. */
export function captureManifest(manifest, sourceRevision) {
  revision(sourceRevision)
  if (manifest?.sourceRef !== sourceRevision) throw new Error('Manifest must be pinned to the captured source revision, never a working tree.')
  snapshotFromManifest(manifest, sourceRevision) // Existing route/draft checks.
  const pages = manifest.pages.filter(page => !page.canonical && page.kind !== 'alias').map(page => ({
    ...publicPageProjection(page),
    dates: { date: page.post?.date, updated: page.post?.updated ?? page.managed?.updated },
    cardDates: page.cards?.map(card => ({ slug: card.slug, date: card.date, updated: card.updated })),
  })).sort((a, b) => a.route.localeCompare(b.route))
  return { sourceRevision, publicDigest: hash({ pages, redirects: manifest.redirects ?? [], sitemapLastmod: manifest.sitemapLastmod ?? {} }) }
}

function capture(value) {
  revision(value?.sourceRevision); fingerprint(value?.publicDigest)
  return { sourceRevision: value.sourceRevision, publicDigest: value.publicDigest }
}
export function seedBatchState(published) {
  return { schemaVersion: 1, generation: 0, watermark: capture(published), inFlight: null }
}
function validate(state) {
  if (state?.schemaVersion !== 1 || !Number.isSafeInteger(state.generation) || state.generation < 0) throw new Error('Retained batch state required; no implicit historical seed.')
  capture(state.watermark)
  if (state.inFlight !== null) {
    if (!state.inFlight || state.inFlight.baseGeneration !== state.generation) throw new Error('Invalid captured in-flight batch.')
    capture(state.inFlight.source)
    if (state.inFlight.id !== hash({ generation: state.generation, watermark: state.watermark, source: state.inFlight.source })) throw new Error('Captured batch was altered.')
  }
}
export function planBatch(state, observedSource) {
  validate(state)
  const source = capture(observedSource)
  if (state.inFlight) return { action: 'wait', batch: structuredClone(state.inFlight) }
  if (source.publicDigest === state.watermark.publicDigest) return { action: 'noop' }
  return { action: 'prepare', batch: { id: hash({ generation: state.generation, watermark: state.watermark, source }), baseGeneration: state.generation, source } }
}
export function checkpointBatch(state, plan) {
  validate(state)
  if (plan?.action === 'noop' && !state.inFlight) return state // Caller must not persist a no-op.
  if (plan?.action !== 'prepare' || state.inFlight) throw new Error('Only one captured batch may be in flight.')
  const expected = planBatch(state, plan.batch?.source)
  if (stableJson(expected) !== stableJson(plan)) throw new Error('State changed or plan was altered before checkpoint.')
  return { ...structuredClone(state), inFlight: structuredClone(plan.batch) }
}
/** A failed/unknown outcome keeps the checkpoint locked for explicit recovery.
 * Success acknowledges B's captured source, never a newer observed source C.
 * The future adapter must authenticate all evidence before supplying it here. */
export function finishBatch(state, batchId, evidence) {
  validate(state)
  if (!state.inFlight || state.inFlight.id !== batchId) throw new Error('No matching retained batch.')
  if (evidence?.ciPassed !== true || evidence?.productionPassed !== true || evidence?.protectedPrMerged !== true) return state
  const batch = state.inFlight
  if (evidence.sourceRevision !== batch.source.sourceRevision || evidence.publicDigest !== batch.source.publicDigest) throw new Error('Publication evidence differs from captured source.')
  revision(evidence.publishedRevision)
  return { schemaVersion: 1, generation: state.generation + 1, watermark: structuredClone(batch.source), inFlight: null, publishedRevision: evidence.publishedRevision }
}
