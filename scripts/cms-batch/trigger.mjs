const REPOSITORY = 'abdulhameed-developer/filecompresser'
const PERIOD_MS = 2 * 3600000
const botLogin = value => typeof value === 'string' && value.endsWith('[bot]')
export class PublishingTriggerError extends Error {
  constructor(code, message) { super(message); this.name = 'PublishingTriggerError'; this.code = code }
}
const refuse = (code, message) => { throw new PublishingTriggerError(code, message) }

// UTC odd hours :17 are Karachi even hours :17 (UTC+05, no DST).
export function publishingWindow(date = new Date()) {
  const time = date.getTime()
  if (!Number.isFinite(time)) throw new Error('A valid publishing window timestamp is required.')
  return String(Math.floor((time + 5 * 3600000 - 17 * 60000) / PERIOD_MS))
}

/** Classify only GitHub's trusted execution metadata, never an actor supplied
 * inside workflow inputs. Automated dispatches share the native schedule slot;
 * the existing durable publisher remains the duplicate-publication boundary. */
export function publishingTrigger(environment, event, now = new Date()) {
  const name = environment.GITHUB_EVENT_NAME
  if (environment.CMS_BATCH_ENABLED !== 'true' || environment.GITHUB_REPOSITORY !== REPOSITORY || environment.GITHUB_REF !== 'refs/heads/main' || !['schedule', 'workflow_dispatch', 'workflow_run'].includes(name)) refuse('UNTRUSTED_CONTEXT', 'Publishing is disabled or is not running from the trusted original main workflow.')
  const validatedAt = now.toISOString(), currentWindow = publishingWindow(now)
  const actor = environment.GITHUB_ACTOR, triggering = environment.GITHUB_TRIGGERING_ACTOR
  // Actions-write can rerun an owner's old urgent dispatch while actor/sender
  // still identify that owner. A dispatcher bot may only create a new timed
  // dispatch; it may not inherit the owner's untimed release exception.
  if (botLogin(triggering) && (triggering !== actor || environment.GITHUB_RUN_ATTEMPT && environment.GITHUB_RUN_ATTEMPT !== '1')) refuse('AUTOMATED_RERUN', 'An automated actor cannot rerun another publishing event. Create a fresh authenticated timed dispatch.')
  const provenance = { event: name, source: name === 'schedule' ? 'github-schedule' : 'ci-reconcile', scheduledWindow: name === 'schedule' ? currentWindow : null, scheduledTime: null, validatedAt }
  if (name !== 'workflow_dispatch') return provenance

  const operation = event?.inputs?.operation ?? 'check'
  if (!['check', 'seed'].includes(operation)) refuse('UNSUPPORTED_OPERATION', 'Unsupported publishing operation.')
  const scheduledTime = event?.inputs?.scheduled_time ?? ''
  const expectedLogin = environment.CMS_DISPATCH_BOT_LOGIN, expectedId = environment.CMS_DISPATCH_BOT_ID
  const automated = event?.sender?.type === 'Bot' || botLogin(actor) || actor && actor === expectedLogin || environment.GITHUB_ACTOR_ID && environment.GITHUB_ACTOR_ID === expectedId
  if (!automated) {
    if (scheduledTime !== '') refuse('MANUAL_TIMESTAMP', 'Only the configured scheduler App may supply an automatic publishing timestamp.')
    return { ...provenance, source: 'manual' }
  }
  if (typeof expectedLogin !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,98}\[bot\]$/.test(expectedLogin) || typeof expectedId !== 'string' || !/^[1-9][0-9]*$/.test(expectedId) || !Number.isSafeInteger(Number(expectedId))) refuse('DISPATCHER_UNCONFIGURED', 'The automatic dispatcher identity is not configured.')
  if (actor !== expectedLogin || environment.GITHUB_ACTOR_ID !== expectedId || event?.sender?.type !== 'Bot' || event.sender.login !== expectedLogin || !Number.isSafeInteger(event.sender.id) || String(event.sender.id) !== expectedId || typeof triggering !== 'string' || !triggering) refuse('DISPATCHER_IDENTITY', 'The automatic publishing dispatch did not originate from the configured scheduler App.')
  if (operation !== 'check' || event.inputs?.baseline_authoring_revision || event.inputs?.publication_run_id) refuse('DISPATCHER_OPERATION', 'The scheduler App may only check one timed content batch; it cannot seed publishing history.')
  if (typeof scheduledTime !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:17:00\.000Z$/.test(scheduledTime)) refuse('TIMESTAMP_FORMAT', 'An automatic dispatch requires its exact canonical UTC schedule timestamp.')
  const date = new Date(scheduledTime), time = date.getTime()
  if (!Number.isFinite(time) || date.toISOString() !== scheduledTime || date.getUTCHours() % 2 !== 1) refuse('TIMESTAMP_BOUNDARY', 'The automatic timestamp is not a valid two-hour publishing boundary.')
  const age = now.getTime() - time, scheduledWindow = publishingWindow(date)
  if (age < 0 || age >= PERIOD_MS || scheduledWindow !== currentWindow) refuse('TIMESTAMP_WINDOW', 'The automatic publishing timestamp is future, expired or outside the current schedule slot.')
  return { ...provenance, source: 'cloudflare-scheduler-app', scheduledWindow, scheduledTime }
}
