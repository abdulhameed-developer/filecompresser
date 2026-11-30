import { lstatSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { validateProtocolKey } from './core.mjs'

/** The protocol key is intentionally public; it is not a login credential. */
export function configuredKeyAsset(projectRoot = process.cwd()) {
  const config = JSON.parse(readFileSync(path.join(projectRoot, 'scripts/indexnow/config.json'), 'utf8'))
  if (config.schemaVersion !== 1) throw new Error('Unsupported IndexNow configuration.')
  if (config.key === null) return null
  const key = validateProtocolKey(config.key)
  const filename = `${key}.txt`, file = path.join(projectRoot, 'public', filename)
  const info = lstatSync(file)
  if (!info.isFile() || info.isSymbolicLink() || info.size !== Buffer.byteLength(key) || readFileSync(file, 'utf8') !== key) throw new Error('The configured public IndexNow key file must contain exactly its real protocol key.')
  return { key, filename }
}
