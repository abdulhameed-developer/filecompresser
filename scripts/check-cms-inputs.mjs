import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkCmsInputs } from './cms-input-core.mjs'
import { checkCmsContent } from './check-cms-content.mjs'
export { checkCmsInputs, CMS_CONTENT_LIMITS } from './cms-input-core.mjs'

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkCmsInputs()
    const content = await checkCmsContent(process.cwd(), { resourceChecked: true })
    console.log(`CMS semantic preflight passed: ${content.records} records, ${content.canonicalRoutes.length} canonical routes, ${content.referencesChecked} references and existing image files.`)
    console.log(`CMS JSON preflight passed: ${result.files} files, ${result.totalBytes} bytes; file and graph limits verified.`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
