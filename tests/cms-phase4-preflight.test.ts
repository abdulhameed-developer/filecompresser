import { afterEach, describe, expect, it } from 'vitest'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { checkCmsContent } from '../scripts/check-cms-content.mjs'

const temporary: string[] = []
afterEach(() => temporary.splice(0).forEach(root => rmSync(root, { recursive: true, force: true })))
function project() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'filecompresser-editorial-preflight-')); temporary.push(root)
  cpSync('content', path.join(root, 'content'), { recursive: true })
  mkdirSync(path.join(root, 'public'), { recursive: true })
  for (const folder of ['uploads', 'blog']) if (existsSync(`public/${folder}`)) cpSync(`public/${folder}`, path.join(root, 'public', folder), { recursive: true })
  for (const name of ['about', 'blog', 'contact', 'privacy', 'terms', 'disclaimer', 'sitemap']) { mkdirSync(path.join(root, 'app', name), { recursive: true }); writeFileSync(path.join(root, 'app', name, 'page.tsx'), '') }
  writeFileSync(path.join(root, 'app', 'opengraph-image.tsx'), '')
  return root
}
function edit(root: string, relative: string, change: (value: Record<string, unknown>) => Record<string, unknown>) {
  const filename = path.join(root, relative)
  writeFileSync(filename, JSON.stringify(change(JSON.parse(readFileSync(filename, 'utf8'))), null, 2) + '\n')
}
function hashes(root: string): [string, string][] {
  const result: [string, string][] = []
  const walk = (directory: string) => { for (const entry of readdirSync(directory, { withFileTypes: true })) { const filename = path.join(directory, entry.name); if (entry.isDirectory()) walk(filename); else result.push([path.relative(root, filename), createHash('sha256').update(readFileSync(filename)).digest('hex')]) } }
  walk(root); return result.sort(([a], [b]) => a.localeCompare(b))
}

function inventory(root: string, files = hashes(root)) {
  const records = files.map(([filename]) => filename).filter(filename => filename.startsWith(`content${path.sep}`) && filename.endsWith('.json'))
  const publishedPosts = records.filter(filename => {
    if (!filename.startsWith(path.join('content', 'posts') + path.sep)) return false
    const value = JSON.parse(readFileSync(path.join(root, filename), 'utf8'))
    return value.published === true && value.archived !== true
  }).length
  return { records: records.length, publishedPosts }
}

