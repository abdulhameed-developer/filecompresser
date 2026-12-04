import { randomBytes, webcrypto } from 'node:crypto'

export const TOKEN = `owned-test-${randomBytes(16).toString('hex')}`
export const SLOT = '2026-12-04T09:17:00.000Z'
export const NOW = Date.parse(SLOT) + 1000
export async function generatedEnv() {
  const pair = await webcrypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])
  const der = Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64')
  const keyType = 'PRIVATE KEY'
  return { env: { CMS_CRON_APP_ID: '123456', CMS_CRON_INSTALLATION_ID: '234567',
    CMS_CRON_REPOSITORY_ID: '1402802401', CMS_CRON_ENABLED: 'true',
    CMS_CRON_PRIVATE_KEY: `-----BEGIN ${keyType}-----\n${der.match(/.{1,64}/g).join('\n')}\n-----END ${keyType}-----\n` }, publicKey: pair.publicKey }
}
export function installation() {
  return { token: TOKEN, permissions: { actions: 'write', metadata: 'read' },
    repositories: [{ id: 1402802401, full_name: 'abdulhameed-developer/filecompresser' }] }
}
export function receipt(id = 123) {
  return { workflow_run_id: id, run_url: `https://api.github.com/repos/abdulhameed-developer/filecompresser/actions/runs/${id}`,
    html_url: `https://github.com/abdulhameed-developer/filecompresser/actions/runs/${id}` }
}
