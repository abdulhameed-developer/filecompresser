import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { collections } from '../../tina/collections.mjs'
import { editorialPublicationError } from '../../tina/editorial-policy.mjs'
import { editorialReferences, expectedEditorialRecords } from '../../lib/editorial-graph.mjs'
import { cmsRecordPublicationError, CMS_CONTENT_LIMITS } from '../../lib/cms-content-limits.mjs'
import { isRasterSignature, MAX_EDITORIAL_IMAGE_BYTES } from '../../lib/raster-signature.mjs'
import { stableJson } from '../indexnow/core.mjs'
import { captureManifest } from './core.mjs'
import { buildContentManifest } from '../content-parity.mjs'
import { checkCmsContent } from '../check-cms-content.mjs'

const fullRevision = value => {
  if (!/^[a-f0-9]{40}$/.test(value ?? '')) throw new Error('Use exact full captured Git revisions, never branch names.')
  return value
}
const safePath = value => typeof value === 'string' && !value.startsWith('/') && !value.includes('\\') && !/[\u0000-\u001f\u007f]/.test(value) && value.split('/').every(part => part && !part.startsWith('.'))
const equal = (a, b) => stableJson(a) === stableJson(b)
const published = value => value?.published === true && value?.archived !== true
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const collectionFor = relative => collections.find(schema => relative.startsWith(schema.path + '/') && /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(relative.slice(schema.path.length + 1)) && (!expectedEditorialRecords(schema) || expectedEditorialRecords(schema).has(path.basename(relative, '.json'))))
const mediaPath = relative => relative.startsWith('public/uploads/') && safePath(relative) && /\.(?:jpg|jpeg|png|webp|gif|avif)$/i.test(relative)
const git = (root, args, options = {}) => execFileSync('git', args, { cwd: root, maxBuffer: 256 * 1024 * 1024, ...options })

/** Atomic arrays and field-level ordinary-object merges. A conflicting edit is
 * retained on both original branches and refused; it is never last-writer-wins. */
export function mergeEditorialValue(before, source, current, field = 'record') {
  if (equal(source, before) || equal(current, source)) return current
  if (equal(current, before)) return source
  if (plain(before) && plain(source) && plain(current)) {
    const output = Object.create(null)
    for (const key of [...new Set([...Object.keys(before), ...Object.keys(source), ...Object.keys(current)])].sort()) {
      const value = mergeEditorialValue(before[key], source[key], current[key], `${field}.${key}`)
      if (value !== undefined) Object.defineProperty(output, key, { value, enumerable: true, writable: true, configurable: true })
    }
    return output
  }
  throw new Error(`Conflicting saved and main content at ${field}; preserve both snapshots for review.`)
}

function treeEntries(root, revision) {
  const entries = new Map()
  for (const row of git(root, ['ls-tree', '-r', '-z', '--long', revision]).toString('utf8').split('\0').filter(Boolean)) {
    const match = /^(\d{6}) (\w+) ([a-f0-9]{40})\s+(\d+|-)\t([\s\S]+)$/.exec(row)
    if (!match) throw new Error('Unexpected Git source inventory.')
    entries.set(match[5], { mode: match[1], type: match[2], oid: match[3], bytes: Number(match[4]) })
  }
  return entries
}
function regular(entry, relative) {
  if (!entry || entry.type !== 'blob' || !['100644', '100755'].includes(entry.mode) || !Number.isSafeInteger(entry.bytes)) throw new Error(`Source must be a regular file: ${relative}`)
}
function blob(root, entry, relative, limit) {
  regular(entry, relative)
  if (entry.bytes < 1 || entry.bytes > limit) throw new Error(`Source exceeds the permitted byte limit: ${relative}`)
  const bytes = git(root, ['cat-file', 'blob', entry.oid], { maxBuffer: limit + 1 })
  if (bytes.length !== entry.bytes) throw new Error(`Unstable source object: ${relative}`)
  return bytes
}
function record(root, entry, relative) {
  if (!entry) return undefined
  const bytes = blob(root, entry, relative, CMS_CONTENT_LIMITS.maxFileBytes)
  let value
  try { value = JSON.parse(bytes.toString('utf8')) } catch { throw new Error(`Invalid JSON in ${relative}.`) }
  if (!plain(value)) throw new Error(`Content must be a JSON object: ${relative}`)
  const resourceError = cmsRecordPublicationError(value)
  if (resourceError) throw new Error(`Content resource validation failed: ${relative}. ${resourceError}`)
  return value
}
function sameEntry(a, b) { return a?.oid === b?.oid && a?.mode === b?.mode }
function referencedMedia(records) {
  const references = new Set()
  for (const [relative, values] of records) {
    const schema = collectionFor(relative)
    if (schema.name === 'post' && !published(values)) continue
    for (const entry of editorialReferences({ path: relative, collection: schema.name, values })) {
      if (entry.kind !== 'image') continue
      let decoded
      try { decoded = decodeURIComponent(new URL(entry.href, 'https://filecompresser.com').pathname) } catch { throw new Error(`Invalid image reference in ${relative}.`) }
      const filename = `public${decoded}`
      if (filename.startsWith('public/uploads/')) {
        if (!mediaPath(filename)) throw new Error(`Unsupported referenced upload in ${relative}.`)
        references.add(filename)
      }
    }
  }
  return references
}

