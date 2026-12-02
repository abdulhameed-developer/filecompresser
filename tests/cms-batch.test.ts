import { describe, expect, it } from 'vitest'
import { captureManifest, seedBatchState, planBatch, checkpointBatch, finishBatch } from '../scripts/cms-batch/core.mjs'
const sha = (letter: string) => letter.repeat(40)
const digest = (letter: string) => letter.repeat(64)
const source = (letter: string) => ({ sourceRevision: sha(letter), publicDigest: digest(letter) })
const manifest = () => ({ origin: 'https://filecompresser.com', canonicalRoutes: ['/'], pages: [{ route: '/', kind: 'home', heading: 'Live', drafts: [{ title: 'Draft A' }] }], drafts: [{ title: 'Draft A' }], redirects: [], sitemapLastmod: {} })
const pinned = (value: object, revision: string) => captureManifest({ ...value, sourceRef: revision }, revision)
const success = (letter: string) => ({ ciPassed: true, productionPassed: true, protectedPrMerged: true, ...source(letter), publishedRevision: sha('d') })

describe('offline CMS batch checkpoint foundation', () => {
  it('ignores draft-only/source-only changes and performs no no-op state write', () => {
    const before = manifest(), after = manifest()
    after.drafts[0].title = 'Draft B'; after.pages[0].drafts[0].title = 'Draft B'
    const first = pinned(before, sha('a')), second = pinned(after, sha('b'))
    expect(first.publicDigest).toBe(second.publicDigest)
    const state = seedBatchState(first), plan = planBatch(state, second)
    expect(plan).toEqual({ action: 'noop' }); expect(checkpointBatch(state, plan)).toBe(state)
  })
  it('detects public edits, additions/removals, redirects and selected image bytes', () => {
    const before = manifest(), original = pinned(before, sha('a')).publicDigest
    for (const after of [ { ...before, pages: [{ ...before.pages[0], heading: 'Changed' }] }, { ...before, redirects: [{ from: '/old', to: '/' }] }, { ...before, pages: [{ ...before.pages[0], renderedImageAssets: [{ sha256: digest('f') }] }] }, { ...before, canonicalRoutes: ['/', '/new'], pages: [...before.pages, { route: '/new', kind: 'post', heading: 'New' }] } ]) {
      expect(pinned(after, sha('b')).publicDigest).not.toBe(original)
    }
  })
  it('requires a pinned source and tracks public dates and removals', () => {
    expect(() => captureManifest(manifest(), sha('a'))).toThrow(/pinned/)
    expect(() => captureManifest({ ...manifest(), sourceRef: sha('b') }, sha('a'))).toThrow(/pinned/)
    const before = { ...manifest(), canonicalRoutes: ['/', '/guide'], pages: [...manifest().pages, { route: '/guide', kind: 'post', post: { published: true, date: '2026-11-01', updated: '2026-11-01' } }] }
    const after = { ...before, pages: [before.pages[0], { ...before.pages[1], post: { published: true, date: '2026-11-01', updated: '2026-11-02' } }] }
    expect(pinned(after, sha('b')).publicDigest).not.toBe(pinned(before, sha('a')).publicDigest)
    expect(pinned(manifest(), sha('b')).publicDigest).not.toBe(pinned(before, sha('a')).publicDigest)
  })
  it('holds one batch and never marks pending C as published by B', () => {
    const initial = seedBatchState(source('a')), prepared = planBatch(initial, source('b'))
    const checkpoint = checkpointBatch(initial, prepared)
    expect(planBatch(checkpoint, source('c')).action).toBe('wait')
    expect(() => checkpointBatch(checkpoint, prepared)).toThrow(/one captured batch/)
    const finished = finishBatch(checkpoint, checkpoint.inFlight.id, success('b'))
    expect(finished.watermark).toEqual(source('b'))
    expect(planBatch(finished, source('c')).action).toBe('prepare')
    expect(initial.watermark).toEqual(source('a'))
  })
  it('retains failures/unknown outcomes without advancing the watermark', () => {
    const state = seedBatchState(source('a')), checkpoint = checkpointBatch(state, planBatch(state, source('b')))
    for (const evidence of [undefined, { ...success('b'), ciPassed: false }, { ...success('b'), productionPassed: false }, { ...success('b'), protectedPrMerged: false }]) expect(finishBatch(checkpoint, checkpoint.inFlight.id, evidence)).toBe(checkpoint)
    expect(() => finishBatch(checkpoint, checkpoint.inFlight.id, success('c'))).toThrow(/captured source/)
  })
  it('rejects stale, modified and missing state before checkpointing', () => {
    const state = seedBatchState(source('a')), plan = planBatch(state, source('b'))
    expect(() => planBatch(null, source('b'))).toThrow(/Retained/)
    expect(() => checkpointBatch({ ...state, generation: 1 }, plan)).toThrow(/changed/)
    expect(() => checkpointBatch(state, { ...plan, batch: { ...plan.batch, id: digest('f') } })).toThrow(/altered/)
  })
})
