import { describe, expect, it } from 'vitest'
import { captureManifest, seedBatchState, planBatch, checkpointBatch, finishBatch } from '../scripts/cms-batch/core.mjs'
const sha = (letter: string) => letter.repeat(40)
const digest = (letter: string) => letter.repeat(64)
const source = (letter: string) => ({ sourceRevision: sha(letter), publicDigest: digest(letter) })
const manifest = () => ({ schemaVersion: 1, origin: 'https://filecompresser.com', canonicalRoutes: ['/'], pages: [{ route: '/', kind: 'home', heading: 'Live', drafts: [{ title: 'Draft A' }] }], drafts: [{ title: 'Draft A' }], redirects: [], sitemapLastmod: {} })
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
    for (const after of [ { ...before, pages: [{ ...before.pages[0], heading: 'Changed' }] }, { ...before, redirects: [{ from: '/old', to: '/' }] }, { ...before, pages: [{ ...before.pages[0], renderedImageAssets: [{ sha256: digest('f') }] }] }, { ...before, canonicalRoutes: ['/', '/new'], pages: [...before.pages, { route: '/new', kind: 'post', heading: 'New', post: { published: true } }] } ]) {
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
  it('detects dates in listing cards, related article links and managed pages independently', () => {
    const variants = [
      { cards: [{ slug: 'first', date: '2026-11-01', updated: '2026-11-02' }] },
      { relatedPosts: [{ slug: 'first', date: '2026-11-01', updated: '2026-11-02' }] },
      { managed: { title: 'About', updated: '2026-11-02' } },
    ]
    for (const fields of variants) {
      const before = { ...manifest(), pages: [{ ...manifest().pages[0], ...fields }] }
      const after = JSON.parse(JSON.stringify(before).replaceAll('2026-11-02', '2026-11-03'))
      expect(pinned(after, sha('b')).publicDigest).not.toBe(pinned(before, sha('a')).publicDigest)
    }
  })
  it('detects every current public page composition family without depending on source formatting', () => {
    const basePage = {
      ...manifest().pages[0],
      title: 'Title', description: 'Description', social: { 'og:title': 'Social' },
      hero: { lead: 'Lead', emphasis: 'Emphasis', description: 'Introduction' },
      steps: [{ title: 'First', description: 'Step' }], faq: [{ q: 'Question', a: 'Answer' }],
      settings: { siteName: 'Site', wordmark: 'Wordmark', tagline: 'Tagline', titleSuffix: 'Suffix', organizationName: 'Organization', defaultDescription: 'Default', supportEmail: 'info@example.com', sameAs: ['https://example.com'] },
      editorial: { heading: 'Guide', introduction: 'Intro', sections: [{ heading: 'Step', body: 'Body' }], links: [{ label: 'Link', href: '/about' }] },
      managed: { title: 'About', label: 'ABOUT', introduction: 'Intro', introCta: { label: 'Start', href: '/' }, sections: [{ heading: 'Details', body: ['Paragraph'], items: ['Item'], links: [] }], support: [{ title: 'Help', description: 'Ask' }], footer: { heading: 'More', introduction: 'Read', link: { label: 'Link', href: '/' } }, seoTitle: 'SEO', seoDescription: 'Search' },
      tool: { slug: 'image-compressor', title: 'Images', description: 'Compress', category: 'image', extensions: ['png'], maxFileSize: 100, note: 'Note' },
      cards: [{ slug: 'guide', title: 'Guide', description: 'Card', readingTime: '3 min', figure: 'pipeline', category: 'Images', featuredImage: { src: '/uploads/a.png', alt: 'A' } }],
      relatedTools: [{ slug: 'image-compressor', title: 'Images' }],
      sitemapLinks: [{ href: '/', label: 'Home' }], renderedImageAssets: [{ path: '/uploads/a.png', bytes: 1, sha256: digest('f') }],
    }
    const before = { ...manifest(), pages: [basePage] }, expected = pinned(before, sha('a')).publicDigest
    const paths = ['title', 'description', 'social.og:title', 'hero.description', 'steps.0.title', 'faq.0.a', 'settings.supportEmail', 'settings.sameAs.0', 'editorial.sections.0.body', 'editorial.links.0.href', 'managed.introCta.label', 'managed.support.0.description', 'managed.footer.link.href', 'tool.description', 'cards.0.featuredImage.alt', 'relatedTools.0.title', 'sitemapLinks.0.label', 'renderedImageAssets.0.sha256']
    for (const key of paths) {
      const after = structuredClone(before), segments = key.split('.')
      let target: Record<string, unknown> = after.pages[0] as unknown as Record<string, unknown>
      for (const segment of segments.slice(0, -1)) target = target[segment] as Record<string, unknown>
      target[segments.at(-1)!] = 'Changed'
      expect(pinned(after, sha('b')).publicDigest, key).not.toBe(expected)
    }
    // Data ordering is normalized; source revision and JSON formatting are not output.
    const reordered = { ...before, sourceRecords: [{ sha256: digest('a') }], sourceInputs: [{ sha256: digest('b') }], createdAt: 'later' }
    expect(pinned(reordered, sha('b')).publicDigest).toBe(expected)
  })
  it('detects article body, metadata, attribution and image-caption changes', () => {
    const post = { slug: 'guide', published: true, title: 'Guide', description: 'Intro', readingTime: '3 min', date: '2026-11-01', figure: 'pipeline', body: [{ type: 'p', text: 'Text' }], author: { name: 'Owner', kind: 'Person', url: '/about' }, tags: ['Images'], category: 'Guide', featuredImage: { src: '/uploads/a.png', alt: 'A', caption: 'Caption' }, references: [{ title: 'Source', url: 'https://example.com' }] }
    const before = { ...manifest(), canonicalRoutes: ['/blog/guide'], pages: [{ route: '/blog/guide', kind: 'post', post, title: 'SEO title', description: 'SEO description', image: post.featuredImage }] }
    for (const field of ['title', 'description', 'readingTime', 'figure', 'category']) {
      const after = structuredClone(before); after.pages[0].post[field as keyof typeof post] = 'Changed' as never
      expect(pinned(after, sha('b')).publicDigest, field).not.toBe(pinned(before, sha('a')).publicDigest)
    }
    for (const mutate of [
      (value: typeof before) => { value.pages[0].post.body[0].text = 'Changed' },
      (value: typeof before) => { value.pages[0].post.author.name = 'Another owner' },
      (value: typeof before) => { value.pages[0].post.tags = ['Audio'] },
      (value: typeof before) => { value.pages[0].post.featuredImage.caption = 'Changed caption' },
      (value: typeof before) => { value.pages[0].post.references[0].url = 'https://example.org' },
    ]) {
      const after = structuredClone(before); mutate(after)
      expect(pinned(after, sha('b')).publicDigest).not.toBe(pinned(before, sha('a')).publicDigest)
    }
  })
  it('ignores inactive FAQ rows and selected-alias duplicates but detects the selected FAQ', () => {
    const page = { ...manifest().pages[0], editorial: { faqMode: 'default', faq: [{ q: 'Hidden', a: 'Unselected' }] }, faq: [{ q: 'Visible', a: 'Answer' }] }
    const before = { ...manifest(), pages: [page] }, after = structuredClone(before)
    after.pages[0].editorial.faq[0].a = 'Saved but hidden'
    expect(pinned(after, sha('b')).publicDigest).toBe(pinned(before, sha('a')).publicDigest)
    const alias = { ...after, pages: [...after.pages, { ...page, route: '/alias', canonical: '/', kind: 'alias' }] }
    expect(pinned(alias, sha('b')).publicDigest).toBe(pinned(before, sha('a')).publicDigest)
    after.pages[0].faq[0].a = 'Changed public answer'
    expect(pinned(after, sha('b')).publicDigest).not.toBe(pinned(before, sha('a')).publicDigest)
  })
  it('rejects empty, partial and draft-containing manifests before creating a batch', () => {
    const invalid = [
      { ...manifest(), schemaVersion: 99 }, { ...manifest(), pages: [], canonicalRoutes: [] },
      { ...manifest(), pages: [...manifest().pages, { route: '/orphan', kind: 'home' }] },
      ...[undefined, false, true].map(published => ({ ...manifest(), canonicalRoutes: ['/blog/private'], pages: [{ route: '/blog/private', kind: 'post', post: { published, ...(published === true ? { archived: true } : {}) } }] })),
    ]
    for (const value of invalid) expect(() => pinned(value, sha('a'))).toThrow()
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
  it('compares against current production after a separate application release', () => {
    const state = seedBatchState(source('a'))
    // The authoring delta intentionally restores the old public W content,
    // but an intervening application release has different public content.
    const restored = { sourceRevision: sha('b'), publicDigest: digest('a') }
    const plan = planBatch(state, restored, digest('c'))
    expect(plan.action).toBe('prepare')
    expect(checkpointBatch(state, plan).inFlight.source).toEqual(restored)
    expect(planBatch(state, source('b'), digest('b'))).toEqual({ action: 'noop' })
    expect(() => planBatch(state, source('b'), 'not-a-digest')).toThrow(/fingerprint/)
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
