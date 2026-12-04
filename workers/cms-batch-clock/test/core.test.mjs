import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { CRON, slotFromController, configuration, appJwt, dispatchSlot } from '../src/core.mjs'
import { generatedEnv, installation, receipt, SLOT, NOW, TOKEN } from './helpers.mjs'

const fixture = await generatedEnv()
const json = (data, status = 200) => new Response(JSON.stringify(data), { status })
function provider(dispatch = () => json(receipt()), mint = () => json(installation(), 201), revoke = () => new Response(null, { status: 204 })) {
  const calls = []
  return { calls, fetcher: async (url, init) => {
    calls.push({ url, ...init })
    if (url.endsWith('/access_tokens')) return mint(url, init)
    if (url.endsWith('/dispatches')) return dispatch(url, init)
    if (url.endsWith('/installation/token')) return revoke(url, init)
    throw new Error('Unexpected test endpoint')
  } }
}
const options = p => ({ ...p, now: () => NOW })

test('accepts the current UTC odd-hour :17 minute and returns its canonical slot; rejects future/old/malformed controllers', () => {
  const good = { cron: CRON, scheduledTime: Date.parse(SLOT) }
  assert.equal(slotFromController(good, NOW), SLOT)
  assert.equal(slotFromController(good, Date.parse(SLOT) + 7_199_999), SLOT)
  assert.equal(slotFromController({ ...good, scheduledTime: Date.parse(SLOT) + 1 }, NOW), SLOT)
  for (const [event, now] of [[good, Date.parse(SLOT) - 1], [good, Date.parse(SLOT) + 7_200_000],
    [{ ...good, cron: '* * * * *' }, NOW], [{ ...good, scheduledTime: Date.parse(SLOT) + 60_000 }, NOW + 60_000],
    [{ ...good, scheduledTime: Date.parse(SLOT) - 3_600_000 }, NOW], [{ ...good, scheduledTime: NaN }, NOW],
    [{ ...good, scheduledTime: SLOT }, NOW]]) assert.throws(() => slotFromController(event, now), /INVALID_SCHEDULE_SLOT/)
})

test('observed Cloudflare scheduledTime 1796375875900 normalizes 09:17:55.900 to the 09:17 canonical slot', () => {
  const observed = 1796375875900
  assert.equal(new Date(observed).toISOString(), '2026-12-04T09:17:55.900Z')
  assert.equal(slotFromController({ cron: CRON, scheduledTime: observed }, observed + 1000), SLOT)
})

test('different valid late seconds/milliseconds share one canonical slot while a future raw timestamp is rejected', () => {
  const canonical = Date.parse(SLOT)
  const timestamps = [canonical, canonical + 1, canonical + 900, canonical + 55_900, canonical + 59_999]
  assert.deepEqual(timestamps.map(scheduledTime => slotFromController({ cron: CRON, scheduledTime }, canonical + 60_000)), timestamps.map(() => SLOT))
  assert.throws(() => slotFromController({ cron: CRON, scheduledTime: canonical + 55_900 }, canonical + 55_899), /INVALID_SCHEDULE_SLOT/)
  assert.throws(() => slotFromController({ cron: CRON, scheduledTime: canonical + 0.5 }, canonical + 60_000), /INVALID_SCHEDULE_SLOT/)
})

test('canonical two-hour expiry rejects a late provider timestamp even when its raw age is under two hours', () => {
  const canonical = Date.parse(SLOT)
  const event = { cron: CRON, scheduledTime: canonical + 55_900 }
  assert.equal(slotFromController(event, canonical + 7_199_999), SLOT)
  assert.equal(canonical + 7_200_000 - event.scheduledTime < 7_200_000, true)
  assert.throws(() => slotFromController(event, canonical + 7_200_000), /INVALID_SCHEDULE_SLOT/)
  assert.throws(() => slotFromController(event, canonical + 7_200_001), /INVALID_SCHEDULE_SLOT/)
})

