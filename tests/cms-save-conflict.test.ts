import { describe, expect, it, vi, afterEach } from 'vitest'
import { TinaSchema, addNamespaceToSchema } from '@tinacms/schema-tools'
import { assertCmsRecordCurrent, checkCmsSubmission } from '../tina/publication-preflight.mjs'
import { prepareVerifiedSave, confirmPendingSave, getSaveStatus } from '../tina/save-lifecycle.mjs'

const collection = { name: 'post', path: 'content/posts', format: 'json', fields: [{ name: 'title', type: 'string' }, { name: 'description', type: 'string' }, { name: 'date', type: 'datetime' }, { name: 'published', type: 'boolean' }, { name: 'seo', type: 'object', fields: [{ name: 'title', type: 'string' }] }, { name: 'featuredImage', type: 'object', fields: [{ name: 'src', type: 'image' }, { name: 'alt', type: 'string' }] }] }
const schema = new TinaSchema(addNamespaceToSchema({ collections: [collection] }) as ConstructorParameters<typeof TinaSchema>[0])
const original = { title: 'Existing title', description: 'Original introduction', date: '2026-12-03T00:00:00.000Z', published: false, seo: { title: 'Original SEO title' }, featuredImage: { src: '/uploads/owned.png', alt: 'Exact alt' } }
type Values = typeof original
const client = { isLocalMode: false, schema }
const baselineForm = (initialValues: Values = original) => ({ crudType: 'update', finalForm: { getState: () => ({ initialValues }) } })
afterEach(() => vi.unstubAllEnvs())

describe('exact optimistic stale-record protection', () => {
  it('rejects a changed remote introduction when a stale editor only changes SEO, preserving all three snapshots', () => {
    const remote = { ...original, description: 'New introduction saved by editor B' }, local = { ...original, seo: { title: 'SEO edit entered by editor A' } }
    const copies = JSON.stringify({ original, remote, local })
    expect(() => assertCmsRecordCurrent({ client, form: baselineForm(), collection, remote, values: local })).toThrow(/newer saved content is preserved/)
    expect(JSON.stringify({ original, remote, local })).toBe(copies)
  })
  it('accepts unchanged records through the actual installed schema transformation', () => {
    expect(assertCmsRecordCurrent({ client, form: baselineForm(), collection, remote: structuredClone(original), values: { ...original, seo: { title: 'Local SEO edit' } } })).toEqual({ status: 'CURRENT' })
  })
  it('canonicalizes only the configured project CDN projection when comparing initial and remote images', () => {
    vi.stubEnv('NEXT_PUBLIC_TINA_CLIENT_ID', 'owned-project')
    const projected = { ...original, featuredImage: { ...original.featuredImage, src: 'https://assets.tina.io/owned-project/__staging/content-review/__file/owned.png' } }
    expect(assertCmsRecordCurrent({ client, form: baselineForm(projected), collection, remote: original, values: original })).toEqual({ status: 'CURRENT' })
  })
  it('rejects changed dates and changed image alt text rather than ignoring unedited field differences', () => {
    for (const remote of [{ ...original, date: '2026-12-02T00:00:00.000Z' }, { ...original, featuredImage: { ...original.featuredImage, alt: 'Saved new alt' } }]) expect(() => assertCmsRecordCurrent({ client, form: baselineForm(), collection, remote, values: original })).toThrow(/Another edit/)
  })
  it('fails closed when the original record was deleted or the runtime baseline cannot be verified', () => {
    expect(() => assertCmsRecordCurrent({ client, form: baselineForm(), collection, remote: undefined, values: original })).toThrow(/removed or moved/)
    expect(() => assertCmsRecordCurrent({ client, form: { finalForm: { getState: () => ({}) } }, collection, remote: original, values: original })).toThrow(/cannot verify/)
  })
  it('keeps creation, explicit local editing and source-only validation distinct', () => {
    expect(assertCmsRecordCurrent({ client, form: { ...baselineForm(), crudType: 'create' }, collection, remote: undefined, values: original }).status).toBe('NOT_AN_EXISTING_CLOUD_RECORD')
    expect(assertCmsRecordCurrent({ client: { ...client, isLocalMode: true }, form: baselineForm(), collection, remote: undefined, values: original }).status).toBe('NOT_AN_EXISTING_CLOUD_RECORD')
    expect(assertCmsRecordCurrent({ client, form: {}, collection, remote: original, values: original }).status).toBe('VALIDATION_ONLY_NO_RUNTIME_FORM')
  })
})

