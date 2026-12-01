import { afterEach, describe, expect, it } from 'vitest'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { literalPublicImagePaths, selectedPageImageAssets } from '../scripts/content-image-assets.mjs'
import { buildContentManifest } from '../scripts/content-parity.mjs'
import { snapshotFromManifest, seedLedger, createChangePlan, validateSnapshot } from '../scripts/indexnow/core.mjs'

const origin = 'https://filecompresser.com', A = 'a'.repeat(40), B = 'b'.repeat(40)
const roots: string[] = []
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')
type AssetPage = { route: string; kind?: string; [key: string]: unknown }
const initial: Record<string, string> = {
  '/logo.png': 'shared logo', '/social.svg': '<svg>social image</svg>',
  '/uploads/hero.png': 'authored hero', '/uploads/body.png': 'authored body',
  '/uploads/unused.png': 'unselected asset', '/uploads/draft.png': 'unpublished draft image',
  '/blog/pipeline.jpg': 'stock jpeg', '/blog/pipeline.webp': 'stock full webp',
  '/blog/pipeline-640.webp': 'stock small webp', '/blog/pipeline-768.webp': 'stock medium webp',
  '/uploads/pipeline.webp': 'stock full webp',
}
const stockArt = { pipeline: { 1200: hash(initial['/blog/pipeline.webp']) } }
const pages: AssetPage[] = [
  { route: '/', kind: 'home', settings: { socialImage: '/social.svg' }, cards: [{ figure: 'pipeline' }] },
  { route: '/blog', kind: 'blog', settings: { socialImage: '/social.svg' }, cards: [{ figure: 'pipeline', featuredImage: { src: '/uploads/hero.png' } }] },
  { route: '/blog/custom', kind: 'post', social: { 'og:image': origin + '/uploads/hero.png' }, post: { figure: 'pipeline', published: true, featuredImage: { src: '/uploads/hero.png' }, body: [{ _template: 'image', src: '/uploads/body.png' }] }, relatedPosts: [{ featuredImage: { src: '/uploads/unused.png' } }], drafts: [{ featuredImage: { src: '/uploads/draft.png' } }] },
  { route: '/blog/default', kind: 'post', social: { 'og:image': origin + '/blog/pipeline.jpg' }, post: { figure: 'pipeline', published: true, body: [] } },
]
function selected(input = pages, files = initial) {
  return selectedPageImageAssets({ pages: input, origin, sharedImages: ['/logo.png'], stockArt, readAsset: (file: string) => {
    const value = files[file.replace(/^public/, '')]
    if (value === undefined) throw new Error('Missing fixture asset: ' + file)
    return Buffer.from(value)
  } })
}
function snapshot(input: AssetPage[], revision = A) { return snapshotFromManifest({ origin, pages: input, canonicalRoutes: input.map(page => page.route) }, revision) }
function changed(files: Record<string, string>) { return createChangePlan(seedLedger(snapshot(selected())), snapshot(selected(pages, files), B)).changes.map(item => item.url) }
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('selected public image byte fingerprints', () => {
  it('detects same-path hero and body replacements only on pages actually displaying them', () => {
    expect(changed({ ...initial, '/uploads/hero.png': 'replacement hero at the same URL' })).toEqual([origin + '/blog', origin + '/blog/custom'])
    expect(changed({ ...initial, '/uploads/body.png': 'replacement body at the same URL' })).toEqual([origin + '/blog/custom'])
  })
  it('detects shared logo/SVG and responsive derivative replacements on their rendered pages', () => {
    expect(changed({ ...initial, '/logo.png': 'replacement shared logo' })).toEqual(pages.map(page => origin + page.route))
    expect(changed({ ...initial, '/social.svg': '<svg>updated social image</svg>' })).toEqual([origin + '/', origin + '/blog'])
    expect(changed({ ...initial, '/blog/pipeline-640.webp': 'replacement small variant' })).toEqual([origin + '/', origin + '/blog/default'])
  })
  it('ignores unused fallback, related-link-only art, draft-only assets, CSS/docs and dates', () => {
    expect(changed({ ...initial, '/uploads/unused.png': 'unused replacement', '/uploads/draft.png': 'draft replacement', '/public/styles.css': 'new css', '/docs/guide.md': 'new docs' })).toEqual([])
    const noDefault = selected().find((page: AssetPage) => page.route === '/blog/custom')!
    expect(noDefault.renderedImageAssets.map((asset: { path: string }) => asset.path)).not.toContain('/blog/pipeline.jpg')
    const customOnly = [pages[2]], changedFallback = { ...initial, '/blog/pipeline.jpg': 'unused default replacement' }
    expect(createChangePlan(seedLedger(snapshot(selected(customOnly))), snapshot(selected(customOnly, changedFallback), B)).changes).toEqual([])
    const dated = structuredClone(pages); dated[0].updated = '2026-11-30'
    expect(createChangePlan(seedLedger(snapshot(selected())), snapshot(selected(dated), B)).changes).toEqual([])
  })
  it('detects a new authored image URL and excludes a now-unused former image', () => {
    const next = structuredClone(pages) as typeof pages
    const post = next[2].post as { featuredImage: { src: string } }
    post.featuredImage.src = '/uploads/new.png'; next[2].social = { 'og:image': origin + '/uploads/new.png' }
    const rendered = selected(next, { ...initial, '/uploads/new.png': 'new bytes' })
    expect(createChangePlan(seedLedger(snapshot(selected())), snapshot(rendered, B)).changes.map(item => item.url)).toEqual([origin + '/blog/custom'])
    expect(rendered[2].renderedImageAssets.map((asset: { path: string }) => asset.path)).not.toContain('/uploads/hero.png')
  })
  it('matches the real stock-alias fallback decision using supplied revision bytes, never current server imports', () => {
    const aliasPage = [{ route: '/blog/alias', post: { figure: 'pipeline', published: true, featuredImage: { src: '/uploads/pipeline.webp' }, body: [] } }]
    expect(selected(aliasPage)[0].renderedImageAssets.map((asset: { path: string }) => asset.path)).toContain('/blog/pipeline-640.webp')
    const replaced = selected(aliasPage, { ...initial, '/uploads/pipeline.webp': 'replacement custom upload' })
    expect(replaced[0].renderedImageAssets.map((asset: { path: string }) => asset.path)).toEqual(['/logo.png', '/uploads/pipeline.webp'])
  })
  it('never fetches external bytes and fails closed for a missing selected local asset', () => {
    const external = [{ route: '/external', post: { published: true, featuredImage: { src: 'https://external.invalid/hero.png' }, body: [] } }]
    expect(selected(external)[0].renderedImageAssets.map((asset: { path: string }) => asset.path)).toEqual(['/logo.png'])
    expect(() => selected(pages, { ...initial, '/uploads/hero.png': undefined } as unknown as Record<string, string>)).toThrow(/Missing fixture/)
  })
  it('distinguishes a generated image renderer fingerprint from downloaded image bytes', () => {
    const input = [{ route: '/', settings: { socialImage: '/opengraph-image' } }]
    const generated = (digest: string) => selectedPageImageAssets({ pages: input, origin, sharedImages: [], stockArt: {}, generatedImages: { '/opengraph-image': { kind: 'GENERATED_IMAGE_RENDERER_SOURCE', source: 'app/opengraph-image.tsx', sha256: digest } }, readAsset: () => { throw new Error('A generated route is not a public file') } })
    expect(generated(hash('old renderer'))[0].renderedImageAssets).toEqual([{ path: '/opengraph-image', kind: 'GENERATED_IMAGE_RENDERER_SOURCE', source: 'app/opengraph-image.tsx', sha256: hash('old renderer') }])
    expect(createChangePlan(seedLedger(snapshot(generated(hash('old renderer')))), snapshot(generated(hash('new renderer')), B)).changes).toHaveLength(1)
  })
  it('extracts literal shared image and SVG references without comments, arbitrary content or broad directory scans', () => {
    expect(literalPublicImagePaths('// "/not-rendered.png"\nconst icons = [{url:"/icon.svg"}]; const ui = <img src="/logo.png"/>')).toEqual(['/icon.svg', '/logo.png'])
  })
  it.each([1, 2])('requires explicit projection migration instead of notifying every URL from obsolete version %s', projectionVersion => {
    const old = { ...snapshot(selected()), projectionVersion }
    expect(() => validateSnapshot(old)).toThrow(/obsolete content projection/)
  })
})