test('fails closed for repository mismatch, nonnumeric App identity and unsupported private-key container', () => {
  for (const patch of [{ CMS_CRON_REPOSITORY_ID: '1' }, { CMS_CRON_APP_ID: '123/evil' },
    { CMS_CRON_INSTALLATION_ID: '0' }, { CMS_CRON_PRIVATE_KEY: 'not a key' },
    { CMS_CRON_PRIVATE_KEY: fixture.env.CMS_CRON_PRIVATE_KEY.replaceAll('PRIVATE KEY', 'RSA PRIVATE KEY') }]) {
    assert.throws(() => configuration({ ...fixture.env, ...patch }), /CONFIGURATION_INVALID/)
  }
})

test('WebCrypto JWT signature verifies independently and has a bounded short lifetime', async () => {
  const jwt = await appJwt(configuration(fixture.env), NOW)
  const [head, body, signature] = jwt.split('.')
  assert.deepEqual(JSON.parse(Buffer.from(head, 'base64url')), { alg: 'RS256', typ: 'JWT' })
  const claims = JSON.parse(Buffer.from(body, 'base64url'))
  assert.equal(claims.iss, fixture.env.CMS_CRON_APP_ID)
  assert.equal(claims.iat, Math.floor(NOW / 1000) - 30)
  assert.equal(claims.exp - claims.iat, 270)
  assert.equal(await webcrypto.subtle.verify('RSASSA-PKCS1-v1_5', fixture.publicKey,
    Buffer.from(signature, 'base64url'), new TextEncoder().encode(`${head}.${body}`)), true)
})

test('uses only fixed GitHub endpoints, exact repository scope/Actions write and captured main-slot inputs; revokes token', async () => {
  const p = provider(); let reserved = false
  const result = await dispatchSlot(fixture.env, SLOT, options({ ...p, beforeDispatch: async () => { reserved = true } }))
  assert.deepEqual(result, { outcome: 'DISPATCH_ACCEPTED', status: 200, runId: 123, revokeStatus: 204 })
  assert.equal(reserved, true)
  assert.equal(p.calls.length, 3)
  assert.equal(p.calls[0].url, 'https://api.github.com/app/installations/234567/access_tokens')
  assert.deepEqual(JSON.parse(p.calls[0].body), { repository_ids: [1402802401], permissions: { actions: 'write' } })
  assert.equal(p.calls[1].url, 'https://api.github.com/repos/abdulhameed-developer/filecompresser/actions/workflows/439283620/dispatches')
  assert.deepEqual(JSON.parse(p.calls[1].body), { ref: 'main', inputs: { operation: 'check', scheduled_time: SLOT } })
  assert.equal(p.calls[1].headers.Authorization, `Bearer ${TOKEN}`)
  assert.equal(p.calls[2].method, 'DELETE')
  assert.equal(p.calls[2].url, 'https://api.github.com/installation/token')
  for (const call of p.calls) {
    assert.equal(call.redirect, 'manual'); assert.equal(call.credentials, 'omit')
    assert.equal(call.headers['X-GitHub-Api-Version'], '2026-03-10')
    assert.equal(call.signal instanceof AbortSignal, true)
  }
})

test('rejects broader token permissions and wrong-repository token response; revokes without dispatching', async () => {
  for (const mint of [{ ...installation(), permissions: { actions: 'write', contents: 'write' } },
    { ...installation(), repositories: [{ id: 99, full_name: 'other/repository' }] }]) {
    const p = provider(undefined, () => json(mint, 201))
    const result = await dispatchSlot(fixture.env, SLOT, options(p))
    assert.equal(result.outcome, 'TOKEN_SCOPE_REJECTED'); assert.equal(result.revokeStatus, 204)
    assert.deepEqual(p.calls.map(x => x.method), ['POST', 'DELETE'])
  }
})

