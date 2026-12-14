import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { buildContentManifest } from '../scripts/content-parity.mjs'
import { snapshotFromManifest, seedLedger, createChangePlan } from '../scripts/indexnow/core.mjs'

const A = 'a'.repeat(40), B = 'b'.repeat(40)
// Exact legacy source from 7d652a293eeae435f15bc35f4dc3e53d346320aa;
// the owned fixture must also work when that history is absent from checkout.
const LEGACY_BLOG_ART_SOURCE = [
  "import type { FigureId } from './blog'",
  'export const BLOG_ART: Record<FigureId, { alt: string; category: string; tools: string[] }> = {',
  "  pipeline: { alt: 'Paper files passing through a small processing machine inside a sculpted browser window.', category: 'Behind the tools', tools: ['compress', 'image-compressor'] },",
  "  sizebars: { alt: 'A brass scale comparing a paper stack with a compact folded file.', category: 'File size explained', tools: ['image-compressor', 'pdf-compressor'] },",
  "  qualitycurve: { alt: 'Three botanical image tiles with different levels of detail beside a quality dial.', category: 'Practical guide', tools: ['jpg-compressor', 'webp-compressor'] },",
  "  dataflow: { alt: 'A file protected by a glass screen inside a laptop-shaped courtyard.', category: 'Privacy', tools: ['compress', 'archive-compressor'] },",
  "  formattree: { alt: 'Photographic, transparent and compact file sculptures beside a browser doorway.', category: 'Format guide', tools: ['image-compressor', 'video-compressor', 'wav-compressor'] },",
  '}',
  "export const articleImage = (id: FigureId, social = false) => `/blog/${id}.${social ? 'jpg' : 'webp'}`",
  '',
].join('\n')
const LEGACY_BLOG_ART_SHA256 = 'd25f4d1a261327d75b468a0e04a8fadcdce6debce02381e549507f42a998fda0'
const article = 'content/posts/how-browser-compression-works.json', draft = 'content/posts/owned-draft-tools-fixture.json'
let fixture: string
let baseline: Awaited<ReturnType<typeof buildContentManifest>>
const originals = new Map<string, Buffer>()
const legacyFixturePaths: string[] = []
const ownedArticle = (figure: string) => ({ published: true, archived: false, title: 'Owned fallback resolver fixture', description: 'A complete independent article for revision-specific fallback checks.', date: '2026-09-04', readingTime: '3 min', figure, body: [{ _template: 'p', text: 'Keep the source and read [privacy](/privacy).' }] })
const git = (args: string[]) => execFileSync('git', args, { cwd: fixture, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const commit = (message: string) => { git(['add', '.']); git(['-c', 'user.name=Owned QA fixture', '-c', 'user.email=qa@example.invalid', 'commit', '-qm', message]); return git(['rev-parse', 'HEAD']) }
const manifest = () => buildContentManifest({ projectRoot: fixture })
const snapshot = (value: Awaited<ReturnType<typeof buildContentManifest>>, revision = A) => snapshotFromManifest(value, revision)
const changes = (after: Awaited<ReturnType<typeof buildContentManifest>>) => createChangePlan(seedLedger(snapshot(baseline)), snapshot(after, B)).changes
const edit = (file: string, update: (value: Record<string, unknown>) => void) => { const value = JSON.parse(readFileSync(path.join(fixture, file), 'utf8')); update(value); writeFileSync(path.join(fixture, file), JSON.stringify(value, null, 2) + '\n') }

beforeAll(async () => {
  fixture = mkdtempSync(path.join(os.tmpdir(), 'indexnow-article-tools-'))
  for (const dir of ['app', 'components', 'lib', 'content']) cpSync(path.join(process.cwd(), dir), path.join(fixture, dir), { recursive: true })
  const copyImages = (relative: string) => {
    for (const item of readdirSync(path.join(process.cwd(), relative), { withFileTypes: true })) {
      const file = `${relative}/${item.name}`
      if (item.isDirectory() && file !== 'public/admin') copyImages(file)
      else if (item.isFile() && /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(file)) { mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true }); cpSync(path.join(process.cwd(), file), path.join(fixture, file)) }
    }
  }
  copyImages('public')
  // Resolver fixtures must not require a live article to stay published or keep its illustration.
  writeFileSync(path.join(fixture, article), JSON.stringify(ownedArticle('pipeline'), null, 2) + '\n')
  // An owned draft: the test must not depend on any live article staying unpublished.
  writeFileSync(path.join(fixture, draft), JSON.stringify({ ...ownedArticle('qualitycurve'), published: false, relatedTools: ['png-compressor'] }, null, 2) + '\n')
  for (const file of [article, draft, 'lib/blog-art.ts', 'lib/blog-related-tools.mjs']) originals.set(file, readFileSync(path.join(fixture, file)))
  git(['init', '-q', '-b', 'main']); commit('Owned article CTA fixture')
  baseline = await manifest()
}, 30000)
afterEach(() => { for (const [file, bytes] of originals) writeFileSync(path.join(fixture, file), bytes); for (const file of legacyFixturePaths.splice(0)) rmSync(path.join(fixture, file)) })
afterAll(() => { if (fixture) rmSync(fixture, { recursive: true, force: true }) })

