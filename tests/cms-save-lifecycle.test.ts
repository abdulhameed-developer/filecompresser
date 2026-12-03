import { describe, expect, it, vi } from 'vitest'
import { prepareVerifiedSave, confirmPendingSave, getSaveStatus, stableSaveJson, classifySaveError } from '../tina/save-lifecycle.mjs'

const UPDATE = 'mutation($collection: String!, $relativePath: String!, $params: DocumentUpdateMutation!) { updateDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }'
const CREATE = UPDATE.replaceAll('updateDocument', 'createDocument')
const values = { title: 'Saved title', published: true, archived: false, list: ['one', 'two'], faq: [{ question: 'Why?', answer: 'Because.' }], date: '2026-12-03T00:00:00.000Z', nested: { empty: [], flag: false } }
type Values = typeof values
const collection = { name: 'post', path: 'content/posts' }

function fixture(options: { mode?: 'success' | 'auth-false' | 'network' | 'mismatch' | 'create' | 'slow' | 'wrong-path' | 'server' | 'post-write-failure'; published?: boolean; local?: boolean } = {}) {
  let activeBranch = 'content-review', stored: Values = structuredClone(values), writes = 0, reads = 0
  let release = () => {}
  const gate = new Promise<void>(resolve => { release = resolve })
  const alerts = { success: vi.fn((_message: unknown, _options?: unknown) => () => {}), error: vi.fn((_message: unknown, _options?: unknown) => () => {}), warn: vi.fn((_message: unknown, _options?: unknown) => () => {}) }
  const transformPayload = vi.fn((_name: string, input: object) => ({ post: input }))
  const request = vi.fn(async function(this: unknown, query: string, args?: { variables: { collection: string; relativePath: string; params?: { post: Values } } }) {
    expect(this).toBe(client)
    if (query.includes('mutation')) {
      writes++
      if (options.mode === 'slow') await gate
      if (options.mode === 'server') throw Object.assign(new Error('private provider details'), { status: 503 })
      if (options.mode !== 'mismatch') stored = structuredClone(args!.variables.params!.post)
      if (options.mode === 'network') throw new Error('Network failed after remote commit: secret token must not appear')
      return { [options.mode === 'create' ? 'createDocument' : 'updateDocument']: { __typename: 'Post' } }
    }
    reads++
    return { document: { _values: options.mode === 'mismatch' ? { ...stored, title: 'Older title' } : stored, _sys: { path: options.mode === 'wrong-path' ? 'content/posts/unrelated.json' : 'content/posts/example.json', relativePath: 'example.json' } } }
  })
  const client = { request, schema: { transformPayload }, isLocalMode: options.local === true, getBranch: () => encodeURIComponent(activeBranch) }
  const cms = { api: { tina: client }, alerts }
  const currentValues = { ...structuredClone(values), published: options.published ?? true }
  const form = {
    path: options.mode === 'create' ? undefined : 'content/posts/example.json',
    values: currentValues,
    initialize: vi.fn(),
    onSubmit: async (input: Values) => {
      if (options.mode === 'auth-false') return
      try {
        await cms.api.tina.request(options.mode === 'create' ? CREATE : UPDATE, { variables: { collection: 'post', relativePath: options.mode === 'create' ? '/example.json' : 'example.json', params: { post: input } } })
        if (options.mode === 'post-write-failure') throw new Error('Optional search index refresh failed after stored content was verified')
        cms.alerts.success(options.mode === 'create' ? 'Document created!' : 'Document updated!')
      } catch (error) { cms.alerts.error(() => String(error), { title: 'Save Failed' } as never); throw error }
    }
  }
  // Match installed Tina Form.handleSubmit's meaningful behavior: failed
  // submissions must throw through onSubmit, otherwise it initializes values.
  const handleSubmit = async (input = currentValues) => { try { await form.onSubmit(input); form.initialize(input); return true } catch { return false } }
  const prepare = (input = currentValues) => prepareVerifiedSave({ cms, form, collection, values: input }, { attempts: 2, delayMs: 1, timeoutMs: 50, mutationTimeoutMs: 50 })
  return { cms, client, form, currentValues, prepare, handleSubmit, request, alerts, transformPayload, setBranch: (next: string) => { activeBranch = next }, setStored: (next: Values) => { stored = structuredClone(next) }, release, counts: () => ({ writes, reads }) }
}