test('204 and malformed/unrelated 200 receipts remain accepted but unconfirmed; never retried', async () => {
  for (const response of [() => new Response(null, { status: 204 }), () => json({ workflow_run_id: '123' }),
    () => json({ ...receipt(), run_url: 'https://attacker.invalid/123' }), () => new Response('bad-json')]) {
    const p = provider(response); const result = await dispatchSlot(fixture.env, SLOT, options(p))
    assert.equal(result.outcome, 'DISPATCH_ACCEPTED_UNCONFIRMED'); assert.equal(result.runId, null)
    assert.equal(p.calls.filter(x => x.url.endsWith('/dispatches')).length, 1)
    assert.equal(result.revokeStatus, 204)
  }
})

test('transport uncertainty is retained, dispatch is attempted once, and token revocation still runs', async () => {
  const p = provider(() => { throw new Error(`private provider response ${TOKEN}`) })
  const result = await dispatchSlot(fixture.env, SLOT, options(p))
  assert.deepEqual(result, { outcome: 'DISPATCH_UNKNOWN', status: null, runId: null, revokeStatus: 204 })
  assert.equal(JSON.stringify(result).includes(TOKEN), false)
  assert.equal(p.calls.filter(x => x.url.endsWith('/dispatches')).length, 1)
})

test('HTTP rejection has no automatic retry; failed revocation is visible without exposing credentials', async () => {
  const p = provider(() => json({ message: TOKEN }, 403), undefined, () => json({}, 500))
  const result = await dispatchSlot(fixture.env, SLOT, options(p))
  assert.deepEqual(result, { outcome: 'DISPATCH_REJECTED', status: 403, runId: null, revokeStatus: 500 })
  assert.equal(JSON.stringify(result).includes(TOKEN), false)
  assert.equal(p.calls.length, 3)
})

test('redirect response is rejected without an additional destination request', async () => {
  const p = provider(() => new Response(null, { status: 302, headers: { Location: 'https://attacker.invalid/' } }))
  const result = await dispatchSlot(fixture.env, SLOT, options(p))
  assert.equal(result.outcome, 'DISPATCH_REJECTED'); assert.equal(result.status, 302)
  assert.equal(p.calls.length, 3)
  assert.equal(p.calls.every(call => call.url.startsWith('https://api.github.com/')), true)
})

test('mint authentication failure makes no dispatch and exposes neither response body nor JWT', async () => {
  const p = provider(undefined, () => json({ message: TOKEN }, 401))
  const result = await dispatchSlot(fixture.env, SLOT, options(p))
  assert.deepEqual(result, { outcome: 'TOKEN_REQUEST_FAILED', status: 401, runId: null, revokeStatus: null })
  assert.equal(p.calls.length, 1); assert.equal(JSON.stringify(result).includes(TOKEN), false)
})

test('oversized dispatch receipt is uncertain rather than retried; revocation still occurs', async () => {
  const p = provider(() => new Response('x'.repeat(17_000)))
  const result = await dispatchSlot(fixture.env, SLOT, options(p))
  assert.equal(result.outcome, 'DISPATCH_UNKNOWN'); assert.equal(result.status, 200)
  assert.equal(result.revokeStatus, 204); assert.equal(p.calls.length, 3)
})

test('a durable pre-dispatch failure cannot send the dispatch; minted token is revoked', async () => {
  const p = provider()
  const result = await dispatchSlot(fixture.env, SLOT, options({ ...p, beforeDispatch: async () => { throw new Error('storage unavailable') } }))
  assert.equal(result.outcome, 'TOKEN_REQUEST_FAILED'); assert.equal(result.revokeStatus, 204)
  assert.equal(p.calls.some(x => x.url.endsWith('/dispatches')), false)
})

test('stalled provider request is bounded by its abort timer with no dispatch or automatic retry', async () => {
  let calls = 0
  const started = Date.now()
  const result = await dispatchSlot(fixture.env, SLOT, { now: () => NOW,
    fetcher: (_url, init) => new Promise((_resolve, reject) => {
      calls++
      init.signal.addEventListener('abort', () => reject(new Error('owned test timeout')), { once: true })
    }) })
  assert.equal(result.outcome, 'TOKEN_REQUEST_FAILED'); assert.equal(calls, 1)
  assert.equal(Date.now() - started >= 6900 && Date.now() - started < 12000, true)
})