describe('complete semantic preflight runs before the CMS index/build', () => {
  it('checks all actual records, routes, references and media without modifying source', async () => {
    const root = project(), before = hashes(root)
    await expect(checkCmsContent(root)).resolves.toMatchObject({ passed: true, ...inventory(root, before), assetsChecked: true, canonicalRoutes: expect.arrayContaining(['/', '/png-compressor', '/blog/how-browser-compression-works']) })
    expect(hashes(root)).toEqual(before)
  })
  it('checks a legitimate added draft and its later published route without modifying either source state', async () => {
    const root = project(), initialFiles = hashes(root), expected = inventory(root, initialFiles)
    const initial = await checkCmsContent(root)
    expect(hashes(root)).toEqual(initialFiles)
    const filename = path.join(root, 'content/posts/owned-preflight-new-guide.json')
    expect(existsSync(filename)).toBe(false)
    const draft = { ...JSON.parse(readFileSync(path.join(root, 'content/posts/honest-file-size-reporting.json'), 'utf8')), published: false, archived: false, title: 'An owned unpublished guide for semantic checks' }
    writeFileSync(filename, JSON.stringify(draft, null, 2) + '\n')
    const draftFiles = hashes(root)
    await expect(checkCmsContent(root)).resolves.toMatchObject({ passed: true, records: expected.records + 1, publishedPosts: expected.publishedPosts, canonicalRoutes: initial.canonicalRoutes, assetsChecked: true })
    expect(hashes(root)).toEqual(draftFiles)
    writeFileSync(filename, JSON.stringify({ ...draft, published: true }, null, 2) + '\n')
    const publishedFiles = hashes(root)
    await expect(checkCmsContent(root)).resolves.toMatchObject({ passed: true, records: expected.records + 1, publishedPosts: expected.publishedPosts + 1, canonicalRoutes: [...initial.canonicalRoutes, '/blog/owned-preflight-new-guide'].sort(), assetsChecked: true })
    expect(hashes(root)).toEqual(publishedFiles)
  })
  it.each([
    ['missing internal page', 'content/tools/png-compressor.json', (value: Record<string, unknown>) => ({ ...value, links: [{ label: 'Read', href: '/blog/not-a-page' }] }), /png-compressor\.json:links\[0\]\.href/],
    ['missing image', 'content/posts/how-browser-compression-works.json', (value: Record<string, unknown>) => ({ ...value, featuredImage: { src: '/uploads/not-a-file.png', alt: 'A diagram.' } }), /featuredImage\.src.*missing/],
    ['future date', 'content/posts/how-browser-compression-works.json', (value: Record<string, unknown>) => ({ ...value, updated: '2099-01-01' }), /updated.*future/],
    ['unsafe numbered item', 'content/posts/how-browser-compression-works.json', (value: Record<string, unknown>) => ({ ...value, body: [{ _template: 'ol', items: ['Read [this](javascript:alert(1))'] }] }), /body\[0\]\.items\[0\]/],
    ['empty SEO', 'content/pages/about.json', (value: Record<string, unknown>) => ({ ...value, seoTitle: '' }), /seoTitle/],
  ] as const)('rejects %s with the exact record/field before indexing', async (_label, filename, change, message) => {
    const root = project(); edit(root, filename, change)
    await expect(checkCmsContent(root)).rejects.toThrow(message)
  })
  it('keeps drafts excluded and rejects links to draft/archived destinations', async () => {
    const root = project()
    edit(root, 'content/posts/how-browser-compression-works.json', value => ({ ...value, published: false, description: '', body: [] }))
    await expect(checkCmsContent(root)).rejects.toThrow(/not an existing published canonical page/)
  })
  it('validates redirect loops and final destinations through the same shared policy', async () => {
    const root = project()
    edit(root, 'content/redirects/rules.json', () => ({ rules: [{ from: '/old-guide', to: '/png-compressor' }] }))
    await expect(checkCmsContent(root)).resolves.toMatchObject({ passed: true })
    edit(root, 'content/redirects/rules.json', () => ({ rules: [{ from: '/old-guide', to: '/other-guide' }, { from: '/other-guide', to: '/old-guide' }] }))
    await expect(checkCmsContent(root)).rejects.toThrow(/redirect loop/)
  })
  it('rejects unknown records, nested filenames and missing required page records', async () => {
    const root = project()
    writeFileSync(path.join(root, 'content/tools/unknown-tool.json'), '{}')
    await expect(checkCmsContent(root)).rejects.toThrow(/not a supported page/)
    rmSync(path.join(root, 'content/tools/unknown-tool.json'))
    mkdirSync(path.join(root, 'content/posts/nested'))
    writeFileSync(path.join(root, 'content/posts/nested/guide.json'), '{}')
    await expect(checkCmsContent(root)).rejects.toThrow(/nested content folders/)
    rmSync(path.join(root, 'content/posts/nested'), { recursive: true })
    rmSync(path.join(root, 'content/pages/about.json'))
    await expect(checkCmsContent(root)).rejects.toThrow(/about\.json.*missing/)
  })
  it('wires semantic checks into the existing pre-index command rather than only an optional report', () => {
    const root = project()
    edit(root, 'content/tools/png-compressor.json', value => ({ ...value, links: [{ label: 'Read', href: '/missing' }] }))
    let failure: { status?: number; stderr?: Buffer } | undefined
    try { execFileSync(process.execPath, [path.resolve('scripts/check-cms-inputs.mjs')], { cwd: root, stdio: 'pipe' }) } catch (error) { failure = error as typeof failure }
    expect(failure?.status).toBe(1)
    expect(failure?.stderr?.toString()).toContain('content/tools/png-compressor.json:links[0].href')
    expect(failure?.stderr?.toString()).not.toContain('Read')
  })
})
