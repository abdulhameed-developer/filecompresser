import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { publishingTrigger, publishingWindow } from '../scripts/cms-batch/trigger.mjs'
import { publishingCheck } from '../scripts/cms-batch/publisher.mjs'
import { seedBatchState } from '../scripts/cms-batch/core.mjs'

const now = () => new Date('2026-12-04T09:18:00.000Z')
const stamp = '2026-12-04T09:17:00.000Z', login = 'owned-cms-scheduler[bot]', id = '12345'
type Event = { sender?: { login?: string; id?: unknown; type?: string }; inputs?: Record<string, unknown> }
function fixture() {
  const environment: Record<string, string | undefined> = { CMS_BATCH_ENABLED: 'true', GITHUB_REPOSITORY: 'abdulhameed-developer/filecompresser', GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_ACTOR: login, GITHUB_ACTOR_ID: id, GITHUB_TRIGGERING_ACTOR: login, GITHUB_RUN_ATTEMPT: '1', CMS_DISPATCH_BOT_LOGIN: login, CMS_DISPATCH_BOT_ID: id }
  const event: Event = { sender: { login, id: Number(id), type: 'Bot' }, inputs: { operation: 'check', scheduled_time: stamp } }
  return { environment, event }
}
function human() {
  const f = fixture()
  Object.assign(f.environment, { GITHUB_ACTOR: 'repository-owner', GITHUB_ACTOR_ID: '54321', GITHUB_TRIGGERING_ACTOR: 'repository-owner' })
  f.event.sender = { login: 'repository-owner', id: 54321, type: 'User' }
  f.event.inputs = { operation: 'check', scheduled_time: '' }
  return f
}