describe('exact git revision asset reads', () => {
  it('pins committed image bytes despite a different current filesystem and a later image commit', async () => {
    const fixture = mkdtempSync(path.join(os.tmpdir(), 'indexnow-image-revision-')); roots.push(fixture)
    const repository = process.cwd()
    for (const dir of ['app', 'components', 'lib', 'content']) cpSync(path.join(repository, dir), path.join(fixture, dir), { recursive: true })
    const copyImages = (relative: string) => {
      for (const item of readdirSync(path.join(repository, relative), { withFileTypes: true })) {
        const file = `${relative}/${item.name}`
        if (item.isDirectory() && file !== 'public/admin') copyImages(file)
        else if (item.isFile() && /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(file)) { mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true }); cpSync(path.join(repository, file), path.join(fixture, file)) }
      }
    }
    copyImages('public')
    const git = (args: string[]) => execFileSync('git', args, { cwd: fixture, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
    git(['init', '-q', '-b', 'main']); git(['add', '.']); git(['-c', 'user.name=Owned QA fixture', '-c', 'user.email=qa@example.invalid', 'commit', '-qm', 'Owned image revision fixture'])
    const first = git(['rev-parse', 'HEAD']), before = await buildContentManifest({ projectRoot: fixture, sourceRef: first })
    const oldLogo = before.pages[0].renderedImageAssets.find((asset: { path: string }) => asset.path === '/logo.png')!
    const oldGenerated = before.pages[0].renderedImageAssets.find((asset: { path: string }) => asset.path === '/opengraph-image')!
    writeFileSync(path.join(fixture, 'public/logo.png'), Buffer.concat([readFileSync(path.join(fixture, 'public/logo.png')), Buffer.from('owned same-path replacement')]))
    const renderer = path.join(fixture, 'app/opengraph-image.tsx')
    writeFileSync(renderer, readFileSync(renderer, 'utf8').replace('Make your files smaller.', 'Owned replacement social image.'))
    const current = await buildContentManifest({ projectRoot: fixture }), stillFirst = await buildContentManifest({ projectRoot: fixture, sourceRef: first })
    expect(stillFirst.pages[0].renderedImageAssets).toEqual(before.pages[0].renderedImageAssets)
    expect(current.pages[0].renderedImageAssets.find((asset: { path: string }) => asset.path === '/logo.png')?.sha256).not.toBe(oldLogo.sha256)
    expect(current.pages[0].renderedImageAssets.find((asset: { path: string }) => asset.path === '/opengraph-image')?.sha256).not.toBe(oldGenerated.sha256)
    git(['add', 'public/logo.png', 'app/opengraph-image.tsx']); git(['-c', 'user.name=Owned QA fixture', '-c', 'user.email=qa@example.invalid', 'commit', '-qm', 'Owned image replacement'])
    const second = git(['rev-parse', 'HEAD']), after = await buildContentManifest({ projectRoot: fixture, sourceRef: second })
    const plan = createChangePlan(seedLedger(snapshotFromManifest(before, first)), snapshotFromManifest(after, second))
    const expectedUrls = before.pages.filter((page: AssetPage) => !page.canonical && page.kind !== 'alias').map((page: AssetPage) => new URL(page.route, before.origin).href).sort()
    expect(plan.changes.map(item => item.url).sort()).toEqual(expectedUrls)
    expect(plan.changes.every(item => item.type === 'updated')).toBe(true)
    expect(stillFirst.sourceRef).toBe(first); expect(after.sourceRef).toBe(second)
  }, 60000)
})
