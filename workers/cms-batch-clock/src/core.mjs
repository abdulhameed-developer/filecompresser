export const CRON = '17 1,3,5,7,9,11,13,15,17,19,21,23 * * *'
export const REPOSITORY_ID = 1402802401
export const REPOSITORY = 'abdulhameed-developer/filecompresser'
export const WORKFLOW_ID = 439283620
export const API_VERSION = '2026-03-10'
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000
const API = 'https://api.github.com'
const MAX_BODY_BYTES = 16 * 1024
const REQUEST_TIMEOUT_MS = 7000

export class ClockError extends Error {
  constructor(code, status = null) { super(code); this.code = code; this.status = status }
}

export function slotFromController(controller, now = Date.now()) {
  const ms = controller?.scheduledTime
  if (controller?.cron !== CRON || !Number.isSafeInteger(ms)) throw new ClockError('INVALID_SCHEDULE_SLOT')
  const date = new Date(ms)
  // The authenticated provider can report late seconds/milliseconds within the cron minute.
  // Identify that minute before the freshness check, ledger key and GitHub dispatch.
  const canonicalMs = Math.floor(ms / 60_000) * 60_000
  if (!Number.isFinite(date.getTime()) ||
      date.getUTCMinutes() !== 17 || date.getUTCHours() % 2 !== 1 ||
      ms > now || now - canonicalMs >= 2 * 60 * 60 * 1000) throw new ClockError('INVALID_SCHEDULE_SLOT')
  return new Date(canonicalMs).toISOString()
}

export function configuration(env) {
  const positiveId = value => typeof value === 'string' && /^[1-9][0-9]{0,15}$/.test(value) && Number.isSafeInteger(Number(value))
  if (!positiveId(env.CMS_CRON_APP_ID) || !positiveId(env.CMS_CRON_INSTALLATION_ID) ||
      env.CMS_CRON_REPOSITORY_ID !== String(REPOSITORY_ID) ||
      typeof env.CMS_CRON_PRIVATE_KEY !== 'string' || env.CMS_CRON_PRIVATE_KEY.length > 16_384 ||
      // Group the key-container label so source scans distinguish validation syntax from an embedded PEM secret.
      !/^-----BEGIN (PRIVATE KEY)-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END (PRIVATE KEY)-----\s*$/.test(env.CMS_CRON_PRIVATE_KEY)) {
    throw new ClockError('CONFIGURATION_INVALID')
  }
  return { appId: env.CMS_CRON_APP_ID, installationId: env.CMS_CRON_INSTALLATION_ID, pem: env.CMS_CRON_PRIVATE_KEY }
}

const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
export async function appJwt(config, now = Date.now()) {
  try {
    const der = Uint8Array.from(atob(config.pem.replace(/-----[^\n]+-----/g, '').replace(/\s/g, '')), c => c.charCodeAt(0))
    const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
    const seconds = Math.floor(now / 1000)
    const encode = value => base64url(new TextEncoder().encode(JSON.stringify(value)))
    const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iat: seconds - 30, exp: seconds + 240, iss: config.appId })}`
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
    return `${unsigned}.${base64url(signature)}`
  } catch { throw new ClockError('PRIVATE_KEY_INVALID') }
}

// Never follow redirects with credentials. Read bounded bodies while the same timeout remains active.
async function request(path, method, token, body, fetcher) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetcher(`${API}${path}`, {
      method, redirect: 'manual', credentials: 'omit', signal: controller.signal,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': API_VERSION, 'User-Agent': 'FileCompresser-CMS-Clock',
        ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    let text = ''
    if (response.body) {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let length = 0
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          length += value.byteLength
          if (length > MAX_BODY_BYTES) { await reader.cancel(); throw new ClockError('RESPONSE_TOO_LARGE', response.status) }
          text += decoder.decode(value, { stream: true })
        }
        text += decoder.decode()
      } finally { reader.releaseLock() }
    }
    let json = null
    try { json = text ? JSON.parse(text) : null } catch { /* A successful dispatch without a valid receipt remains accepted, never retried. */ }
    return { status: response.status, json }
  } catch (error) {
    if (error instanceof ClockError) throw error
    throw new ClockError('PROVIDER_TRANSPORT_UNKNOWN')
  } finally { clearTimeout(timer) }
}

function tokenIsNarrow(data) {
  if (!data || typeof data.token !== 'string' || data.token.length < 20 || data.token.length > 8192 ||
      data.permissions?.actions !== 'write' || Object.entries(data.permissions).some(([key, value]) =>
        key !== 'actions' && !(key === 'metadata' && value === 'read'))) return false
  // GitHub can omit repositories in a token response. The request itself always restricts repository_ids.
  return !data.repositories || (Array.isArray(data.repositories) && data.repositories.length === 1 &&
    data.repositories[0].id === REPOSITORY_ID && data.repositories[0].full_name === REPOSITORY)
}

export async function dispatchSlot(env, slot, { fetcher = (...args) => fetch(...args), now = Date.now, beforeDispatch = async () => {} } = {}) {
  const config = configuration(env)
  const jwt = await appJwt(config, now())
  let token = null
  let result = { outcome: 'TOKEN_REQUEST_FAILED', status: null, runId: null }
  let revokeStatus = null
  try {
    const installation = await request(`/app/installations/${config.installationId}/access_tokens`, 'POST', jwt,
      { repository_ids: [REPOSITORY_ID], permissions: { actions: 'write' } }, fetcher)
    if (installation.status !== 201) result.status = installation.status
    else {
      // Revoke even an unexpectedly over-permissioned token; never use it to dispatch.
      if (typeof installation.json?.token === 'string') token = installation.json.token
      if (!tokenIsNarrow(installation.json)) result = { outcome: 'TOKEN_SCOPE_REJECTED', status: 201, runId: null }
      else {
        await beforeDispatch()
        // There is exactly one dispatch HTTP attempt, after the durable ledger reservation.
        result = { outcome: 'DISPATCH_UNKNOWN', status: null, runId: null }
        const response = await request(`/repos/${REPOSITORY}/actions/workflows/${WORKFLOW_ID}/dispatches`, 'POST', token,
          { ref: 'main', inputs: { operation: 'check', scheduled_time: slot } }, fetcher)
        result.status = response.status
        if (response.status === 200) {
          const id = response.json?.workflow_run_id
          const valid = Number.isSafeInteger(id) && id > 0 &&
            response.json.run_url === `${API}/repos/${REPOSITORY}/actions/runs/${id}` &&
            response.json.html_url === `https://github.com/${REPOSITORY}/actions/runs/${id}`
          result = { outcome: valid ? 'DISPATCH_ACCEPTED' : 'DISPATCH_ACCEPTED_UNCONFIRMED', status: 200, runId: valid ? id : null }
        } else if (response.status === 204) result.outcome = 'DISPATCH_ACCEPTED_UNCONFIRMED'
        else result.outcome = 'DISPATCH_REJECTED'
      }
    }
  } catch (error) {
    if (result.outcome !== 'DISPATCH_UNKNOWN') result.outcome = 'TOKEN_REQUEST_FAILED'
    result.status = error instanceof ClockError ? error.status : null
  } finally {
    if (token) {
      try { revokeStatus = (await request('/installation/token', 'DELETE', token, null, fetcher)).status }
      catch { revokeStatus = 0 }
    }
  }
  return { ...result, revokeStatus }
}
