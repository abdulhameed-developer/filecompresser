import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readlinkSync, rmSync, symlinkSync, existsSync, lstatSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { reviewBranch, reviewBuildPolicy, reviewPreviewUrl } from '../scripts/review-publish/policy.mjs'
import { changedDraftSlugs, materializeReviewDrafts, prepareReviewWorkspace } from '../scripts/review-publish/prepare.mjs'
import { inspectReviewExport, reviewOutputPath, stageReviewDependencies, reviewArtifactMetadata } from '../scripts/review-publish/build.mjs'
import ReviewPreviewNotice from '../components/ReviewPreviewNotice'
import { inventoryCmsDependencies } from '../scripts/cms-security/install.mjs'

const roots: string[] = []
const temp = () => { const root = mkdtempSync(path.join(os.tmpdir(), 'review-policy-test-')); roots.push(root); return root }
function write(root: string, relative: string, body: string) { const file = path.join(root, relative); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, body); return file }
const policy = { branch: 'review/editorial', origin: 'http://127.0.0.1:3398', accessVerified: false }
const validPage = '<!doctype html><html><head><meta name="robots" content="noindex, nofollow"></head><body>Draft preview</body></html>'
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); vi.unstubAllEnvs() })

describe('explicit Access-gated review build policy', () => {
  it('allows loopback without pretending local output is an Access-protected hosted preview', () => {
    expect(reviewBuildPolicy(policy)).toMatchObject({ local: true, remote: false, indexable: false, draftOutputRequiresAccess: false })
  })

  it('requires verified Access before producing remote draft output', () => {
    const remote = { ...policy, origin: 'https://review-editorial.filecompresser.pages.dev' }
    expect(() => reviewBuildPolicy(remote)).toThrow(/Access/)
    expect(reviewBuildPolicy({ ...remote, accessVerified: true })).toMatchObject({ remote: true, indexable: false, draftOutputRequiresAccess: true })
    expect(reviewPreviewUrl('review/editorial')).toBe(remote.origin)
  })

  it('allows an explicitly published-only remote bootstrap without claiming Access verification', () => {
    const bootstrap = { ...policy, origin: 'https://review-editorial.filecompresser.pages.dev', publishedOnlyBootstrap: true }
    expect(reviewBuildPolicy(bootstrap)).toMatchObject({ remote: true, indexable: false, publishedOnlyBootstrap: true, draftOutputAllowed: false })
    const root = temp(), target = path.join(temp(), 'bootstrap'), draft = '{"title":"Unpublished original","published":false}'
    write(root, 'content/posts/draft.json', draft)
    const result = prepareReviewWorkspace({ ...bootstrap, sourceRoot: root, destination: target, files: ['content/posts/draft.json'], draftSlugs: [] })
    expect(result.drafts).toEqual([])
    expect(result.unrenderedDraftRoutes).toEqual(['/blog/draft'])
    expect(readFileSync(path.join(target, 'content/posts/draft.json'), 'utf8')).toBe(draft)
    expect(readFileSync(path.join(root, 'content/posts/draft.json'), 'utf8')).toBe(draft)
    expect(() => prepareReviewWorkspace({ ...bootstrap, sourceRoot: root, destination: path.join(temp(), 'forbidden'), files: ['content/posts/draft.json'], draftSlugs: ['draft'] })).toThrow(/zero drafts/)
    const metadata = (input: typeof bootstrap & { accessVerified?: boolean }) => reviewArtifactMetadata({ kind: 'ISOLATED_REVIEW_PREVIEW_NOT_PRODUCTION', sourceIdentity: { baseCommit: 'a'.repeat(40) }, policy: reviewBuildPolicy(input), draftRoutes: [] })
    expect(metadata(bootstrap)).toMatchObject({ indexable: false, publishedOnlyBootstrap: true, accessProtectionOperatorVerified: false })
    expect(metadata({ ...bootstrap, accessVerified: true })).toMatchObject({ accessProtectionOperatorVerified: true })
    expect(metadata({ ...bootstrap, origin: policy.origin })).toMatchObject({ accessProtectionOperatorVerified: false })
  })

  it.each(['main', '', 'review//draft', 'review/../draft', 'review/.draft', 'review/foo.lock/draft', 'review/draft.', 'review/draft/'])('rejects invalid or protected branch %s', branch => {
    expect(() => reviewBranch(branch)).toThrow()
  })

  it.each(['https://filecompresser.com', 'https://www.filecompresser.com', 'https://filecompresser.pages.dev', 'https://unrelated.pages.dev', 'https://review.filecompresser.pages.dev/path', 'https://review.filecompresser.pages.dev?token=x', 'http://192.168.1.5:3000', 'https://a@review.filecompresser.pages.dev'])('refuses output to unverified/public origins %s', origin => {
    expect(() => reviewBuildPolicy({ ...policy, origin, accessVerified: true })).toThrow()
  })
})