describe('effective published article tool notifications', () => {
  it('resolves default links independently of raw optional field representation', async () => {
    const expected = baseline.pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!.relatedTools
    expect(expected.map((tool: { slug: string }) => tool.slug)).toEqual(['compress', 'image-compressor'])
    for (const value of [[], ['compress', 'image-compressor']]) {
      edit(article, record => { record.relatedTools = value })
      const after = await manifest()
      expect(after.pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!.relatedTools).toEqual(expected)
      expect(changes(after)).toEqual([])
    }
  }, 30000)

  it('notifies only the article for a real published CTA change, preserving order and labels', async () => {
    edit(article, record => { record.relatedTools = ['png-compressor', 'pdf-compressor'] })
    const after = await manifest(), rendered = after.pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!
    expect(rendered.relatedTools).toEqual([{ slug: 'png-compressor', title: 'PNG Compressor' }, { slug: 'pdf-compressor', title: 'PDF Compressor' }])
    expect(changes(after).map(item => item.url)).toEqual(['https://filecompresser.com/blog/how-browser-compression-works'])
    edit(article, record => { record.relatedTools = ['pdf-compressor', 'png-compressor'] })
    const reordered = await manifest()
    expect(snapshot(reordered).contentDigest).not.toBe(snapshot(after).contentDigest)
  }, 30000)

  it('ignores draft-only article tool choices and never creates its public route', async () => {
    edit(draft, record => { record.relatedTools = ['pdf-compressor'] })
    const after = await manifest()
    expect(after.canonicalRoutes).not.toContain('/blog/owned-draft-tools-fixture')
    expect(changes(after)).toEqual([])
  }, 30000)

  it('loads legacy defaults and a newer resolver from their requested Git revisions, not the current filesystem', async () => {
    expect(createHash('sha256').update(LEGACY_BLOG_ART_SOURCE).digest('hex')).toBe(LEGACY_BLOG_ART_SHA256)
    for (const figure of ['pipeline', 'sizebars', 'qualitycurve', 'dataflow', 'formattree']) {
      const file = `content/posts/owned-legacy-${figure}.json`
      writeFileSync(path.join(fixture, file), JSON.stringify(ownedArticle(figure), null, 2) + '\n'); legacyFixturePaths.push(file)
    }
    writeFileSync(path.join(fixture, 'lib/blog-art.ts'), LEGACY_BLOG_ART_SOURCE); rmSync(path.join(fixture, 'lib/blog-related-tools.mjs'))
    const legacy = commit('Owned legacy art-only fallback revision')
    writeFileSync(path.join(fixture, 'lib/blog-art.ts'), originals.get('lib/blog-art.ts')!)
    const helper = originals.get('lib/blog-related-tools.mjs')!.toString('utf8').replace("pipeline: Object.freeze(['compress', 'image-compressor'])", "pipeline: Object.freeze(['png-compressor'])")
    expect(helper).not.toBe(originals.get('lib/blog-related-tools.mjs')!.toString('utf8'))
    writeFileSync(path.join(fixture, 'lib/blog-related-tools.mjs'), helper)
    const newer = commit('Owned changed fallback revision')
    const currentHelper = helper.replace("pipeline: Object.freeze(['png-compressor'])", "pipeline: Object.freeze(['pdf-compressor'])")
    expect(currentHelper).not.toBe(helper)
    writeFileSync(path.join(fixture, 'lib/blog-related-tools.mjs'), currentHelper)
    const oldManifest = await buildContentManifest({ projectRoot: fixture, sourceRef: legacy }), newManifest = await buildContentManifest({ projectRoot: fixture, sourceRef: newer })
    const legacyDefaults: Record<string, string[]> = {
      pipeline: ['compress', 'image-compressor'],
      sizebars: ['image-compressor', 'pdf-compressor'],
      qualitycurve: ['jpg-compressor', 'webp-compressor'],
      dataflow: ['compress', 'archive-compressor'],
      formattree: ['image-compressor', 'video-compressor', 'wav-compressor'],
    }
    for (const [figure, expected] of Object.entries(legacyDefaults)) {
      const page = oldManifest.pages.find((page: { route: string }) => page.route === `/blog/owned-legacy-${figure}`)
      expect(page).toBeDefined()
      expect(page!.relatedTools.map((tool: { slug: string }) => tool.slug)).toEqual(expected)
    }
    expect(oldManifest.pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!.relatedTools.map((tool: { slug: string }) => tool.slug)).toEqual(['compress', 'image-compressor'])
    expect(newManifest.pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!.relatedTools.map((tool: { slug: string }) => tool.slug)).toEqual(['png-compressor'])
    expect((await manifest()).pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!.relatedTools.map((tool: { slug: string }) => tool.slug)).toEqual(['pdf-compressor'])
    const expectedChanged = oldManifest.pages.filter((page: { kind: string; post?: { figure: string; relatedTools?: string[] }; relatedTools?: { slug: string }[] }) => {
      if (page.kind !== 'post' || !page.post) return false
      const expectedNew = page.post.relatedTools?.length ? page.post.relatedTools : page.post.figure === 'pipeline' ? ['png-compressor'] : legacyDefaults[page.post.figure]
      return JSON.stringify(page.relatedTools!.map(tool => tool.slug)) !== JSON.stringify(expectedNew)
    }).map((page: { route: string }) => oldManifest.origin + page.route).sort()
    expect(createChangePlan(seedLedger(snapshotFromManifest(oldManifest, legacy)), snapshotFromManifest(newManifest, newer)).changes.map(item => item.url).sort()).toEqual(expectedChanged)
  }, 30000)
})