/** Capture W→B editorial input against trusted main. No authoring JavaScript,
 * workflow, executable, symlink or arbitrary public file can enter this plan.
 * Exact immutable objects are read; later authoring saves cannot alter B. */
export function inspectEditorialDelta({ repoRoot, watermarkRevision, sourceRevision, mainRevision }) {
  for (const revision of [watermarkRevision, sourceRevision, mainRevision]) {
    fullRevision(revision)
    if (git(repoRoot, ['cat-file', '-t', revision]).toString().trim() !== 'commit') throw new Error('Captured source revisions must identify commits.')
  }
  try { git(repoRoot, ['merge-base', '--is-ancestor', watermarkRevision, sourceRevision]) } catch { throw new Error('Authoring history no longer contains the successful watermark; do not reset or overwrite it.') }
  const before = treeEntries(repoRoot, watermarkRevision), source = treeEntries(repoRoot, sourceRevision), main = treeEntries(repoRoot, mainRevision)
  const changedPaths = [...new Set([...before.keys(), ...source.keys()])].filter(relative => !sameEntry(before.get(relative), source.get(relative))).sort()
  if (changedPaths.length > CMS_CONTENT_LIMITS.maxFiles) throw new Error('Too many changed authoring files.')
  let inputBytes = 0
  for (const relative of changedPaths) {
    if (!safePath(relative) || !collectionFor(relative) && !mediaPath(relative)) throw new Error(`Authoring includes a non-editorial path: ${relative}`)
    for (const entries of [before, source]) if (entries.has(relative)) {
      const entry = entries.get(relative); regular(entry, relative)
      if (entry.mode !== '100644') throw new Error(`Editorial input cannot be executable: ${relative}`)
      inputBytes += entry.bytes
      if (inputBytes > CMS_CONTENT_LIMITS.maxTotalBytes) throw new Error('Changed authoring input exceeds its bounded byte budget.')
      if (mediaPath(relative)) {
        const bytes = blob(repoRoot, entry, relative, MAX_EDITORIAL_IMAGE_BYTES)
        if (!isRasterSignature(bytes.subarray(0, 4096), path.extname(relative))) throw new Error(`Upload signature is invalid: ${relative}`)
      }
    }
  }
  const records = new Map()
  for (const [relative, entry] of main) if (collectionFor(relative)) records.set(relative, record(repoRoot, entry, relative))
  const changes = [], draftOnlyPaths = [], ignoredAssetPaths = []
  const addJson = (relative, value) => {
    const current = records.get(relative)
    if (equal(current, value)) return
    if (value === undefined) { records.delete(relative); changes.push({ path: relative, mode: '100644', content: null }); return }
    const schema = collectionFor(relative), error = editorialPublicationError(schema, value)
    if (error) throw new Error(`Saved content validation failed: ${relative}. ${error}`)
    records.set(relative, value)
    changes.push({ path: relative, mode: '100644', content: Buffer.from(JSON.stringify(value, null, 2) + '\n').toString('base64') })
  }
  for (const relative of changedPaths.filter(relative => collectionFor(relative))) {
    const old = record(repoRoot, before.get(relative), relative), next = record(repoRoot, source.get(relative), relative), current = records.get(relative)
    if (next !== undefined) {
      const error = editorialPublicationError(collectionFor(relative), next)
      if (error) throw new Error(`Saved content validation failed: ${relative}. ${error}`)
    }
    if (relative.startsWith('content/posts/')) {
      if (next && !published(next)) {
        draftOnlyPaths.push(relative)
        // Publish only the visibility transition. Newly saved private draft text
        // stays on the authoring branch, even if another public edit is batched.
        if (published(current)) {
          const flags = mergeEditorialValue({ published: old?.published, archived: old?.archived === true }, { published: next.published, archived: next.archived === true }, { published: current.published, archived: current.archived === true }, relative)
          addJson(relative, { ...current, ...flags })
        }
        continue
      }
      if (next && !published(old)) {
        // W may contain private text skipped in a prior successful public batch.
        // A later publish transition imports the complete captured record.
        if (published(current) && !equal(current, next)) throw new Error(`Conflicting independent publication: ${relative}`)
        addJson(relative, next); continue
      }
      if (!next && old && !published(old) && !current) { draftOnlyPaths.push(relative); continue }
    }
    addJson(relative, mergeEditorialValue(old, next, current, relative))
  }
  const references = referencedMedia(records)
  const assetCandidates = new Set([...changedPaths.filter(mediaPath), ...references])
  for (const relative of [...assetCandidates].sort()) {
    const old = before.get(relative), next = source.get(relative), current = main.get(relative)
    if (!references.has(relative)) {
      // Never publish unused uploads, including media referenced only by drafts.
      if (!sameEntry(old, next)) ignoredAssetPaths.push(relative)
      continue
    }
    let selected = current
    if (!sameEntry(next, old)) {
      if (!sameEntry(current, old) && !sameEntry(current, next)) throw new Error(`Conflicting saved and main media: ${relative}`)
      selected = next
    } else if (!current && next) selected = next // Previously draft-only media.
    if (sameEntry(selected, current)) continue
    if (!selected) throw new Error(`A publicly referenced upload was deleted: ${relative}`)
    if (selected.mode !== '100644') throw new Error(`Editorial media cannot be executable: ${relative}`)
    const bytes = blob(repoRoot, selected, relative, MAX_EDITORIAL_IMAGE_BYTES)
    if (!isRasterSignature(bytes.subarray(0, 4096), path.extname(relative))) throw new Error(`Upload signature is invalid: ${relative}`)
    changes.push({ path: relative, mode: '100644', oid: selected.oid, content: bytes.toString('base64') })
  }
  return { schemaVersion: 1, watermarkRevision, sourceRevision, mainRevision, changedPaths, eligiblePaths: changes.map(change => change.path).sort(), draftOnlyPaths, ignoredAssetPaths, changes }
}