describe('verified hosted Save lifecycle', () => {
  it('confirms actual serialized mutation values by readback before truthful success', async () => {
    const f = fixture(); f.prepare()
    expect(await f.handleSubmit()).toBe(true)
    expect(f.counts()).toEqual({ writes: 1, reads: 1 })
    expect(f.form.initialize).toHaveBeenCalledOnce()
    expect(f.alerts.success).toHaveBeenCalledTimes(1)
    expect(f.alerts.success.mock.calls[0][0]).toMatch(/Saved to Content Review.*not live/)
    expect(getSaveStatus(f.form)).toEqual({ status: 'CONFIRMED', pending: false })
  })
  it('keeps dirty values when native authentication=false returns undefined without a mutation', async () => {
    const f = fixture({ mode: 'auth-false' }); f.prepare()
    expect(await f.handleSubmit()).toBe(false)
    expect(f.counts()).toEqual({ writes: 0, reads: 0 })
    expect(f.form.initialize).not.toHaveBeenCalled()
    expect(f.alerts.success).not.toHaveBeenCalled()
    expect(typeof f.alerts.warn.mock.calls[0][0]).toBe('string')
    expect(f.alerts.warn.mock.calls[0][0]).toMatch(/No content request was submitted/)
    expect(getSaveStatus(f.form)).toEqual({ status: 'FAILED', pending: false })
  })
  it('does not initialize or claim success when the document readback is stale', async () => {
    const f = fixture({ mode: 'mismatch' }); f.prepare()
    expect(await f.handleSubmit()).toBe(false)
    expect(f.form.initialize).not.toHaveBeenCalled()
    expect(f.alerts.success).not.toHaveBeenCalled()
    expect(f.alerts.error).not.toHaveBeenCalled()
    expect(f.alerts.warn).toHaveBeenCalled()
    expect(getSaveStatus(f.form)).toEqual({ status: 'UNCERTAIN', pending: true })
  })
  it('never resends an uncertain write, even when Save is clicked again', async () => {
    const f = fixture({ mode: 'network' }); f.prepare()
    expect(await f.handleSubmit()).toBe(false)
    f.prepare()
    expect(await f.handleSubmit()).toBe(false)
    expect(f.counts().writes).toBe(1)
    expect(f.form.initialize).not.toHaveBeenCalled()
  })
  it('explicitly confirms an uncertain remote commit using only a read, then clears the same form without another write', async () => {
    const f = fixture({ mode: 'network' }); f.prepare()
    expect(await f.handleSubmit()).toBe(false)
    expect(await confirmPendingSave({ cms: f.cms, form: f.form })).toEqual({ status: 'CONFIRMED', relativePath: 'example.json' })
    expect(f.form.initialize).not.toHaveBeenCalled()
    f.prepare()
    expect(await f.handleSubmit()).toBe(true)
    expect(f.counts()).toEqual({ writes: 1, reads: 1 })
  })
  it('preserves newer unsaved text while confirming an older request', async () => {
    const f = fixture({ mode: 'network' }); f.prepare(); await f.handleSubmit()
    const newer = { ...f.currentValues, title: 'Newer entered text' }
    f.prepare(newer)
    await confirmPendingSave({ cms: f.cms, form: f.form })
    expect(await f.handleSubmit(newer)).toBe(false)
    expect(f.counts().writes).toBe(1)
    expect(f.form.initialize).not.toHaveBeenCalled()
  })
  it('coalesces duplicate calls in the same tick into one native Save', async () => {
    const f = fixture({ mode: 'slow' }); f.prepare()
    const first = f.form.onSubmit(f.currentValues), second = f.form.onSubmit(f.currentValues)
    expect(second).toBe(first)
    f.release(); await first
    expect(f.counts().writes).toBe(1)
  })
  it('bounds an unknown mutation response, then verifies its late commit without resending', async () => {
    const f = fixture({ mode: 'slow' }); f.prepare()
    expect(await f.handleSubmit()).toBe(false)
    expect(getSaveStatus(f.form)).toEqual({ status: 'UNCERTAIN', pending: true })
    expect(f.form.initialize).not.toHaveBeenCalled()
    f.release(); await new Promise(resolve => setTimeout(resolve, 0))
    expect(await confirmPendingSave({ cms: f.cms, form: f.form })).toMatchObject({ status: 'CONFIRMED' })
    f.prepare(); expect(await f.handleSubmit()).toBe(true)
    expect(f.counts().writes).toBe(1)
  })
  it('never clears an unconfirmed pending Save after a mismatching recovery read', async () => {
    const f = fixture({ mode: 'mismatch' }); f.prepare(); await f.handleSubmit()
    await expect(confirmPendingSave({ cms: f.cms, form: f.form })).rejects.toMatchObject({ code: 'SAVE_UNCERTAIN' })
    expect(getSaveStatus(f.form)).toEqual({ status: 'UNCERTAIN', pending: true })
    expect(f.form.initialize).not.toHaveBeenCalled()
    expect(f.counts().writes).toBe(1)
  })
  it('serializes content submissions sharing one hosted client, while normal read queries remain available', async () => {
    const f = fixture({ mode: 'slow' }); f.prepare()
    const native = f.form.onSubmit
    const second = { path: 'content/posts/example.json', onSubmit: async (input: Values) => native(input) }
    prepareVerifiedSave({ cms: f.cms, form: second, collection, values: f.currentValues })
    const firstFlight = f.form.onSubmit(f.currentValues)
    await Promise.resolve()
    await f.client.request('query BrowserRead { document { _values } }')
    await expect(second.onSubmit(f.currentValues)).rejects.toMatchObject({ code: 'SAVE_BUSY' })
    f.release(); await firstFlight
    expect(f.counts().writes).toBe(1)
  })
  it('rejects a wrong branch before any mutation', () => {
    const f = fixture(); f.setBranch('main')
    expect(() => f.prepare()).toThrow(/Switch to Content Review/)
    expect(f.counts().writes).toBe(0)
  })
  it('checks the actual branch again after preparation', async () => {
    const f = fixture(); f.prepare(); f.setBranch('main')
    expect(await f.handleSubmit()).toBe(false)
    expect(f.counts().writes).toBe(0)
    expect(f.form.initialize).not.toHaveBeenCalled()
  })
  it('does not confirm readback from a different record path', async () => {
    const f = fixture({ mode: 'wrong-path' }); f.prepare()
    expect(await f.handleSubmit()).toBe(false)
    expect(getSaveStatus(f.form).pending).toBe(true)
  })
  it('verifies newly created records with Tina leading-slash relative paths', async () => {
    const f = fixture({ mode: 'create' }); f.prepare()
    expect(await f.handleSubmit()).toBe(true)
    expect(f.alerts.success.mock.calls[0][0]).toMatch(/Saved to Content Review/)
  })
  it('calls ordinary queries unchanged with the original client receiver', async () => {
    const f = fixture(); f.prepare()
    await f.client.request('query ExistingQuery { document { _values } }')
    expect(f.request).toHaveBeenCalledWith('query ExistingQuery { document { _values } }', undefined)
    expect(f.counts()).toEqual({ writes: 0, reads: 1 })
  })
  it('leaves local filesystem submit behavior and client request untouched', async () => {
    const f = fixture({ local: true, mode: 'auth-false' }), native = f.form.onSubmit
    expect(f.prepare()).toEqual({ status: 'LOCAL_FILESYSTEM' })
    expect(f.client.request).toBe(f.request)
    expect(f.form.onSubmit).toBe(native)
  })
  it.each([false, true])('distinguishes draft and archive confirmations (%s)', async archived => {
    const f = fixture({ published: false }); f.currentValues.archived = archived; f.prepare()
    expect(await f.handleSubmit()).toBe(true)
    expect(f.alerts.success.mock.calls[0][0]).toMatch(archived ? /archive change.*not live/ : /draft.*unpublished/)
  })
  it('retains a failed provider mutation as pending and sanitizes the classified message', async () => {
    const f = fixture({ mode: 'server' }); f.prepare()
    await expect(f.form.onSubmit(f.currentValues)).rejects.toMatchObject({ code: 'SERVER' })
    expect(getSaveStatus(f.form).pending).toBe(true)
    expect(f.alerts.error).not.toHaveBeenCalled()
  })
  it('confirms stored content despite a subsequent native editor refresh failure, without inviting duplicate writes', async () => {
    const f = fixture({ mode: 'post-write-failure' }); f.prepare()
    expect(await f.handleSubmit()).toBe(true)
    expect(f.counts()).toEqual({ writes: 1, reads: 1 })
    expect(f.form.initialize).toHaveBeenCalledOnce()
    expect(getSaveStatus(f.form)).toEqual({ status: 'CONFIRMED', pending: false })
    expect(f.alerts.warn.mock.calls[0][0]).toMatch(/Save was verified.*refresh failed/)
    expect(f.alerts.error).not.toHaveBeenCalled()
  })
  it('does not replace original console methods', async () => {
    const original = console.error, f = fixture({ mode: 'server' }); f.prepare(); await f.handleSubmit()
    expect(console.error).toBe(original)
  })
  it('returns a no-op for a read-only pending check without a previous uncertain Save', async () => {
    const f = fixture(); f.prepare()
    expect(await confirmPendingSave({ cms: f.cms, form: f.form })).toEqual({ status: 'NO_PENDING_SAVE' })
    expect(f.counts()).toEqual({ writes: 0, reads: 0 })
  })
})

