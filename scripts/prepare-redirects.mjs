import { access, lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { validateRedirectRules } from '../lib/redirect-rules.mjs'
export { parseRedirectFile, validateRedirectRules } from '../lib/redirect-rules.mjs'
const slug = '[a-z0-9]+(?:-[a-z0-9]+)*'
const fail = message => { throw new Error(`Invalid URL redirects: ${message}`) }

async function entries(directory) {
  try { return await readdir(directory, { withFileTypes: true }) }
  catch (error) { if (error.code === 'ENOENT') return []; throw error }
}

/** Read route identities without executing or transpiling any application code. */
export async function readPublicRoutes(root = process.cwd()) {
  const routes = new Set(['/'])
  for (const entry of await entries(path.join(root, 'app'))) {
    if (!entry.isDirectory() || !new RegExp(`^${slug}$`).test(entry.name)) continue
    try { await access(path.join(root, 'app', entry.name, 'page.tsx')); routes.add(`/${entry.name}`) }
    catch { /* Asset handlers and dynamic route directories are not pages. */ }
  }
  for (const entry of await entries(path.join(root, 'content/tools'))) {
    if (entry.isFile() && new RegExp(`^${slug}\\.json$`).test(entry.name)) routes.add(`/${entry.name.slice(0, -5)}`)
  }
  for (const entry of await entries(path.join(root, 'content/posts'))) {
    if (!entry.isFile() || !new RegExp(`^${slug}\\.json$`).test(entry.name)) continue
    const item = JSON.parse(await readFile(path.join(root, 'content/posts', entry.name), 'utf8'))
    if (item.published === true && item.archived !== true) routes.add(`/blog/${entry.name.slice(0, -5)}`)
  }
  return routes
}

export async function prepareRedirects(root = process.cwd()) {
  const filename = path.join(root, 'content/redirects/rules.json')
  if ((await lstat(filename)).isSymbolicLink()) fail('the redirect settings file cannot be a symbolic link.')
  const value = JSON.parse(await readFile(filename, 'utf8'))
  const rules = validateRedirectRules(value, await readPublicRoutes(root))
  await mkdir(path.join(root, 'public'), { recursive: true })
  await writeFile(path.join(root, 'public/_redirects'), [
    '# Generated from content/redirects/rules.json. Edit redirects through the CMS.',
    ...rules.map(({ from, to }) => `${from} ${to} 301`), '',
  ].join('\n'))
  return rules
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Prepared ${(await prepareRedirects()).length} validated permanent redirects.`)
}