/** Write unreachable local tree/blob objects only: no branch, ref, commit,
 * working checkout or network is changed. Caller later creates a protected PR. */
export function writeCandidateTree(repoRoot, mainRevision, changes) {
  fullRevision(mainRevision)
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'filecompresser-cms-index-'))
  const env = { ...process.env, GIT_INDEX_FILE: path.join(temporary, 'index') }
  try {
    git(repoRoot, ['read-tree', mainRevision], { env })
    for (const change of changes) {
      if (!safePath(change.path) || !collectionFor(change.path) && !mediaPath(change.path) || change.mode !== '100644') throw new Error('Candidate includes a non-editorial path or mode.')
      if (change.content === null) git(repoRoot, ['update-index', '--force-remove', '--', change.path], { env })
      else {
        const bytes = Buffer.from(change.content, 'base64')
        const oid = git(repoRoot, ['hash-object', '-w', '--stdin'], { input: bytes }).toString().trim()
        git(repoRoot, ['update-index', '--add', '--cacheinfo', `100644,${oid},${change.path}`], { env })
      }
    }
    return git(repoRoot, ['write-tree'], { env }).toString().trim()
  } finally { rmSync(temporary, { recursive: true, force: true }) }
}

/** Full semantic/asset validation and public comparison run with trusted-main
 * executable mappings and the safe editorial overlay, never authoring code.
 * Candidate sourceRef is its exact Git tree; sourceRevision separately records B. */
export async function prepareSourceBatch({ repoRoot, watermarkRevision, sourceRevision, mainRevision }) {
  const plan = inspectEditorialDelta({ repoRoot, watermarkRevision, sourceRevision, mainRevision })
  const candidateTree = writeCandidateTree(repoRoot, mainRevision, plan.changes)
  const mainTree = git(repoRoot, ['rev-parse', `${mainRevision}^{tree}`]).toString().trim()
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'filecompresser-cms-validate-'))
  try {
    // Main's tracked executable inventory is trusted; editorial overlays above
    // are regular bounded JSON/raster files. Refuse all links before extraction.
    for (const [relative, entry] of treeEntries(repoRoot, candidateTree)) {
      if (relative.startsWith('/') || relative.includes('\\') || relative.split('/').some(part => part === '..' || part === '.git')) throw new Error('Unsafe trusted source inventory.')
      regular(entry, relative)
    }
    mkdirSync(path.join(temporary, 'project'))
    const archive = git(repoRoot, ['archive', '--format=tar', candidateTree])
    execFileSync('tar', ['-xf', '-', '-C', path.join(temporary, 'project')], { input: archive, maxBuffer: 1024 * 1024 })
    const validation = await checkCmsContent(path.join(temporary, 'project'))
    const mainManifest = await buildContentManifest({ projectRoot: repoRoot, sourceRef: mainRevision })
    const candidateManifest = await buildContentManifest({ projectRoot: repoRoot, sourceRef: candidateTree })
    const mainCapture = captureManifest(mainManifest, mainRevision)
    const candidateCapture = { sourceRevision, publicDigest: captureManifest(candidateManifest, candidateTree).publicDigest }
    return { ...plan, candidateTree, mainTree, validation, mainManifest, candidateManifest, mainCapture, candidateCapture, publicChanged: mainCapture.publicDigest !== candidateCapture.publicDigest }
  } finally { rmSync(temporary, { recursive: true, force: true }) }
}