type InstalledForm = {
  onSubmit: (input: Values) => Promise<void>
  beforeSubmit?: (input: Values) => Promise<Values>
  finalForm: { registerField: (field: string, subscriber: () => void, subscription: object) => () => void; change: (field: string, value: unknown) => void; submit: () => Promise<unknown>; getState: () => { dirty: boolean; values: Values; submitError?: unknown } }
}
let installedForm: Promise<new (options: object) => InstalledForm> | undefined
function actualInstalledForm() {
  installedForm ||= (async () => {
    // Load the actual installed Form implementation. Only ESM-to-CJS module
    // syntax is compiled for Node's dependency interoperability; no vendor
    // function, auth result, Form.handleSubmit or Final Form is replaced.
    const { createRequire } = await import('node:module')
    const { readFile } = await import('node:fs/promises')
    const { runInThisContext } = await import('node:vm')
    const { transpileModule, ModuleKind, ScriptTarget } = await import('typescript')
    const entry = createRequire(import.meta.url).resolve('tinacms'), require = createRequire(entry)
    const source = await readFile(entry, 'utf8')
    const { outputText } = transpileModule(source, { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022, esModuleInterop: true } })
    const vendorModule = { exports: {} as Record<string, unknown> }
    runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(require, vendorModule, vendorModule.exports)
    return vendorModule.exports.Form as new (options: object) => InstalledForm
  })()
  return installedForm
}