describe('isolated actual-renderer draft copy', () => {
  it('renders selected existing drafts from a copy while preserving exact original bytes and files', () => {
    const root = temp(), target = path.join(temp(), 'isolated'), draft = '{"title":"Genuine draft","published":false,"body":[]}'
    write(root, 'content/posts/genuine-draft.json', draft); write(root, 'app/page.tsx', 'existing implementation'); write(root, '.env.example', 'PUBLIC_EXAMPLE=value\n')
    const result = prepareReviewWorkspace({ ...policy, sourceRoot: root, destination: target, files: ['content/posts/genuine-draft.json', 'app/page.tsx', '.env.example'], draftSlugs: ['genuine-draft', 'genuine-draft'] })
    expect(result.originalSourceUnchanged).toBe(true)
    expect(readFileSync(path.join(root, 'content/posts/genuine-draft.json'), 'utf8')).toBe(draft)
    expect(JSON.parse(readFileSync(path.join(target, 'content/posts/genuine-draft.json'), 'utf8'))).toEqual({ title: 'Genuine draft', published: true, body: [] })
    expect(result.drafts.map(item => item.route)).toEqual(['/blog/genuine-draft'])
    expect(readFileSync(path.join(target, 'app/page.tsx'), 'utf8')).toBe('existing implementation')
    expect(existsSync(path.join(target, '.env'))).toBe(false)
  })

  it('selects only changed nonarchived drafts and never invents a missing article', () => {
    const records: Record<string, { published: boolean; archived?: boolean }> = {
      'content/posts/draft.json': { published: false }, 'content/posts/public.json': { published: true }, 'content/posts/archive.json': { published: false, archived: true },
    }
    expect(changedDraftSlugs({ changedPaths: [...Object.keys(records), 'content/posts/missing.json', 'content/home/home.json'], readRecord: (file: string) => records[file] })).toEqual(['draft'])
    const root = temp()
    expect(() => materializeReviewDrafts(root, ['missing'])).toThrow(/regular record/)
    write(root, 'content/posts/public.json', '{"published":true}')
    write(root, 'content/posts/archive.json', '{"published":false,"archived":true}')
    expect(() => materializeReviewDrafts(root, ['public'])).toThrow(/unpublished/)
    expect(() => materializeReviewDrafts(root, ['archive'])).toThrow(/Archived/)
    expect(() => materializeReviewDrafts(root, ['../escape'])).toThrow(/valid article/)
  })

  it.each(['.env', '.env.local', 'content/.env.production', '../outside', '/absolute', '.git/config', 'node_modules/code.js', 'out/index.html', '.qa-results/private.json', 'a/./file', 'a\\file'])('refuses private, generated or ambiguous source path %s before copying', relative => {
    const root = temp(), target = path.join(temp(), 'isolated')
    expect(() => prepareReviewWorkspace({ ...policy, sourceRoot: root, destination: target, files: [relative], draftSlugs: [] })).toThrow()
    expect(existsSync(target)).toBe(false)
  })

  it('refuses source and destination symlinks and a workspace inside public assets', () => {
    const root = temp(), outside = temp(), target = path.join(temp(), 'isolated')
    write(outside, 'secret.json', '{}'); symlinkSync(outside, path.join(root, 'content'), 'dir')
    expect(() => prepareReviewWorkspace({ ...policy, sourceRoot: root, destination: target, files: ['content/secret.json'], draftSlugs: [] })).toThrow(/ancestors/)
    write(root, 'safe.txt', 'safe'); symlinkSync(outside, path.join(root, 'linked'), 'dir')
    expect(() => prepareReviewWorkspace({ ...policy, sourceRoot: root, destination: path.join(root, 'linked/new'), files: ['safe.txt'], draftSlugs: [] })).toThrow()
    expect(() => prepareReviewWorkspace({ ...policy, sourceRoot: root, destination: path.join(root, 'public/new'), files: ['safe.txt'], draftSlugs: [] })).toThrow(/production source/)
    const linkedParent = path.join(temp(), 'link'); symlinkSync(outside, linkedParent, 'dir')
    expect(() => prepareReviewWorkspace({ ...policy, sourceRoot: root, destination: path.join(linkedParent, 'new'), files: ['safe.txt'], draftSlugs: [] })).toThrow(/destination ancestors/)
  })

  it('limits final draft output to generated out or new private evidence with real ancestors', () => {
    const root = temp()
    expect(reviewOutputPath(root, path.join(root, 'out'))).toBe(path.join(root, 'out'))
    expect(reviewOutputPath(root, path.join(root, '.qa-results/new'))).toBe(path.join(root, '.qa-results/new'))
    expect(() => reviewOutputPath(root, path.join(root, 'public/drafts'))).toThrow(/Preview output/)
    mkdirSync(path.join(root, '.qa-results/old'), { recursive: true })
    expect(() => reviewOutputPath(root, path.join(root, '.qa-results/old'))).toThrow(/never overwritten/)
    symlinkSync(temp(), path.join(root, '.qa-results/link'), 'dir')
    expect(() => reviewOutputPath(root, path.join(root, '.qa-results/link/new'))).toThrow(/ancestors/)
  })

  it('stages private real packages and scopes with a real isolated codec cache, preserving the actual CMS inventory', () => {
    const root = temp(), workspace = temp(), archive = 'a'.repeat(64) + '.tar.gz'
    write(root, 'node_modules/next/package.json', '{}')
    mkdirSync(path.join(root, 'node_modules/.bin')); symlinkSync('../next/package.json', path.join(root, 'node_modules/.bin/next-fixture'))
    write(root, 'node_modules/@tinacms/cli/package.json', '{"name":"@tinacms/cli","version":"4.0.5"}')
    write(root, 'node_modules/.cache/filecompresser-codecs/' + archive, 'pinned archive bytes verified again by the existing codec checker')
    stageReviewDependencies(root, workspace)
    expect(lstatSync(path.join(workspace, 'node_modules')).isSymbolicLink()).toBe(false)
    expect(lstatSync(path.join(workspace, 'node_modules/next')).isSymbolicLink()).toBe(false)
    expect(lstatSync(path.join(workspace, 'node_modules/@tinacms')).isSymbolicLink()).toBe(false)
    expect(lstatSync(path.join(workspace, 'node_modules/@tinacms/cli')).isSymbolicLink()).toBe(false)
    expect(inventoryCmsDependencies(workspace).consumers).toContainEqual({ name: '@tinacms/cli', version: '4.0.5', nodePath: 'node_modules/@tinacms/cli' })
    expect(readlinkSync(path.join(workspace, 'node_modules/.bin/next-fixture'))).toBe('../next/package.json')
    writeFileSync(path.join(workspace, 'node_modules/next/package.json'), '{"owned":"private copy"}')
    expect(readFileSync(path.join(root, 'node_modules/next/package.json'), 'utf8')).toBe('{}')
    const copy = path.join(workspace, 'node_modules/.cache/filecompresser-codecs/' + archive)
    expect(lstatSync(path.dirname(copy)).isSymbolicLink()).toBe(false)
    expect(lstatSync(copy).isSymbolicLink()).toBe(false)
    expect(readFileSync(copy, 'utf8')).toBe(readFileSync(path.join(root, 'node_modules/.cache/filecompresser-codecs/' + archive), 'utf8'))
    expect(() => stageReviewDependencies(root, workspace)).toThrow(/fresh/)
  })
})