type NativeForm = {
  path: string; crudType: string
  onSubmit: (input: Values) => Promise<void>
  beforeSubmit?: (input: Values) => Promise<Values>
  finalForm: { registerField: (name: string, subscriber: () => void, subscription: object) => () => void; change: (name: string, value: unknown) => void; submit: () => Promise<unknown>; getState: () => { values: Values; initialValues: Values; dirty: boolean; submitError?: unknown } }
}
let nativeConstructor: Promise<new (options: object) => NativeForm> | undefined
function installedForm() {
  nativeConstructor ||= (async () => {
    const { createRequire } = await import('node:module'), { readFile } = await import('node:fs/promises'), { runInThisContext } = await import('node:vm')
    const { transpileModule, ModuleKind, ScriptTarget } = await import('typescript')
    const entry = createRequire(import.meta.url).resolve('tinacms'), require = createRequire(entry)
    const { outputText } = transpileModule(await readFile(entry, 'utf8'), { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022, esModuleInterop: true } })
    const vendor = { exports: {} as Record<string, unknown> }
    runInThisContext(`(function(require,module,exports){${outputText}\n})`)(require, vendor, vendor.exports)
    return vendor.exports.Form as new (options: object) => NativeForm
  })()
  return nativeConstructor
}

async function nativeFixture({ stale = false, uncertain = false } = {}) {
  const Form = await installedForm()
  let remote = { ...structuredClone(original), ...(stale ? { description: 'Fresh introduction from editor B' } : {}) }, writes = 0
  const request = vi.fn(async (query: string, options?: { variables: { collection?: string; relativePath?: string; params?: { post: Values } } }) => {
    if (query.includes('mutation')) { writes++; remote = structuredClone(options!.variables.params!.post); if (uncertain) throw new Error('Controlled unknown response after storage'); return { updateDocument: { __typename: 'Post' } } }
    if (query.includes('EditorialSnapshot')) return { postConnection: { pageInfo: { hasNextPage: false, endCursor: '' }, edges: [{ node: { _sys: { path: 'content/posts/example.json', relativePath: 'example.json' }, _values: structuredClone(remote) } }] } }
    return { document: { _values: structuredClone(remote), _sys: { path: 'content/posts/example.json', relativePath: 'example.json' } } }
  })
  const cloud = { ...client, request, getBranch: () => 'content-review' }, cms = { api: { tina: cloud }, alerts: { warn: vi.fn(() => () => {}), success: vi.fn(() => () => {}), error: vi.fn(() => () => {}) } }
  const form = new Form({ id: 'content/posts/example.json', label: 'Fixture', fields: [], initialValues: structuredClone(original), onSubmit: async (input: Values) => { await cloud.request('mutation Save { updateDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'example.json', params: schema.transformPayload('post', input) as { post: Values } } }) } })
  form.finalForm.registerField('seo.title', () => {}, { value: true, dirty: true })
  form.beforeSubmit = async input => {
    await checkCmsSubmission({ cms, form, collection, values: input, schemas: [collection], validateRecord: () => undefined })
    prepareVerifiedSave({ cms, form, collection, values: input, originalValues: input })
    return input
  }
  return { cms, form, request, remote: () => remote, writes: () => writes, changeRemote: (next: Values) => { remote = next } }
}

describe('actual installed Form and fresh complete preflight', () => {
  it('blocks a stale two-editor Save before mutation and preserves newer remote fields and entered local SEO', async () => {
    const f = await nativeFixture({ stale: true })
    f.form.finalForm.change('seo.title', 'Editor A local SEO')
    await f.form.finalForm.submit()
    expect(f.writes()).toBe(0)
    expect(f.remote().description).toBe('Fresh introduction from editor B')
    expect(f.form.finalForm.getState().values.seo.title).toBe('Editor A local SEO')
    expect(f.form.finalForm.getState().dirty).toBe(true)
    expect(f.form.finalForm.getState().submitError).toMatchObject({ code: 'CONFLICT' })
    expect(f.request).toHaveBeenCalledOnce()
  }, 30000)
  it('permits explicit confirmed same-Save recovery only as the existing no-mutation replay', async () => {
    const f = await nativeFixture({ uncertain: true })
    f.form.finalForm.change('seo.title', 'Captured uncertain SEO')
    await f.form.finalForm.submit()
    expect(f.writes()).toBe(1)
    expect(f.form.finalForm.getState().dirty).toBe(true)
    await confirmPendingSave({ cms: f.cms, form: f.form })
    await f.form.finalForm.submit()
    expect(f.writes()).toBe(1)
    expect(f.form.finalForm.getState().dirty).toBe(false)
    expect(getSaveStatus(f.form).pending).toBe(false)
  })
  it('rejects a further remote change even after an older uncertain Save was explicitly confirmed', async () => {
    const f = await nativeFixture({ uncertain: true })
    f.form.finalForm.change('seo.title', 'Captured uncertain SEO')
    await f.form.finalForm.submit(); await confirmPendingSave({ cms: f.cms, form: f.form })
    f.changeRemote({ ...f.remote(), description: 'Another later editor change' })
    await f.form.finalForm.submit()
    expect(f.writes()).toBe(1)
    expect(f.remote().description).toBe('Another later editor change')
    expect(f.form.finalForm.getState().dirty).toBe(true)
    expect(f.form.finalForm.getState().submitError).toMatchObject({ code: 'CONFLICT' })
  })
  it('cannot clear a confirmed uncertain CREATE under a newly entered filename that schema payload transformation omits', async () => {
    let writes = 0
    const cloud = { ...client, getBranch: () => 'content-review', request: vi.fn(async (query: string, _options?: object) => {
      if (query.includes('mutation')) { writes++; throw new Error('Controlled unknown response after original filename was stored') }
      return { document: { _values: structuredClone(original), _sys: { path: 'content/posts/original-owned.json', relativePath: 'original-owned.json' } } }
    }) }
    const cms = { api: { tina: cloud }, alerts: { warn: vi.fn(() => () => {}), success: vi.fn(() => () => {}), error: vi.fn(() => () => {}) } }
    const first = { ...original, filename: 'original-owned' }
    const form = { path: 'content/posts/original-owned.json', crudType: 'create', onSubmit: async (input: object) => { await cloud.request('mutation Save { createDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'original-owned.json', params: schema.transformPayload('post', input) } }) } }
    prepareVerifiedSave({ cms, form, collection, values: first })
    await expect(form.onSubmit(first)).rejects.toMatchObject({ code: 'SAVE_UNCERTAIN' })
    await confirmPendingSave({ cms, form })
    const changed = { ...first, filename: 'new-owned' }
    expect(schema.transformPayload('post', changed)).toEqual(schema.transformPayload('post', first))
    form.path = 'content/posts/new-owned.json'
    prepareVerifiedSave({ cms, form, collection, values: changed })
    await expect(form.onSubmit(changed)).rejects.toMatchObject({ code: 'SAVE_IDENTITY' })
    expect(writes).toBe(1)
    expect(form.path).toBe('content/posts/new-owned.json')
    expect(changed.filename).toBe('new-owned')
    expect(getSaveStatus(form).pending).toBe(true)
  })
  it('guides a confirmed uncertain CREATE to its existing record and blocks a duplicate through fresh native preflight', async () => {
    const Form = await installedForm()
    let remote: Values | undefined, writes = 0
    const cloud = { ...client, getBranch: () => 'content-review', request: vi.fn(async (query: string, options?: { variables: { collection?: string; relativePath?: string; params?: { post: Values } } }) => {
      if (query.includes('mutation')) { remote = structuredClone(options!.variables.params!.post); writes++; throw new Error('Controlled unknown create result') }
      const node = { _values: remote, _sys: { path: 'content/posts/example.json', relativePath: 'example.json' } }
      if (query.includes('EditorialSnapshot')) return { postConnection: { pageInfo: { hasNextPage: false, endCursor: '' }, edges: remote ? [{ node }] : [] } }
      return { document: node }
    }) }
    const cms = { api: { tina: cloud }, alerts: { warn: vi.fn((_message: unknown) => () => {}), success: vi.fn((_message: unknown) => () => {}), error: vi.fn((_message: unknown) => () => {}) } }
    const form = new Form({ id: 'content/posts/example.json', crudType: 'create', label: 'Fixture', fields: [], initialValues: original, onSubmit: async (input: Values) => { await cloud.request('mutation Create { createDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'example.json', params: schema.transformPayload('post', input) as { post: Values } } }) } })
    form.finalForm.registerField('seo.title', () => {}, { value: true, dirty: true })
    form.beforeSubmit = async input => { await checkCmsSubmission({ cms, form, collection, values: input, schemas: [collection], validateRecord: () => undefined }); prepareVerifiedSave({ cms, form, collection, values: input, originalValues: input }); return input }
    form.finalForm.change('seo.title', 'New created SEO')
    await form.finalForm.submit()
    expect(writes).toBe(1)
    await confirmPendingSave({ cms, form })
    expect(cms.alerts.success.mock.calls.at(-1)?.[0]).toMatch(/Open the saved record.*do not create it again/)
    await form.finalForm.submit()
    expect(writes).toBe(1)
    expect(form.finalForm.getState().dirty).toBe(true)
    expect(String((form.finalForm.getState().submitError as Error).message)).toMatch(/open the existing record.*do not submit another Create/)
  })
})
