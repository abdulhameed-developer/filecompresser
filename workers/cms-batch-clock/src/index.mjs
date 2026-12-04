import { DurableObject } from 'cloudflare:workers'
import { CRON, RETENTION_MS, ClockError, slotFromController, dispatchSlot } from './core.mjs'

export class CmsClockLedger extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx = ctx
    this.env = env
    this.tail = Promise.resolve()
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS clock_slots (
      slot TEXT PRIMARY KEY, scheduled_ms INTEGER NOT NULL, outcome TEXT NOT NULL,
      run_id INTEGER, http_status INTEGER, revoke_status INTEGER, updated_ms INTEGER NOT NULL)`)
  }

  // Serializes even network awaits; the durable primary key survives eviction/restarts.
  tick(scheduledTime) {
    const operation = this.tail.then(() => this.tickSerial(scheduledTime))
    this.tail = operation.catch(() => {})
    return operation
  }

  async tickSerial(scheduledTime) {
    const slot = slotFromController({ scheduledTime, cron: CRON })
    const canonicalMs = Date.parse(slot)
    const sql = this.ctx.storage.sql
    sql.exec('DELETE FROM clock_slots WHERE scheduled_ms < ?', Date.now() - RETENTION_MS)
    const existing = sql.exec('SELECT outcome, run_id, http_status FROM clock_slots WHERE slot = ?', slot).toArray()[0]
    if (existing) return { slot, outcome: 'DUPLICATE_SLOT', runId: existing.run_id, status: existing.http_status }
    sql.exec('INSERT INTO clock_slots(slot, scheduled_ms, outcome, updated_ms) VALUES (?, ?, ?, ?)', slot, canonicalMs, 'RESERVED', Date.now())
    // Persist before any provider write. A crash/ambiguous response must never resend this slot.
    await this.ctx.storage.sync()
    let result
    try {
      result = await dispatchSlot(this.env, slot, { beforeDispatch: async () => {
        sql.exec('UPDATE clock_slots SET outcome = ?, updated_ms = ? WHERE slot = ?', 'DISPATCHING', Date.now(), slot)
        await this.ctx.storage.sync()
      } })
    } catch (error) {
      result = { outcome: error instanceof ClockError ? error.code : 'CLOCK_FAILED', status: null, runId: null, revokeStatus: null }
    }
    sql.exec('UPDATE clock_slots SET outcome = ?, run_id = ?, http_status = ?, revoke_status = ?, updated_ms = ? WHERE slot = ?',
      result.outcome, result.runId, result.status, result.revokeStatus, Date.now(), slot)
    await this.ctx.storage.sync()
    if (result.revokeStatus !== null && result.revokeStatus !== 204) {
      console.warn(JSON.stringify({ slot, outcome: 'TOKEN_REVOCATION_UNCONFIRMED', status: result.revokeStatus }))
    }
    return { slot, outcome: result.outcome, runId: result.runId, status: result.status }
  }

  fetch() { return new Response('Not found', { status: 404 }) }
}

function logDecision(record) {
  // eslint-disable-next-line no-console -- Deliberate audit log: only slot/outcome/runId/status; never provider bodies or credentials.
  console.log(JSON.stringify(record))
}

const clock = {
  fetch() { return new Response('Not found', { status: 404 }) },
  async scheduled(controller, env) {
    controller.noRetry()
    let slot = null
    try {
      slot = slotFromController(controller)
      if (env.CMS_CRON_ENABLED !== 'true') {
        logDecision({ slot, outcome: 'DISABLED' })
        return
      }
      const result = await env.CLOCK_LEDGER.getByName('filecompresser-cms-production-clock-v1').tick(Date.parse(slot))
      logDecision(result)
    } catch (error) {
      console.error(JSON.stringify({ slot, outcome: error instanceof ClockError ? error.code : 'CLOCK_INVOCATION_FAILED' }))
      throw new Error('CMS_CLOCK_INVOCATION_FAILED')
    }
  },
}

export default clock