describe('actual exported review safeguards', () => {
  function exported() { const root = temp(); write(root, 'index.html', validPage); write(root, 'blog/genuine-draft.html', validPage); write(root, 'robots.txt', 'User-agent: *\nDisallow: /\n'); return root }
  it('checks every actual HTML page, complete selected draft route and no local admin', () => {
    expect(inspectReviewExport(exported(), ['/blog/genuine-draft'], ['/blog/unselected-draft'])).toEqual({ htmlPages: 2, noindexChecked: 2, renderedDraftRoutes: ['/blog/genuine-draft'], absentDraftRoutes: ['/blog/unselected-draft'], adminAbsent: true })
  })
  it('refuses an unselected draft page even when that leaked page carries noindex', () => {
    expect(() => inspectReviewExport(exported(), [], ['/blog/genuine-draft'])).toThrow(/unexpectedly rendered/)
  })
  it.each(['<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex"><meta name="GoogleBot" content="INDEX, FOLLOW">', '<meta name="robots" content="noindex"><meta name="bingbot" content="index">'])('refuses a review page with unsafe robot metadata', markup => {
    const root = exported(); write(root, 'blog/genuine-draft.html', `<html><head>${markup}</head></html>`)
    expect(() => inspectReviewExport(root)).toThrow(/noindex/)
  })
  it('refuses a missing draft, local-mode admin or crawlable robots file', () => {
    const missing = exported(); expect(() => inspectReviewExport(missing, ['/blog/not-rendered'])).toThrow(/actually rendered/)
    const admin = exported(); write(admin, 'admin/index.html', validPage); expect(() => inspectReviewExport(admin)).toThrow(/admin/)
    const robots = exported(); write(robots, 'robots.txt', 'User-agent: *\nAllow: /'); expect(() => inspectReviewExport(robots)).toThrow(/disallow/)
  })
  it('adds an honest server-only review notice only in review mode', () => {
    vi.stubEnv('FILECOMPRESSER_REVIEW_PREVIEW', 'false'); expect(renderToStaticMarkup(<ReviewPreviewNotice />)).toBe('')
    vi.stubEnv('FILECOMPRESSER_REVIEW_PREVIEW', 'true'); const markup = renderToStaticMarkup(<ReviewPreviewNotice />)
    expect(markup).toContain('aria-label="Content review preview"'); expect(markup).toContain('Unpublished content may appear here.')
    expect(markup).not.toContain('<script')
  })
})