describe('authenticated publishing trigger classification', () => {
  it('gives native cron and the authenticated App the same automatic slot', () => {
    const f = fixture(), fallback = publishingTrigger(f.environment, f.event, now())
    const native = publishingTrigger({ ...f.environment, GITHUB_EVENT_NAME: 'schedule', CMS_DISPATCH_BOT_LOGIN: undefined, CMS_DISPATCH_BOT_ID: undefined }, {}, now())
    expect(fallback).toEqual({ event: 'workflow_dispatch', source: 'cloudflare-scheduler-app', scheduledWindow: publishingWindow(now()), scheduledTime: stamp, validatedAt: now().toISOString() })
    expect(native).toMatchObject({ event: 'schedule', source: 'github-schedule', scheduledWindow: fallback.scheduledWindow, scheduledTime: null })
  })
  it('preserves human urgent checks, seeding and human reruns without automatic timestamps', () => {
    for (const operation of ['check', 'seed']) {
      const f = human(); f.event.inputs!.operation = operation
      f.environment.CMS_DISPATCH_BOT_LOGIN = undefined; f.environment.CMS_DISPATCH_BOT_ID = undefined
      f.environment.GITHUB_RUN_ATTEMPT = '2'
      expect(publishingTrigger(f.environment, f.event, now())).toMatchObject({ source: 'manual', scheduledWindow: null, scheduledTime: null })
    }
  })
  it('keeps CI completion reconcile-only and independent of dispatcher configuration', () => {
    const f = fixture()
    expect(publishingTrigger({ ...f.environment, GITHUB_EVENT_NAME: 'workflow_run', CMS_DISPATCH_BOT_ID: undefined, CMS_DISPATCH_BOT_LOGIN: undefined }, {}, now())).toMatchObject({ source: 'ci-reconcile', scheduledWindow: null })
  })
  it('blocks the dispatch App from inheriting an owner manual exception through the rerun API', () => {
    const f = human(); f.environment.GITHUB_TRIGGERING_ACTOR = login; f.environment.GITHUB_RUN_ATTEMPT = '2'
    f.environment.CMS_DISPATCH_BOT_ID = undefined; f.environment.CMS_DISPATCH_BOT_LOGIN = undefined
    expect(() => publishingTrigger(f.environment, f.event, now())).toThrow(/cannot rerun/)
    const own = fixture(); own.environment.GITHUB_RUN_ATTEMPT = '2'
    expect(() => publishingTrigger(own.environment, own.event, now())).toThrow(/cannot rerun/)
  })
  it('allows an owner retry of the original timed App event only within its original bounded slot', () => {
    const f = fixture(); f.environment.GITHUB_TRIGGERING_ACTOR = 'repository-owner'; f.environment.GITHUB_RUN_ATTEMPT = '2'
    expect(publishingTrigger(f.environment, f.event, now()).scheduledWindow).toBe(publishingWindow(now()))
    expect(() => publishingTrigger(f.environment, f.event, new Date('2026-12-04T11:17:00.000Z'))).toThrow(/expired|slot/)
  })
  it('refuses bot untimed checks, seeding and seed-only fields', () => {
    for (const inputs of [{ operation: 'check' }, { operation: 'check', scheduled_time: '' }, { operation: 'seed', scheduled_time: stamp }, { operation: 'check', scheduled_time: stamp, baseline_authoring_revision: 'a'.repeat(40) }, { operation: 'check', scheduled_time: stamp, publication_run_id: '123' }]) {
      const f = fixture(); f.event.inputs = inputs
      expect(() => publishingTrigger(f.environment, f.event, now())).toThrow()
    }
  })
  it('fails closed for absent dispatcher configuration and mismatched actor/sender metadata', () => {
    const alterations: Array<(f: ReturnType<typeof fixture>) => void> = [
      f => { f.environment.CMS_DISPATCH_BOT_ID = undefined },
      f => { f.environment.CMS_DISPATCH_BOT_LOGIN = undefined },
      f => { f.environment.CMS_DISPATCH_BOT_ID = '012345' },
      f => { f.environment.GITHUB_ACTOR_ID = '99999' },
      f => { f.environment.GITHUB_ACTOR = 'another-app[bot]'; f.environment.GITHUB_TRIGGERING_ACTOR = 'another-app[bot]' },
      f => { f.event.sender!.id = 99999 },
      f => { f.event.sender!.id = id },
      f => { f.event.sender!.login = 'another-app[bot]' },
      f => { f.event.sender!.type = 'User' },
      f => { f.event.sender = undefined },
      f => { f.environment.GITHUB_TRIGGERING_ACTOR = undefined },
    ]
    for (const alter of alterations) { const f = fixture(); alter(f); expect(() => publishingTrigger(f.environment, f.event, now())).toThrow() }
  })
  it('does not allow a human to spoof an automatic timestamp or an unknown operation', () => {
    const f = human(); f.event.inputs!.scheduled_time = stamp
    expect(() => publishingTrigger(f.environment, f.event, now())).toThrow(/configured scheduler/)
    f.event.inputs = { operation: 'unknown' }
    expect(() => publishingTrigger(f.environment, f.event, now())).toThrow(/Unsupported/)
  })
  it.each(['', '2026-12-04T09:17:00Z', '2026-12-04T14:17:00.000+05:00', '2026-12-04T09:17:01.000Z', '2026-12-04T09:18:00.000Z', '2026-12-04T08:17:00.000Z', '2026-02-30T09:17:00.000Z', '2026-12-04T11:17:00.000Z', '2026-12-04T07:17:00.000Z'])('rejects malformed, non-boundary, future or stale provider time %s', scheduled_time => {
    const f = fixture(); f.event.inputs!.scheduled_time = scheduled_time
    expect(() => publishingTrigger(f.environment, f.event, now())).toThrow()
  })
  it('accepts the complete current interval, rejects its exact end and handles the Karachi date boundary', () => {
    const f = fixture()
    expect(publishingTrigger(f.environment, f.event, new Date(stamp)).scheduledWindow).toBe(publishingWindow(now()))
    expect(publishingTrigger(f.environment, f.event, new Date('2026-12-04T11:16:59.999Z')).scheduledWindow).toBe(publishingWindow(now()))
    expect(() => publishingTrigger(f.environment, f.event, new Date('2026-12-04T11:17:00.000Z'))).toThrow()
    f.event.inputs!.scheduled_time = '2026-12-04T19:17:00.000Z'
    expect(publishingTrigger(f.environment, f.event, new Date('2026-12-05T00:18:00.000+05:00')).scheduledWindow).toBe(publishingWindow(new Date('2026-12-05T00:17:00.000+05:00')))
  })
  it('rejects disabled, non-main, fork and unsupported event contexts', () => {
    const f = fixture()
    for (const changed of [{ CMS_BATCH_ENABLED: 'false' }, { GITHUB_REF: 'refs/heads/content-review' }, { GITHUB_REPOSITORY: 'other/repository' }, { GITHUB_EVENT_NAME: 'push' }]) expect(() => publishingTrigger({ ...f.environment, ...changed }, f.event, now())).toThrow(/disabled|trusted/)
  })
})