describe('actual installed Tina Form submission regression', () => {
  it('keeps final-form dirty when native onSubmit returns undefined without sending an authenticated mutation', async () => {
    const Form = await actualInstalledForm(), f = fixture({ mode: 'auth-false' })
    const form = new Form({ id: 'content/posts/example.json', label: 'Fixture', fields: [], initialValues: values, onSubmit: f.form.onSubmit })
    form.beforeSubmit = async input => { prepareVerifiedSave({ cms: f.cms, form, collection, values: input }); return input }
    form.finalForm.registerField('title', () => {}, { value: true, dirty: true })
    form.finalForm.change('title', 'Unsaved title must remain')
    await form.finalForm.submit()
    expect(form.finalForm.getState().dirty).toBe(true)
    expect(form.finalForm.getState().values.title).toBe('Unsaved title must remain')
    expect(form.finalForm.getState().submitError).toMatchObject({ code: 'SAVE_NOT_SUBMITTED' })
    expect(f.counts().writes).toBe(0)
  }, 30000)
  it('initializes the actual installed Form only after the mutation and exact readback agree', async () => {
    const Form = await actualInstalledForm(), f = fixture()
    const form = new Form({ id: 'content/posts/example.json', label: 'Fixture', fields: [], initialValues: values, onSubmit: f.form.onSubmit })
    form.beforeSubmit = async input => { prepareVerifiedSave({ cms: f.cms, form, collection, values: input }); return input }
    form.finalForm.registerField('title', () => {}, { value: true, dirty: true })
    form.finalForm.change('title', 'Persisted native title')
    await form.finalForm.submit()
    expect(form.finalForm.getState().dirty).toBe(false)
    expect(form.finalForm.getState().values.title).toBe('Persisted native title')
    expect(f.counts()).toEqual({ writes: 1, reads: 1 })
  })
  it('preserves later text entered during an actual installed Form Save while acknowledging only the captured snapshot', async () => {
    const Form = await actualInstalledForm(), f = fixture({ mode: 'slow' })
    const form = new Form({ id: 'content/posts/example.json', label: 'Fixture', fields: [], initialValues: values, onSubmit: f.form.onSubmit })
    form.beforeSubmit = async input => { prepareVerifiedSave({ cms: f.cms, form, collection, values: input }); return input }
    form.finalForm.registerField('title', () => {}, { value: true, dirty: true })
    form.finalForm.change('title', 'Captured Save B')
    const saving = form.finalForm.submit()
    await vi.waitFor(() => expect(f.counts().writes).toBe(1), { interval: 1 })
    form.finalForm.change('title', 'Later unsaved text C')
    f.release(); await saving
    expect(form.finalForm.getState().values.title).toBe('Later unsaved text C')
    expect(form.finalForm.getState().dirty).toBe(true)
    expect(f.counts()).toEqual({ writes: 1, reads: 1 })
    const mutation = f.request.mock.calls.find(([query]) => query.includes('mutation'))
    expect(mutation?.[1]?.variables.params?.post.title).toBe('Captured Save B')
  })
})

describe('save wire comparison and sanitized errors', () => {
  it('ignores only undefined object members and property ordering', () => {
    expect(stableSaveJson({ b: false, a: 1, omitted: undefined })).toBe(stableSaveJson({ a: 1, b: false }))
    expect(stableSaveJson({ body: [], group: {}, value: null })).not.toBe(stableSaveJson({}))
    expect(stableSaveJson(['a', 'b'])).not.toBe(stableSaveJson(['b', 'a']))
    expect(stableSaveJson(0)).not.toBe(stableSaveJson('0'))
  })
  it.each([[401, 'AUTHENTICATION'], [403, 'AUTHENTICATION'], [409, 'CONFLICT'], [429, 'RATE_LIMIT'], [500, 'SERVER']])('classifies provider status %s without exposing provider text', (status, code) => {
    const result = classifySaveError(Object.assign(new Error('private credential payload'), { status }), true)
    expect(result.code).toBe(code)
    expect(result.message).not.toContain('private')
    expect(result.message).toMatch(/edits remain/)
  })
})
