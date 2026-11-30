import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { buildContentManifest } from '../scripts/content-parity.mjs'
import { snapshotFromManifest, seedLedger, createChangePlan } from '../scripts/indexnow/core.mjs'

const W = '7d652a293eeae435f15bc35f4dc3e53d346320aa', A = 'a'.repeat(40), B = 'b'.repeat(40)
const article = 'content/posts/how-browser-compression-works.json', draft = 'content/posts/png-lossless-smart-maximum-measured.json'
let fixture: string
let baseline: Awaited<ReturnType<typeof buildContentManifest>>
const originals = new Map<string, Buffer>()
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
  for (const file of [article, draft, 'lib/blog-art.ts', 'lib/blog-related-tools.mjs']) originals.set(file, readFileSync(path.join(fixture, file)))
  git(['init', '-q', '-b', 'main']); commit('Owned article CTA fixture')
  baseline = await manifest()
}, 30000)
afterEach(() => { for (const [file, bytes] of originals) writeFileSync(path.join(fixture, file), bytes) })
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
    expect(after.canonicalRoutes).not.toContain('/blog/png-lossless-smart-maximum-measured')
    expect(changes(after)).toEqual([])
  }, 30000)

  it('loads legacy defaults and a newer resolver from their requested Git revisions, not the current filesystem', async () => {
    const art = execFileSync('git', ['show', `${W}:lib/blog-art.ts`], { encoding: 'utf8' })
    writeFileSync(path.join(fixture, 'lib/blog-art.ts'), art); rmSync(path.join(fixture, 'lib/blog-related-tools.mjs'))
    const legacy = commit('Owned legacy art-only fallback revision')
    writeFileSync(path.join(fixture, 'lib/blog-art.ts'), originals.get('lib/blog-art.ts')!)
    const helper = originals.get('lib/blog-related-tools.mjs')!.toString('utf8').replace("pipeline: Object.freeze(['compress', 'image-compressor'])", "pipeline: Object.freeze(['png-compressor'])")
    expect(helper).not.toBe(originals.get('lib/blog-related-tools.mjs')!.toString('utf8'))
    writeFileSync(path.join(fixture, 'lib/blog-related-tools.mjs'), helper)
    const newer = commit('Owned changed fallback revision')
    const oldManifest = await buildContentManifest({ projectRoot: fixture, sourceRef: legacy }), newManifest = await buildContentManifest({ projectRoot: fixture, sourceRef: newer })
    expect(oldManifest.pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!.relatedTools.map((tool: { slug: string }) => tool.slug)).toEqual(['compress', 'image-compressor'])
    expect(newManifest.pages.find((page: { route: string }) => page.route === '/blog/how-browser-compression-works')!.relatedTools.map((tool: { slug: string }) => tool.slug)).toEqual(['png-compressor'])
    expect(createChangePlan(seedLedger(snapshotFromManifest(oldManifest, legacy)), snapshotFromManifest(newManifest, newer)).changes.map(item => item.url)).toEqual(['https://filecompresser.com/blog/how-browser-compression-works'])
  }, 30000)
})
