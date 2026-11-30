import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, rmSync, lstatSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { JSDOM } from 'jsdom'
import { reviewBuildPolicy } from './policy.mjs'
import { changedDraftSlugs, prepareReviewWorkspace } from './prepare.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 12000000 })

export function reviewArtifactMetadata({ kind, sourceIdentity, policy, draftRoutes }) {
  return { kind, sourceIdentity, branch: policy.branch, draftRoutes, indexable: false, publishedOnlyBootstrap: policy.publishedOnlyBootstrap, accessProtectionOperatorVerified: policy.accessProtectionOperatorVerified }
}

/** Make private real package copies: both the CMS inventory and notice collector
 * deliberately reject linked package roots. Preserve normal relative .bin links,
 * never share writable hardlinks, and copy only the pinned codec archive cache. */
export function stageReviewDependencies(sourceRoot, workspace) {
  const source = path.join(sourceRoot, 'node_modules'), target = path.join(workspace, 'node_modules')
  if (!lstatSync(source).isDirectory() || lstatSync(source).isSymbolicLink() || existsSync(target)) throw new Error('Use the installed real dependency directory and a fresh review workspace.')
  mkdirSync(target)
  for (const entry of readdirSync(source)) {
    if (entry === '.cache') continue
    const from = path.join(source, entry), to = path.join(target, entry)
    // Keep the CMS inventory's normal real-directory scope traversal.
    if (entry.startsWith('@')) {
      if (!lstatSync(from).isDirectory() || lstatSync(from).isSymbolicLink()) throw new Error('Installed package scopes must be real directories.')
      mkdirSync(to)
      for (const pkg of readdirSync(from)) {
        const packageRoot = path.join(from, pkg)
        if (!lstatSync(packageRoot).isDirectory() || lstatSync(packageRoot).isSymbolicLink()) throw new Error('Installed package roots must be real directories.')
        cpSync(packageRoot, path.join(to, pkg), { recursive: true, verbatimSymlinks: true })
      }
    } else {
      if (entry !== '.bin' && lstatSync(from).isSymbolicLink()) throw new Error('Installed package roots must be real directories.')
      cpSync(from, to, { recursive: true, verbatimSymlinks: true })
    }
  }
  const cache = path.join(source, '.cache/filecompresser-codecs')
  if (existsSync(cache)) {
    for (const component of [path.join(source, '.cache'), cache]) if (!lstatSync(component).isDirectory() || lstatSync(component).isSymbolicLink()) throw new Error('The source codec cache must use real directories.')
    const destination = path.join(target, '.cache/filecompresser-codecs')
    mkdirSync(destination, { recursive: true, mode: 0o700 })
    for (const entry of readdirSync(cache)) {
      if (!/^[a-f0-9]{64}\.tar\.gz$/.test(entry)) continue
      const file = path.join(cache, entry)
      if (!lstatSync(file).isFile() || lstatSync(file).isSymbolicLink()) throw new Error('The pinned codec cache must contain a regular archive.')
      cpSync(file, path.join(destination, entry))
    }
  }
}

export function reviewOutputPath(sourceRoot, outputDirectory) {
  const root = path.resolve(sourceRoot), target = path.resolve(outputDirectory)
  if (target !== path.join(root, 'out') && !target.startsWith(path.join(root, '.qa-results') + path.sep)) throw new Error('Preview output must be the explicit generated out directory or a new private project evidence directory.')
  for (let ancestor = target; ancestor !== path.dirname(ancestor); ancestor = path.dirname(ancestor)) {
    if (existsSync(ancestor) && (!lstatSync(ancestor).isDirectory() || lstatSync(ancestor).isSymbolicLink())) throw new Error('Preview output ancestors must be real directories, never symbolic links.')
  }
  if (existsSync(target) && target !== path.join(root, 'out')) throw new Error('Existing preview evidence is never overwritten.')
  return target
}

