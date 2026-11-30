import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, chmodSync, existsSync } from 'node:fs'
import path from 'node:path'
import { reviewBuildPolicy } from './policy.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Only explicit existing drafts are promoted, in the isolated copy only. */
export function materializeReviewDrafts(projectRoot, slugs) {
  if (!Array.isArray(slugs) || slugs.some(slug => typeof slug !== 'string' || !slugPattern.test(slug))) throw new Error('Use valid article filenames for draft preview.')
  const records = []
  for (const slug of [...new Set(slugs)].sort()) {
    const relative = `content/posts/${slug}.json`
    const file = path.join(projectRoot, relative)
    if (!existsSync(file) || !lstatSync(file).isFile() || lstatSync(file).isSymbolicLink()) throw new Error(`Draft preview requires a regular record: ${relative}`)
    const before = readFileSync(file)
    const value = JSON.parse(before)
    if (value.archived === true) throw new Error(`Archived content is not automatically restored for preview: ${relative}`)
    if (value.published === true) throw new Error(`Select unpublished drafts only: ${relative}`)
    // The regular semantic/content build gates still validate every selected
    // draft. Missing required content is never fabricated to make it render.
    const after = Buffer.from(JSON.stringify({ ...value, published: true }, null, 2) + '\n')
    writeFileSync(file, after)
    records.push({ file: relative, sourceSha256: sha(before), previewSha256: sha(after), route: `/blog/${slug}` })
  }
  return records
}

export function changedDraftSlugs({ changedPaths, readRecord }) {
  return [...new Set(changedPaths.flatMap(relative => {
    const match = /^content\/posts\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(relative)
    if (!match) return []
    const value = readRecord(relative)
    return value && value.published !== true && value.archived !== true ? [match[1]] : []
  }))].sort()
}

/** Never copies .env, .git, installed dependencies or generated output. */
export function prepareReviewWorkspace({ sourceRoot, destination, files, branch, origin, accessVerified, publishedOnlyBootstrap = false, draftSlugs }) {
  const policy = reviewBuildPolicy({ branch, origin, accessVerified, publishedOnlyBootstrap })
  if (policy.publishedOnlyBootstrap && (!Array.isArray(draftSlugs) || draftSlugs.length)) throw new Error('Published-only bootstrap must select zero drafts; Access verification is required before any remote draft rendering.')
  const source = path.resolve(sourceRoot), target = path.resolve(destination)
  if (target === source || existsSync(target)) throw new Error('Use a new isolated preview workspace; existing directories are never overwritten.')
  if (target.startsWith(source + path.sep) && !target.startsWith(path.join(source, '.qa-results') + path.sep)) throw new Error('A review workspace cannot be created inside production source or public assets.')
  for (let ancestor = path.dirname(target); ancestor !== path.dirname(ancestor); ancestor = path.dirname(ancestor)) {
    if (existsSync(ancestor) && (!lstatSync(ancestor).isDirectory() || lstatSync(ancestor).isSymbolicLink())) throw new Error('Review destination ancestors must be real directories, never symbolic links.')
  }
  if (!Array.isArray(files) || !files.length) throw new Error('An explicit source file inventory is required.')
  const before = {}
  for (const relative of files) {
    if (typeof relative !== 'string' || path.isAbsolute(relative) || relative.includes('\\') || relative.split('/').some(part => !part || part === '..' || part === '.' || part === '.git') ||
        /^(?:node_modules|out|\.next|\.qa-results)(?:\/|$)/.test(relative) || /(?:^|\/)\.env(?:\.|$)/.test(relative) && relative !== '.env.example') {
      throw new Error('The preview inventory contains a private or generated path.')
    }
    const segments = relative.split('/')
    for (let depth = 1; depth < segments.length; depth++) {
      const parent = lstatSync(path.join(source, ...segments.slice(0, depth)))
      if (!parent.isDirectory() || parent.isSymbolicLink()) throw new Error('Review source ancestors must be real directories, never symbolic links.')
    }
    const filename = path.join(source, relative)
    const info = lstatSync(filename)
    if (!info.isFile() || info.isSymbolicLink()) throw new Error(`Preview source must be a regular file: ${relative}`)
    before[relative] = sha(readFileSync(filename))
  }
  mkdirSync(target, { recursive: true })
  for (const relative of files) {
    const from = path.join(source, relative), to = path.join(target, relative)
    mkdirSync(path.dirname(to), { recursive: true }); copyFileSync(from, to); chmodSync(to, lstatSync(from).mode & 0o777)
  }
  const drafts = materializeReviewDrafts(target, draftSlugs)
  const unrenderedDraftRoutes = files.flatMap(relative => {
    const match = /^content\/posts\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(relative)
    if (!match) return []
    const value = JSON.parse(readFileSync(path.join(target, relative), 'utf8'))
    return value.published !== true || value.archived === true ? [`/blog/${match[1]}`] : []
  }).sort()
  const stable = Object.entries(before).every(([relative, expected]) => sha(readFileSync(path.join(source, relative))) === expected)
  if (!stable) throw new Error('Source changed while preparing the review workspace.')
  const record = { schemaVersion: 1, kind: 'REVIEW_ONLY_NOT_PRODUCTION', policy, sourceFiles: before, drafts, unrenderedDraftRoutes, originalSourceUnchanged: stable }
  writeFileSync(path.join(target, 'REVIEW_PREVIEW_ONLY.json'), JSON.stringify(record, null, 2) + '\n')
  return record
}
