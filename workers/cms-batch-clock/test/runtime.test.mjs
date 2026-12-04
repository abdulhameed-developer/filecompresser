import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { CRON } from '../src/core.mjs'
import { generatedEnv, installation, receipt } from './helpers.mjs'

const fixture = await generatedEnv()
const name = 'cms-clock-runtime-test'
const objectName = 'filecompresser-cms-production-clock-v1'
function currentSlot() {
  const date = new Date()
  date.setUTCMinutes(17, 0, 0)
  if (date.getUTCHours() % 2 !== 1) date.setUTCHours(date.getUTCHours() - 1)
  if (date.getTime() > Date.now()) date.setUTCHours(date.getUTCHours() - 2)
  return date
}
function instance(storage, counts, bindings = {}) {
  // Wrangler's pinned Miniflare exposes this supported converter for the documented options.
  return new Miniflare({ ...convertV4MiniflareOptions({
    name, modules: [
      { type: 'ESModule', path: fileURLToPath(new URL('../src/index.mjs', import.meta.url)) },
      { type: 'ESModule', path: fileURLToPath(new URL('../src/core.mjs', import.meta.url)) },
    ],
    compatibilityDate: '2026-12-04', cf: false,
    bindings: { ...fixture.env, ...bindings },
    durableObjects: { CLOCK_LEDGER: { className: 'CmsClockLedger', useSQLite: true } },
    outboundService: async request => {
      const url = new URL(request.url)
      assert.equal(url.origin, 'https://api.github.com')
      if (url.pathname.endsWith('/access_tokens')) {
        counts.mints++
        assert.deepEqual(await request.json(), { repository_ids: [1402802401], permissions: { actions: 'write' } })
        return Response.json(installation(), { status: 201 })
      }
      if (url.pathname.endsWith('/dispatches')) {
        counts.dispatches++
        const body = await request.json()
        assert.equal(body.ref, 'main'); assert.equal(body.inputs.operation, 'check')
        assert.equal(body.inputs.scheduled_time, currentSlot().toISOString())
        return Response.json(receipt(456))
      }
      if (url.pathname === '/installation/token') {
        counts.revokes++
        assert.equal(request.method, 'DELETE')
        return new Response(null, { status: 204 })
      }
      throw new Error('Unexpected outbound endpoint in isolated runtime test')
    },
  }), resourcePersistencePath: storage, telemetry: { enabled: false }, unsafeInspectDurableObjects: true })
}
async function storageFor(mf) { return mf.unsafeGetDurableObjectStorage(name, 'CmsClockLedger', { name: objectName }) }
async function trigger(mf, scheduledTime = currentSlot()) { return (await mf.getWorker()).scheduled({ cron: CRON, scheduledTime }) }

test('actual workerd late-second/fractional provider events dispatch one canonical input and share one durable SQLite key after restart', async () => {
  await delay(5)
  const canonical = currentSlot()
  const lateOffset = Math.min(55_900, Date.now() - canonical.getTime())
  const late = new Date(canonical.getTime() + lateOffset)
  const earlier = new Date(canonical.getTime() + Math.min(900, lateOffset))
  const dir = await mkdtemp(join(tmpdir(), 'filecompresser-clock-time-test-'))
  const counts = { mints: 0, dispatches: 0, revokes: 0 }
  let mf = instance(dir, counts)
  try {
    const outcomes = await Promise.all([trigger(mf, late), trigger(mf, earlier), trigger(mf, canonical)])
    assert.equal(outcomes.every(x => x.outcome === 'ok' && x.noRetry === true), true)
    assert.deepEqual(counts, { mints: 1, dispatches: 1, revokes: 1 })
    const rows = await (await storageFor(mf)).exec('SELECT slot, scheduled_ms, outcome FROM clock_slots')
    assert.deepEqual(rows, [{ slot: canonical.toISOString(), scheduled_ms: canonical.getTime(), outcome: 'DISPATCH_ACCEPTED' }])
    await mf.dispose()
    mf = instance(dir, counts)
    await trigger(mf, late)
    assert.deepEqual(counts, { mints: 1, dispatches: 1, revokes: 1 })
  } finally { await mf.dispose(); await rm(dir, { recursive: true, force: true }) }
})