export function inspectReviewExport(directory, expectedRoutes = [], forbiddenRoutes = []) {
  const documents = []
  const walk = current => {
    for (const item of readdirSync(current, { withFileTypes: true })) {
      const file = path.join(current, item.name)
      if (item.isDirectory()) walk(file)
      else if (item.isFile() && item.name.endsWith('.html')) documents.push(file)
    }
  }
  if (existsSync(path.join(directory, 'admin'))) throw new Error('A draft preview must not include a local-mode Tina admin bundle.')
  walk(directory)
  if (!documents.length) throw new Error('The actual renderer produced no review pages.')
  for (const file of documents) {
    const dom = new JSDOM(readFileSync(file, 'utf8'))
    const robots = [...dom.window.document.querySelectorAll('meta[name="robots" i]')].map(node => node.getAttribute('content') ?? '').join(',').toLowerCase()
    const unsafeBot = [...dom.window.document.querySelectorAll('meta[name="googlebot" i],meta[name="bingbot" i]')].some(node => /(?:^|[,\s])index(?:$|[,\s])/.test((node.getAttribute('content') ?? '').toLowerCase()))
    const marked = /(?:^|[,\s])noindex(?:$|[,\s])/.test(robots)
    dom.window.close()
    if (!marked || unsafeBot) throw new Error(`Review page lacks safe noindex metadata: ${path.relative(directory, file)}`)
  }
  if (!/^Disallow: \/\s*$/m.test(readFileSync(path.join(directory, 'robots.txt'), 'utf8'))) throw new Error('Review robots.txt must disallow crawling.')
  for (const route of expectedRoutes) {
    if (!/^\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route)) throw new Error('Invalid draft preview route.')
    if (!existsSync(path.join(directory, `${route.slice(1)}.html`))) throw new Error(`The selected draft was not actually rendered: ${route}`)
  }
  for (const route of forbiddenRoutes) {
    if (!/^\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route)) throw new Error('Invalid unselected draft route.')
    if (existsSync(path.join(directory, `${route.slice(1)}.html`)) || existsSync(path.join(directory, route.slice(1), 'index.html'))) throw new Error(`An unselected draft or archive unexpectedly rendered: ${route}`)
  }
  return { htmlPages: documents.length, noindexChecked: documents.length, renderedDraftRoutes: expectedRoutes, absentDraftRoutes: forbiddenRoutes, adminAbsent: true }
}

