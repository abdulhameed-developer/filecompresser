import { describe, expect, it, afterEach } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { inspectEditorialDelta, mergeEditorialValue, writeCandidateTree } from '../scripts/cms-batch/source.mjs'

const roots: string[] = []
const image = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex')
const post = (title: string, isPublished = true) => ({ title, description: 'A useful introduction to image file compression and practical choices.', published: isPublished, archived: false, date: '2026-11-21', updated: '2026-11-21', readingTime: '3 min', figure: 'pipeline', category: 'Images', body: [{ _template: 'p', text: 'A practical guide to private browser image processing.' }] })
function repository() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'filecompresser-source-test-')); roots.push(root)
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
  git('init', '-q'); git('config', 'user.name', 'CMS fixture'); git('config', 'user.email', 'fixture@example.invalid')
  const write = (file: string, value: object | Buffer | string) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n')
  }
  const commit = () => { git('add', '.'); git('commit', '-qm', 'Generated local fixture'); return git('rev-parse', 'HEAD') }
  write('application.js', 'trusted main code\n'); write('content/posts/guide.json', post('Original guide'))
  const initial = commit()
  return { root, git, write, commit, initial }
}
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('trusted CMS authoring snapshot adapter', () => {
  it('merges independent editorial fields while preserving application main and original checkouts', () => {
    const r = repository()
    r.git('checkout', '-qb', 'authoring'); r.write('content/posts/guide.json', { ...post('Author title'), description: 'A useful introduction to image file compression and practical choices.' }); const source = r.commit()
    r.git('checkout', '-qb', 'production', r.initial); r.write('application.js', 'new verified main code\n'); r.write('content/posts/guide.json', { ...post('Original guide'), readingTime: '4 min' }); const main = r.commit()
    const status = r.git('status', '--porcelain'), head = r.git('rev-parse', 'HEAD')
    const plan = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: r.initial, sourceRevision: source, mainRevision: main })
    expect(plan.eligiblePaths).toEqual(['content/posts/guide.json'])
    const tree = writeCandidateTree(r.root, main, plan.changes)
    expect(JSON.parse(r.git('show', `${tree}:content/posts/guide.json`))).toMatchObject({ title: 'Author title', readingTime: '4 min' })
    expect(r.git('show', `${tree}:application.js`)).toBe('new verified main code')
    expect(r.git('rev-parse', 'HEAD')).toBe(head); expect(r.git('status', '--porcelain')).toBe(status)
  })
  it('refuses conflicting concurrent main edits instead of overwriting them', () => {
    const r = repository()
    r.git('checkout', '-qb', 'authoring'); r.write('content/posts/guide.json', post('Author title')); const source = r.commit()
    r.git('checkout', '-qb', 'production', r.initial); r.write('content/posts/guide.json', post('Independent main title')); const main = r.commit()
    expect(() => inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: r.initial, sourceRevision: source, mainRevision: main })).toThrow(/Conflicting/)
    expect(JSON.parse(readFileSync(path.join(r.root, 'content/posts/guide.json'), 'utf8')).title).toBe('Independent main title')
  })
  it('excludes private draft text and draft-only uploads from a public batch', () => {
    const r = repository(); r.git('checkout', '-qb', 'authoring')
    r.write('content/posts/secret-draft.json', { ...post('Private draft', false), featuredImage: { src: '/uploads/private.png', alt: 'Draft art' } })
    r.write('public/uploads/private.png', image); const source = r.commit()
    const plan = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: r.initial, sourceRevision: source, mainRevision: r.initial })
    expect(plan.changes).toEqual([]); expect(plan.draftOnlyPaths).toEqual(['content/posts/secret-draft.json']); expect(plan.ignoredAssetPaths).toEqual(['public/uploads/private.png'])
    expect(writeCandidateTree(r.root, r.initial, plan.changes)).toBe(r.git('rev-parse', `${r.initial}^{tree}`))
  })
  it('does not expose new media referenced only by a preexisting main draft', () => {
    const r = repository()
    r.write('content/posts/main-draft.json', { ...post('Existing private draft', false), featuredImage: { src: '/uploads/private.png', alt: 'Draft only' } })
    const watermark = r.commit()
    r.write('public/uploads/private.png', image); const source = r.commit()
    const plan = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: watermark, sourceRevision: source, mainRevision: watermark })
    expect(plan.changes).toEqual([]); expect(plan.ignoredAssetPaths).toEqual(['public/uploads/private.png'])
  })
  it('unpublishes using previous public text and later republishes the entire captured draft plus its media', () => {
    const r = repository(); r.git('checkout', '-qb', 'authoring')
    r.write('content/posts/guide.json', { ...post('Private revised text', false), featuredImage: { src: '/uploads/later.png', alt: 'New published artwork' } }); r.write('public/uploads/later.png', image); const draft = r.commit()
    const unpublish = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: r.initial, sourceRevision: draft, mainRevision: r.initial })
    expect(unpublish.changes).toHaveLength(1)
    expect(JSON.parse(Buffer.from(unpublish.changes[0].content!, 'base64').toString())).toMatchObject({ title: 'Original guide', published: false })
    const tree = writeCandidateTree(r.root, r.initial, unpublish.changes)
    const main = r.git('commit-tree', tree, '-p', r.initial, '-m', 'Fixture public unpublication')
    r.write('content/posts/guide.json', { ...post('Private revised text'), featuredImage: { src: '/uploads/later.png', alt: 'New published artwork' } }); const published = r.commit()
    const plan = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: draft, sourceRevision: published, mainRevision: main })
    expect(plan.eligiblePaths).toEqual(['content/posts/guide.json', 'public/uploads/later.png'])
    const output = JSON.parse(Buffer.from(plan.changes.find(row => row.path.endsWith('.json'))!.content!, 'base64').toString())
    expect(output).toMatchObject({ title: 'Private revised text', published: true, featuredImage: { src: '/uploads/later.png' } })
  })
  it('captures B exactly while later C remains a separate pending source delta', () => {
    const r = repository(); r.git('checkout', '-qb', 'authoring')
    r.write('content/posts/guide.json', post('Batch B')); const b = r.commit()
    r.write('content/posts/guide.json', post('Next batch C')); const c = r.commit()
    const captured = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: r.initial, sourceRevision: b, mainRevision: r.initial })
    expect(JSON.parse(Buffer.from(captured.changes[0].content!, 'base64').toString()).title).toBe('Batch B')
    const tree = writeCandidateTree(r.root, r.initial, captured.changes), main = r.git('commit-tree', tree, '-p', r.initial, '-m', 'Fixture publish B')
    const pending = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: b, sourceRevision: c, mainRevision: main })
    expect(JSON.parse(Buffer.from(pending.changes[0].content!, 'base64').toString()).title).toBe('Next batch C')
  })
  it('ignores formatting-only JSON saves and preserves no-op state at the source tree level', () => {
    const r = repository(); r.write('content/posts/guide.json', JSON.stringify(post('Original guide'))); const source = r.commit()
    const plan = inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: r.initial, sourceRevision: source, mainRevision: r.initial })
    expect(plan.changedPaths).toEqual(['content/posts/guide.json']); expect(plan.changes).toEqual([])
  })
  it('rejects executable/non-editorial authoring paths, symlinks, invalid media and history rewind', () => {
    for (const kind of ['code', 'executable', 'symlink', 'invalid-media', 'unknown-record']) {
      const r = repository(); r.git('checkout', '-qb', 'authoring')
      if (kind === 'code') r.write('application.js', 'untrusted authoring code\n')
      if (kind === 'executable') { r.write('content/posts/guide.json', post('Changed')); r.git('update-index', '--chmod=+x', 'content/posts/guide.json') }
      if (kind === 'symlink') r.git('update-index', '--add', '--cacheinfo', `120000,${r.git('hash-object', '-w', '--stdin')},public/uploads/unsafe.png`)
      if (kind === 'invalid-media') r.write('public/uploads/fake.png', 'not an image')
      if (kind === 'unknown-record') r.write('content/pages/unknown.json', { title: 'Unknown' })
      // Commit index directly so executable/symlink modes are not normalized.
      r.git('add', '.'); if (kind === 'executable') r.git('update-index', '--chmod=+x', 'content/posts/guide.json')
      if (kind === 'symlink') r.git('update-index', '--add', '--cacheinfo', `120000,${r.git('hash-object', '-w', '--stdin')},public/uploads/unsafe.png`)
      r.git('commit', '-qm', 'Generated unsafe source'); const source = r.git('rev-parse', 'HEAD')
      expect(() => inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: r.initial, sourceRevision: source, mainRevision: r.initial })).toThrow()
      expect(() => inspectEditorialDelta({ repoRoot: r.root, watermarkRevision: source, sourceRevision: r.initial, mainRevision: r.initial })).toThrow(/history/)
    }
  })
  it('does not interpret JSON prototype keys while merging untrusted ordinary values', () => {
    const source = JSON.parse('{"__proto__":{"polluted":true},"value":"source"}')
    const result = mergeEditorialValue({ value: 'before' }, source, { value: 'before', main: true })
    expect(Object.getPrototypeOf(result)).toBeNull()
    expect(Object.hasOwn(result, '__proto__')).toBe(true)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })
})
