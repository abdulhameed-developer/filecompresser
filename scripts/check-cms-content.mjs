import { lstat, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { collections } from '../tina/collections.mjs'
import { editorialPublicationError } from '../tina/editorial-policy.mjs'
import { inspectEditorialGraph, editorialRecordRoute, expectedEditorialRecords } from '../lib/editorial-graph.mjs'
import { checkCmsInputs } from './cms-input-core.mjs'
import { checkUploads } from './check-uploads.mjs'
import { readPublicRoutes } from './prepare-redirects.mjs'

const fail = message => { throw new Error(`CMS content preflight: ${message}`) }
/** Semantic, cross-record and real-file checks before Tina indexes a branch.
 * No production writes, network requests or generated-content changes.
 */
export async function checkCmsContent(root = process.cwd(), { resourceChecked = false } = {}) {
  if (!resourceChecked) checkCmsInputs(root)
  const records = [], ownedFiles = new Set()
  for (const schema of collections) {
    const directory = path.join(root, schema.path)
    let entries
    try { entries = await readdir(directory, { withFileTypes: true }) } catch { return fail(`${schema.path}: the content collection is missing.`) }
    const expected = expectedEditorialRecords(schema), found = new Set()
    for (const entry of entries) {
      if (entry.isDirectory()) return fail(`${schema.path}/${entry.name}: nested content folders are not supported by this collection.`)
      if (!entry.name.endsWith('.json')) continue
      const name = entry.name.slice(0, -5), relative = `${schema.path}/${entry.name}`
      if (!entry.isFile() || (await lstat(path.join(directory, entry.name))).isSymbolicLink()) return fail(`${relative}: use a regular JSON content file.`)
      if (expected && !expected.has(name)) return fail(`${relative}: this record is not a supported page in the collection.`)
      found.add(name); ownedFiles.add(relative)
      let values
      try { values = JSON.parse(await readFile(path.join(directory, entry.name), 'utf8')) } catch { return fail(`${relative}: invalid JSON syntax.`) }
      const invalid = editorialPublicationError(schema, values)
      if (invalid) return fail(`${relative}: ${invalid}`)
      records.push({ collection: schema.name, path: relative, values })
    }
    for (const name of expected || []) if (!found.has(name)) return fail(`${schema.path}/${name}.json: the required content record is missing.`)
  }
  // Unknown JSON files must not become invisible to the semantic checker.
  const inspectOwned = async current => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const filename = path.join(current, entry.name)
      if (entry.isDirectory()) await inspectOwned(filename)
      else if (entry.name.endsWith('.json') && !ownedFiles.has(path.relative(root, filename).split(path.sep).join('/'))) return fail(`${path.relative(root, filename)}: this JSON file is outside the supported CMS collections.`)
    }
  }
  await inspectOwned(path.join(root, 'content'))
  await checkUploads(root)
  const assets = new Set()
  const inspectAssets = async current => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const filename = path.join(current, entry.name), stat = await lstat(filename)
      if (stat.isSymbolicLink()) return fail(`${path.relative(root, filename)}: media cannot be a symbolic link.`)
      if (stat.isDirectory()) await inspectAssets(filename)
      else if (stat.isFile()) assets.add('/' + path.relative(path.join(root, 'public'), filename).split(path.sep).map(encodeURIComponent).join('/'))
    }
  }
  for (const directory of ['uploads', 'blog']) {
    try { await inspectAssets(path.join(root, 'public', directory)) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  if (await lstat(path.join(root, 'app/opengraph-image.tsx')).then(stat => stat.isFile(), () => false)) assets.add('/opengraph-image')
  for (const entry of await readdir(path.join(root, 'public'), { withFileTypes: true })) if (entry.isFile()) assets.add(`/${encodeURIComponent(entry.name)}`)
  const generatedRoutes = new Set(records.map(editorialRecordRoute).filter(Boolean))
  const extraRoutes = [...await readPublicRoutes(root)].filter(route => !generatedRoutes.has(route))
  const graph = inspectEditorialGraph(records, { origin: process.env.NEXT_PUBLIC_SITE_URL || 'https://filecompresser.com', assets, extraRoutes })
  if (!graph.passed) return fail(graph.errors.map(item => `${item.record}:${item.field}: ${item.message}`).join('\n'))
  return { records: records.length, publishedPosts: records.filter(record => record.collection === 'post' && record.values.published === true && record.values.archived !== true).length, ...graph }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { const result = await checkCmsContent(); console.log(`CMS semantic preflight passed: ${result.records} records; ${result.canonicalRoutes.length} canonical routes; ${result.referencesChecked} references; real image files verified.`) }
  catch (error) { console.error(error.message); process.exitCode = 1 }
}