export function buildReviewPreview({ sourceRoot = process.cwd(), outputDirectory, branch, origin, accessVerified = false, publishedOnlyBootstrap = false, draftSlugs, baselineRef = 'origin/main', environment = process.env }) {
  const policy = reviewBuildPolicy({ branch, origin, accessVerified, publishedOnlyBootstrap })
  if (policy.publishedOnlyBootstrap) {
    if (draftSlugs !== undefined && (!Array.isArray(draftSlugs) || draftSlugs.length)) throw new Error('Published-only bootstrap must select zero drafts; Access verification is required before any remote draft rendering.')
    draftSlugs = []
  }
  const root = path.resolve(sourceRoot)
  const target = reviewOutputPath(root, outputDirectory)
  const revision = git(root, ['rev-parse', 'HEAD']).trim()
  const sourceMatchesCommit = !git(root, ['status', '--porcelain=v1']).trim()
  if (environment.CF_PAGES === '1' && (environment.CF_PAGES_COMMIT_SHA !== revision || environment.CF_PAGES_BRANCH !== branch)) throw new Error('Cloudflare branch/commit metadata must match the actual review checkout.')
  if (policy.remote && !sourceMatchesCommit) throw new Error('Remote review builds require a clean committed checkout.')
  if (draftSlugs === undefined) {
    try { git(root, ['rev-parse', '--verify', baselineRef]) } catch { throw new Error('Fetch the verified main baseline before building the review branch.') }
    const changed = git(root, ['diff', '--name-only', '--diff-filter=AM', baselineRef, 'HEAD', '--', 'content/posts/']).trim().split('\n').filter(Boolean)
    draftSlugs = changedDraftSlugs({ changedPaths: changed, readRecord: file => existsSync(path.join(root, file)) ? JSON.parse(readFileSync(path.join(root, file), 'utf8')) : undefined })
  }
  const files = [...new Set(git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0').filter(Boolean))]
    .filter(file => (!file.startsWith('public/admin/') && !/\.env(?:\.|$)/.test(path.basename(file))) || file === '.env.example')
  const container = mkdtempSync(path.join(os.tmpdir(), 'filecompresser-review-')), workspace = path.join(container, 'project')
  const prepared = prepareReviewWorkspace({ sourceRoot: root, destination: workspace, files, branch, origin, accessVerified, publishedOnlyBootstrap, draftSlugs })
  stageReviewDependencies(root, workspace)
  const clean = Object.fromEntries(Object.entries(environment).filter(([key]) => !/TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTH|API_KEY|ACCESS_KEY|PRIVATE_KEY/i.test(key)))
  Object.assign(clean, { NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: origin, NEXT_PUBLIC_ENABLE_INDEXING: 'false', FILECOMPRESSER_REVIEW_PREVIEW: 'true', TINA_TOKEN: '', GITHUB_SHA: revision, CF_PAGES_COMMIT_SHA: revision })
  const sourceIdentity = { baseCommit: revision, sourceMatchesCommit, sourceInventorySha256: sha(JSON.stringify(prepared.sourceFiles)) }
  const state = { kind: 'ISOLATED_REVIEW_PREVIEW_NOT_PRODUCTION', startedAt: new Date().toISOString(), sourceIdentity, policy, workspace, outputDirectory: path.resolve(outputDirectory), draftRoutes: prepared.drafts.map(item => item.route), commands: [], passed: false }
  const recordFile = path.join(container, 'completion.json')
  const save = () => writeFileSync(recordFile, JSON.stringify(state, null, 2) + '\n')
  save()
  try {
    for (const args of [['node', 'scripts/check-cms-content.mjs'], ['npm', 'run', 'build']]) {
      const row = { arguments: args, startedAt: new Date().toISOString() }
      state.commands.push(row); save()
      const result = spawnSync(args[0], args.slice(1), { cwd: workspace, env: clean, encoding: 'utf8', timeout: 900000, maxBuffer: 12000000 })
      writeFileSync(path.join(container, `command-${state.commands.length}.log`), (result.stdout ?? '') + (result.stderr ?? ''))
      Object.assign(row, { exitCode: result.status, signal: result.signal, finishedAt: new Date().toISOString() }); save()
      if (result.error || result.status !== 0) throw new Error('Review build failed. Read its isolated completion/log files; no production artifact was changed.')
    }
    const rendered = path.join(workspace, 'out')
    // Static asset preparation creates a harmless setup page at /admin even
    // when Tina is not built. No admin surface belongs in a review artifact.
    rmSync(path.join(rendered, 'admin'), { recursive: true, force: true })
    state.export = inspectReviewExport(rendered, state.draftRoutes, prepared.unrenderedDraftRoutes)
    state.originalSourceUnchanged = Object.entries(prepared.sourceFiles).every(([file, expected]) => sha(readFileSync(path.join(root, file))) === expected)
    if (!state.originalSourceUnchanged) throw new Error('Original source changed during review build.')
    reviewOutputPath(root, target)
    if (existsSync(target)) {
      if (target !== path.join(root, 'out')) throw new Error('Existing preview evidence is never overwritten.')
      rmSync(target, { recursive: true })
    }
    mkdirSync(path.dirname(target), { recursive: true }); cpSync(rendered, target, { recursive: true })
    writeFileSync(path.join(target, 'REVIEW_PREVIEW_ONLY.json'), JSON.stringify(reviewArtifactMetadata({ kind: state.kind, sourceIdentity, policy, draftRoutes: state.draftRoutes }), null, 2) + '\n')
    const headers = path.join(target, '_headers')
    writeFileSync(headers, readFileSync(headers, 'utf8') + '\n/*\n  X-Robots-Tag: noindex, nofollow, nosnippet\n')
    state.passed = true
  } catch (error) { state.error = error instanceof Error ? error.message : 'Review build failed'; throw error }
  finally { state.finishedAt = new Date().toISOString(); save(); console.log(`Review build evidence: ${recordFile}`) }
  return state
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const branch = process.env.CF_PAGES_BRANCH || process.env.FILECOMPRESSER_REVIEW_BRANCH
    const origin = process.env.CF_PAGES_URL || process.env.FILECOMPRESSER_REVIEW_ORIGIN
    const drafts = process.env.FILECOMPRESSER_REVIEW_DRAFTS ? JSON.parse(process.env.FILECOMPRESSER_REVIEW_DRAFTS) : undefined
    buildReviewPreview({ branch, origin, accessVerified: process.env.FILECOMPRESSER_REVIEW_ACCESS_VERIFIED === 'true', publishedOnlyBootstrap: process.env.FILECOMPRESSER_REVIEW_PUBLISHED_ONLY === 'true', draftSlugs: drafts, outputDirectory: process.env.FILECOMPRESSER_REVIEW_OUTPUT || path.join(process.cwd(), 'out'), baselineRef: process.env.FILECOMPRESSER_REVIEW_BASE || 'origin/main' })
  } catch (error) { console.error(error instanceof Error ? error.message : 'Review build refused.'); process.exitCode = 1 }
}