test('actual workerd scheduled event, SQLite DO and concurrent retries issue only one dispatch; survives runtime restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'filecompresser-clock-test-'))
  const counts = { mints: 0, dispatches: 0, revokes: 0 }
  let mf = instance(dir, counts)
  try {
    assert.equal((await mf.dispatchFetch('https://no-public-trigger.invalid/anything')).status, 404)
    const outcomes = await Promise.all([trigger(mf), trigger(mf), trigger(mf)])
    assert.equal(outcomes.every(x => x.outcome === 'ok' && x.noRetry === true), true)
    assert.deepEqual(counts, { mints: 1, dispatches: 1, revokes: 1 })
    const rows = await (await storageFor(mf)).exec('SELECT slot, outcome, run_id, http_status, revoke_status FROM clock_slots')
    assert.deepEqual(rows, [{ slot: currentSlot().toISOString(), outcome: 'DISPATCH_ACCEPTED', run_id: 456, http_status: 200, revoke_status: 204 }])
    await mf.dispose()
    mf = instance(dir, counts)
    assert.equal((await trigger(mf)).outcome, 'ok')
    assert.deepEqual(counts, { mints: 1, dispatches: 1, revokes: 1 })
  } finally { await mf.dispose(); await rm(dir, { recursive: true, force: true }) }
})

test('actual SQLite reservation/uncertain slots are not retried; older unknown slot does not block next slot; retention bounded', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'filecompresser-clock-test-'))
  const counts = { mints: 0, dispatches: 0, revokes: 0 }
  const mf = instance(dir, counts)
  try {
    const sql = await storageFor(mf)
    // The runtime object constructor creates the real SQL schema before this test-owned seed.
    const current = currentSlot().getTime()
    await sql.exec('INSERT INTO clock_slots(slot, scheduled_ms, outcome, updated_ms) VALUES (?, ?, ?, ?)',
      new Date(current - 7_200_000).toISOString(), current - 7_200_000, 'DISPATCH_UNKNOWN', current - 7_200_000)
    await sql.exec('INSERT INTO clock_slots(slot, scheduled_ms, outcome, updated_ms) VALUES (?, ?, ?, ?)',
      new Date(current - 31 * 86_400_000).toISOString(), current - 31 * 86_400_000, 'RESERVED', current - 31 * 86_400_000)
    assert.equal((await trigger(mf)).outcome, 'ok')
    assert.deepEqual(counts, { mints: 1, dispatches: 1, revokes: 1 })
    const rows = await sql.exec('SELECT outcome FROM clock_slots ORDER BY scheduled_ms')
    assert.deepEqual(rows, [{ outcome: 'DISPATCH_UNKNOWN' }, { outcome: 'DISPATCH_ACCEPTED' }])
    // Simulate a crash after reservation (or an uncertain transport) for the known current slot.
    for (const outcome of ['RESERVED', 'DISPATCHING', 'DISPATCH_UNKNOWN']) {
      await sql.exec('UPDATE clock_slots SET outcome = ? WHERE slot = ?', outcome, currentSlot().toISOString())
      await trigger(mf)
    }
    assert.deepEqual(counts, { mints: 1, dispatches: 1, revokes: 1 })
  } finally { await mf.dispose(); await rm(dir, { recursive: true, force: true }) }
})

test('disabled runtime cannot dispatch or reserve a slot; no HTTP URL enables it', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'filecompresser-clock-test-'))
  const counts = { mints: 0, dispatches: 0, revokes: 0 }
  const mf = instance(dir, counts, { CMS_CRON_ENABLED: 'false' })
  try {
    await trigger(mf)
    assert.equal((await mf.dispatchFetch('https://no-public-trigger.invalid/dispatch?enable=true', { method: 'POST' })).status, 404)
    assert.deepEqual(counts, { mints: 0, dispatches: 0, revokes: 0 })
    const rows = await (await storageFor(mf)).exec('SELECT * FROM clock_slots')
    assert.deepEqual(rows, [])
  } finally { await mf.dispose(); await rm(dir, { recursive: true, force: true }) }
})