describe('shared durable slot protection across both automatic providers', () => {
  const sha = (char: string) => char.repeat(40), digest = (char: string) => char.repeat(64)
  it.each([['schedule', 'workflow_dispatch'], ['workflow_dispatch', 'schedule']])('%s publishes B; %s cannot capture later C in that same slot', async (first, second) => {
    const f = fixture(), effects: string[] = []
    let state: Record<string, unknown> = { core: seedBatchState({ sourceRevision: sha('a'), publicDigest: digest('a') }), pending: null }
    const store = { read: async () => ({ head: sha('d'), state }), write: async ({ state: next }: { state: Record<string, unknown> }) => { state = structuredClone(next); return { head: sha('d'), state } } }
    const ports = {
      observe: async () => ({ mainRevision: sha('a'), sourceRevision: sha('b') }),
      prepare: async () => { effects.push('prepare'); return { changedPaths: ['content/home/home.json'], eligiblePaths: ['content/home/home.json'], draftOnlyPaths: [], ignoredAssetPaths: [], publicChanged: true, candidateTree: sha('b'), candidateCapture: { sourceRevision: sha('b'), publicDigest: digest('b') }, mainCapture: { sourceRevision: sha('a'), publicDigest: digest('a') } } },
      expectedPaths: () => [],
      ensureCandidate: async (pending: Record<string, unknown>) => { effects.push('candidate'); return { ...pending, candidateRevision: sha('b') } },
      ensurePr: async (pending: Record<string, unknown>) => { effects.push('pr'); return { ...pending, prNumber: 20 } },
      inspectPr: async () => ({ headRevision: sha('b'), baseRevision: sha('a'), state: 'open', merged: false, mergeable: true, mergeableState: 'clean', checksPassed: true }),
      merge: async (pending: Record<string, unknown>) => { effects.push('merge'); return { ...pending, mergeRevision: sha('c'), mergeBase: sha('a') } },
      publication: async () => ({ outcome: 'success', evidence: { ciPassed: true, productionPassed: true, protectedPrMerged: true, sourceRevision: sha('b'), publicDigest: digest('b'), publishedRevision: sha('c') }, ciRunId: 123, cloudflareDeploymentId: 'verified-fixture' }),
    }
    const slot = (event: string) => publishingTrigger({ ...f.environment, GITHUB_EVENT_NAME: event }, f.event, now()).scheduledWindow
    expect((await publishingCheck({ store, ports, allowNewBatch: true, allowMerge: true, scheduledWindow: slot(first) })).status).toBe('PUBLISHED')
    const afterB = [...effects]
    ports.observe = async () => ({ mainRevision: sha('c'), sourceRevision: sha('c') })
    expect((await publishingCheck({ store, ports, allowNewBatch: true, allowMerge: true, scheduledWindow: slot(second) })).status).toBe('RETRY_PENDING')
    expect(effects).toEqual(afterB)
    expect(effects.filter(item => item === 'pr')).toHaveLength(1)
    expect(effects.filter(item => item === 'merge')).toHaveLength(1)
    expect(state.lastScheduledWindow).toBe(slot(first))
  })
})

const temporary: string[] = []
afterEach(() => { for (const directory of temporary.splice(0)) rmSync(directory, { recursive: true, force: true }) })
describe('pre-credential trigger validation', () => {
  const cli = fileURLToPath(new URL('../scripts/cms-batch/validate-trigger.mjs', import.meta.url))
  it('runs a human no-op preflight without dependencies, Git operations or a publisher credential', () => {
    const f = human(), directory = mkdtempSync(path.join(tmpdir(), 'cms-trigger-owned-')); temporary.push(directory)
    const eventFile = path.join(directory, 'event.json'); writeFileSync(eventFile, JSON.stringify(f.event))
    const result = spawnSync(process.execPath, [cli], { cwd: directory, env: { ...process.env, ...f.environment, GITHUB_EVENT_PATH: eventFile, CMS_BATCH_APP_TOKEN: '' }, encoding: 'utf8' })
    expect(result.status).toBe(0)
    expect(JSON.parse(readFileSync(path.join(directory, '.qa-results/cms-publishing/trigger.json'), 'utf8'))).toMatchObject({ validation: 'PASSED', trigger: { source: 'manual', scheduledWindow: null } })
  })
  it('retains a safe failure before credential creation and never echoes an untrusted payload', () => {
    const f = fixture(), directory = mkdtempSync(path.join(tmpdir(), 'cms-trigger-owned-')); temporary.push(directory)
    const sentinel = randomUUID()
    const eventFile = path.join(directory, 'event.json'); f.event.inputs!.scheduled_time = 'UNTRUSTED_PAYLOAD_MUST_NOT_BE_LOGGED'; writeFileSync(eventFile, JSON.stringify(f.event))
    const result = spawnSync(process.execPath, [cli], { cwd: directory, env: { ...process.env, ...f.environment, GITHUB_EVENT_PATH: eventFile, CMS_BATCH_APP_TOKEN: sentinel }, encoding: 'utf8' })
    const receipt = readFileSync(path.join(directory, '.qa-results/cms-publishing/check.json'), 'utf8')
    expect(result.status).toBe(1); expect(receipt).toContain('TIMESTAMP_FORMAT')
    expect(receipt + result.stdout + result.stderr).not.toMatch(/UNTRUSTED_PAYLOAD/)
    expect(receipt + result.stdout + result.stderr).not.toContain(sentinel)
  })
  it('keeps preflight before privileged token creation and preserves the separate publisher permission', () => {
    const workflow = readFileSync(new URL('../.github/workflows/cms-publishing.yml', import.meta.url), 'utf8')
    expect(workflow.indexOf('node scripts/cms-batch/validate-trigger.mjs')).toBeLessThan(workflow.indexOf('actions/create-github-app-token@'))
    expect(workflow).toContain('permission-actions: read')
    expect(workflow).not.toContain('permission-actions: write')
    expect(workflow).toContain('group: filecompresser-cms-production-publisher')
    expect(workflow).toContain('cancel-in-progress: false')
    expect(workflow).toContain("cron: '17 1,3,5,7,9,11,13,15,17,19,21,23 * * *'")
  })
})
