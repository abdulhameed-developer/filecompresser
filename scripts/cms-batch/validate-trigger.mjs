import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { publishingTrigger, PublishingTriggerError } from './trigger.mjs'

// Runs before minting the separate publisher App's write credential. The
// runtime adapter repeats the same validation before any publishing effect.
const directory = '.qa-results/cms-publishing'
mkdirSync(directory, { recursive: true })
try {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const trigger = publishingTrigger(process.env, event)
  writeFileSync(`${directory}/trigger.json`, JSON.stringify({ validation: 'PASSED', trigger }, null, 2) + '\n')
  console.log(`Publishing trigger validated: ${trigger.source}; slot ${trigger.scheduledWindow ?? 'not automatic'}.`)
} catch (error) {
  const record = { status: 'RETRY_PENDING', timestamp: new Date().toISOString(), code: error instanceof PublishingTriggerError ? error.code : 'INVALID_TRIGGER_EVENT', error: error instanceof PublishingTriggerError ? error.message : 'Publishing trigger validation failed. No publisher credential was created or content publication attempted.' }
  writeFileSync(`${directory}/check.json`, JSON.stringify(record, null, 2) + '\n')
  console.error(record.error)
  process.exitCode = 1
}
