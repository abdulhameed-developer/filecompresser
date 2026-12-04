import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { buildASTSchema, parse, validate } from 'graphql'
import { buildSchema as buildTinaSchema } from '@tinacms/graphql'
import { collections } from '../tina/collections.mjs'
import { checkCmsSubmission as runSubmission, cmsSaveCapability, cmsSnapshotQuery } from '../tina/publication-preflight.mjs'
import { editorialPublicationError } from '../tina/editorial-policy.mjs'
import { inspectEditorialGraph } from '../lib/editorial-graph.mjs'
import { parsePublishedPost } from '@/lib/content'

type Schema = { name: string; path: string; ui: { beforeSubmit: (args: Record<string, unknown>) => Promise<Record<string, unknown>> } }
type CmsRecord = { collection: string; path: string; values: { [key: string]: unknown } }
const schemas = collections as unknown as Schema[]
const checkCmsSubmission = (args: { cms?: unknown; form?: unknown; collection: unknown; values: unknown }, options?: { timeoutMs?: number; maxRecords?: number }) => runSubmission({ ...args, cms: args.cms, form: args.form, schemas: collections, validateRecord: editorialPublicationError }, options)
const schema = schemas.find(item => item.name === 'post')!
const initial = schemas.flatMap(item => readdirSync(item.path).filter(name => name.endsWith('.json')).map(name => ({ collection: item.name, path: `${item.path}/${name}`, values: JSON.parse(readFileSync(path.join(item.path, name), 'utf8')) }))) as CmsRecord[]
const values = { published: true, archived: false, title: 'A useful guide', description: 'Check a copy.', date: '2026-09-04', updated: '2026-11-28', readingTime: '4 min', figure: 'pipeline', body: [{ _template: 'p', text: 'Read [privacy](/privacy).' }] }
const form = { path: 'content/posts/new-guide.json', id: 'content/posts/new-post.json', crudType: 'create' }
function environment(records = initial) {
  let selectedBranch = 'content-review'
  const request = vi.fn(async (query: string, _options: { variables: { after: string | null } }) => {
    const name = query.match(/(\w+)Connection\(/)![1]
    return { [`${name}Connection`]: { pageInfo: { hasNextPage: false, endCursor: '' }, edges: records.filter(record => record.collection === name).map(record => ({ node: { _sys: { path: record.path, relativePath: record.path.split('/').at(-1) }, _values: structuredClone(record.values) } })) } }
  })
  const client = { request, isLocalMode: false, getBranch: () => encodeURIComponent(selectedBranch), schema: { getCollections: () => collections } }
  return { cms: { api: { tina: client } }, client, request, setBranch: (branch: string) => { selectedBranch = branch } }
}
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers() })

describe('fresh branch-aware CMS publication preflight', () => {
  it('validates every generated query against a fresh installed Tina schema for all registered collections', async () => {
    // Use the CLI's real builder, without relying on its ignored generated-file cache.
    const { graphQLSchema } = await buildTinaSchema({
      build: { publicFolder: 'public', outputFolder: 'admin' },
      schema: { collections },
    })
    const graphql = buildASTSchema(graphQLSchema)
    expect(schemas).toHaveLength(6)
    for (const item of schemas) expect(validate(graphql, parse(cmsSnapshotQuery(item.name)))).toEqual([])
  })
  it('makes pure validation capability explicit and refuses a broken real CMS API', async () => {
    expect(cmsSaveCapability(undefined)).toEqual({ status: 'PURE_VALIDATION_ONLY_NO_CMS_API', graphChecked: false })
    await expect(checkCmsSubmission({ cms: undefined, form: undefined, collection: schema, values })).resolves.toMatchObject({ graphChecked: false })
    expect(() => cmsSaveCapability({})).toThrow(/unavailable/i)
  })
  it('blocks cloud main before reading or writing but permits an explicit local editor', async () => {
    const env = environment(); env.setBranch('main')
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/live production branch.*content-review/i)
    expect(env.request).not.toHaveBeenCalled()
    env.client.isLocalMode = true; env.setBranch('')
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).resolves.toMatchObject({ status: 'LOCAL_EDITOR_PREFLIGHT', graphChecked: true, assetsChecked: false })
  })
  it('reads all current collections and overlays form.path for a new published self-link', async () => {
    const env = environment()
    const incoming = { ...values, body: [{ _template: 'p', text: 'Read [this guide](/blog/new-guide).' }] }
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values: incoming })).resolves.toMatchObject({ status: 'REVIEW_BRANCH_PREFLIGHT', branch: 'content-review', requests: 6, snapshotRecords: initial.length + 1, graphChecked: true, assetsChecked: false })
    expect(env.request).toHaveBeenCalledTimes(6)
    for (const call of env.request.mock.calls) expect(call[1]).toEqual({ variables: { after: null } })
  })
  it('rejects a duplicate create and malformed filenames without trusting the placeholder form ID', async () => {
    const env = environment()
    await expect(checkCmsSubmission({ cms: env.cms, form: { ...form, path: 'content/posts/how-browser-compression-works.json' }, collection: schema, values })).rejects.toThrow(/already exists/)
    for (const filename of ['', '.hidden', 'Bad_Name', 'nested/guide', 'bad--name']) await expect(checkCmsSubmission({ cms: env.cms, form: { ...form, path: `content/posts/${filename}.json` }, collection: schema, values })).rejects.toThrow(/filename|address|hyphens/)
  })
  it('checks inbound references against the pending archive state', async () => {
    const env = environment(), original = initial.find(record => record.path === 'content/posts/how-browser-compression-works.json')!
    await expect(checkCmsSubmission({ cms: env.cms, form: { path: original.path, id: original.path, crudType: 'update' }, collection: schema, values: { ...original.values, archived: true } })).rejects.toThrow(/content\/.*not an existing published canonical page/)
  })
  it('identifies the exact current unopened link field without including draft contents', async () => {
    const env = environment()
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values: { ...values, body: [{ _template: 'ol', items: ['Private wording [missing](/blog/not-here).'] }] } })).rejects.toThrow(/body\[0\]\.items\[0\]/)
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values: { ...values, body: [{ _template: 'link', text: 'Private wording', href: '/blog/not-here' }] } })).rejects.not.toThrow('Private wording')
  })
  it('preserves unfinished draft destinations without adding them to public routes', async () => {
    const env = environment()
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values: { ...values, published: false, body: [{ _template: 'link', href: '/blog/planned-guide', text: '' }] } })).resolves.toMatchObject({ graphChecked: true })
    const graph = inspectEditorialGraph([{ collection: 'post', path: form.path, values: { ...values, published: false } }])
    expect(graph.canonicalRoutes).not.toContain('/blog/new-guide')
  })
  it('continues real cursor pagination and rejects a repeated cursor', async () => {
    const env = environment(), original = env.request.getMockImplementation()!
    const posts = initial.filter(record => record.collection === 'post')
    const edge = (record: CmsRecord) => ({ node: { _sys: { path: record.path, relativePath: record.path.split('/').at(-1) }, _values: record.values } })
    env.request.mockImplementation(async (query, options) => query.includes('postConnection(')
      ? { postConnection: { pageInfo: { hasNextPage: !options.variables.after, endCursor: 'next-page' }, edges: (options.variables.after ? posts.slice(1) : posts.slice(0, 1)).map(edge) } } : original(query, options))
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).resolves.toMatchObject({ requests: 7, graphChecked: true })
    env.request.mockImplementation(async (query, options) => query.includes('postConnection(')
      ? { postConnection: { pageInfo: { hasNextPage: true, endCursor: 'repeated' }, edges: [edge(options.variables.after ? posts[1] : posts[0])] } } : original(query, options))
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/pagination did not complete/)
  })
  it('rejects partial results, repeated records and record limits', async () => {
    const env = environment()
    env.request.mockResolvedValue({} as never)
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/incomplete collection/)
    const repeated = environment([...initial, initial[0]])
    await expect(checkCmsSubmission({ cms: repeated.cms, form, collection: schema, values })).rejects.toThrow(/repeated record/)
    const limited = environment()
    await expect(checkCmsSubmission({ cms: limited.cms, form, collection: schema, values }, { maxRecords: 1 })).rejects.toThrow(/publication limits/)
  })
  it('refuses a branch switch mid-check and hides raw network/account error contents', async () => {
    const env = environment(), original = env.request.getMockImplementation()!
    env.request.mockImplementation(async (query, options) => { env.setBranch('another-review'); return original(query, options) })
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/branch changed/)
    env.setBranch('content-review')
    env.request.mockRejectedValue(new Error('Private token or draft error'))
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/branch could not be read completely/)
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.not.toThrow('Private token')
  })
  it('bounds a stalled supported API without submitting anything', async () => {
    vi.useFakeTimers()
    const env = environment(); env.request.mockImplementation(() => new Promise(() => {}))
    const assertion = expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values }, { timeoutMs: 10 })).rejects.toThrow(/could not be read completely/)
    await vi.advanceTimersByTimeAsync(11)
    await assertion
    expect(env.request).toHaveBeenCalledTimes(1)
  })
  it('opens the actual current invalid group after a graph rejection, without changing its content', async () => {
    const env = environment(), actions: { value: { fieldName: string } }[] = [], alerts = { warn: vi.fn(), error: vi.fn() }
    const incoming = { ...values, body: [{ _template: 'link', text: 'Read', href: '/missing-guide' }] }
    await expect(schema.ui.beforeSubmit({ cms: { ...env.cms, alerts, dispatch: (action: { value: { fieldName: string } }) => actions.push(action) }, form, values: incoming })).rejects.toThrow(/body\[0\]\.href/)
    expect(alerts.warn).toHaveBeenCalledOnce()
    expect(alerts.error).not.toHaveBeenCalled()
    expect(alerts.warn).toHaveBeenCalledWith(expect.stringMatching(/body\[0\]\.href/), 0)
    expect(actions.at(-1)?.value.fieldName).toBe('body.0')
    expect(incoming.body[0].href).toBe('/missing-guide')
  })
  it.each([
    ['empty title', { title: '' }], ['future date', { updated: '2099-01-01' }],
    ['invalid FAQ-like safe block', { body: [{ _template: 'html', html: '<script>bad</script>' }] }],
  ] as const)('rejects an unopened remote record with %s before an unrelated Save', async (_label, changes) => {
    const records = structuredClone(initial)
    const other = records.find(record => record.path === 'content/posts/honest-file-size-reporting.json')!
    other.values = { ...other.values, ...changes }
    const env = environment(records)
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/honest-file-size-reporting\.json/)
  })
  it('checks unopened FAQ rows and preserves incomplete safe drafts', async () => {
    const records = structuredClone(initial)
    const other = records.find(record => record.path === 'content/tools/png-compressor.json')!
    other.values = { ...other.values, faq: [{ q: 'Where?', a: '' }] }
    const env = environment(records)
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/png-compressor\.json: faq/)
    const alerts = { warn: vi.fn(), error: vi.fn() }
    await expect(schema.ui.beforeSubmit({ cms: { ...env.cms, alerts }, form, values })).rejects.toThrow(/png-compressor\.json: faq/)
    expect(alerts.warn).toHaveBeenCalledWith(expect.stringMatching(/png-compressor\.json: faq/), 0)
    const safe = environment([...initial, { collection: 'post', path: 'content/posts/unfinished.json', values: { published: false, title: 'Unfinished guide', date: '', readingTime: '', figure: '', body: [{ _template: 'p', text: '' }] } }])
    await expect(checkCmsSubmission({ cms: safe.cms, form, collection: schema, values })).resolves.toMatchObject({ graphChecked: true })
    const unsafeDraft = environment([...initial, { collection: 'post', path: 'content/posts/unfinished.json', values: { published: false, title: 'Unfinished guide', body: [{ _template: 'ol', items: ['Read [this](javascript:alert(1))'] }] } }])
    await expect(checkCmsSubmission({ cms: unsafeDraft.cms, form, collection: schema, values })).rejects.toThrow(/unfinished\.json: body/)
  })
  it.each(['content/home/home.json', 'content/tools/png-compressor.json'])('rejects a missing mandatory record even when pagination claims completion: %s', async missing => {
    const env = environment(initial.filter(record => record.path !== missing))
    await expect(checkCmsSubmission({ cms: env.cms, form, collection: schema, values })).rejects.toThrow(/required content record is missing/)
  })
  it('rejects duplicate/missing collection definitions and record-path correspondence errors', async () => {
    const duplicate = environment()
    duplicate.client.schema.getCollections = () => [collections[0], ...collections]
    await expect(checkCmsSubmission({ cms: duplicate.cms, form, collection: schema, values })).rejects.toThrow(/collection definitions/)
    duplicate.client.schema.getCollections = () => collections.slice(1)
    await expect(checkCmsSubmission({ cms: duplicate.cms, form, collection: schema, values })).rejects.toThrow(/schema is incomplete/)
    const malformed = environment(), original = malformed.request.getMockImplementation()!
    malformed.request.mockImplementation(async (query, options) => {
      const result = await original(query, options)
      const connection = Object.values(result)[0]
      if (connection.edges.length) connection.edges[0].node._sys.relativePath = 'wrong.json'
      return result
    })
    await expect(checkCmsSubmission({ cms: malformed.cms, form, collection: schema, values })).rejects.toThrow(/invalid or repeated record/)
  })
  it('overlays a repaired current record before validating the old remote value', async () => {
    const records = structuredClone(initial)
    const original = records.find(record => record.path === 'content/posts/how-browser-compression-works.json')!
    const valid = structuredClone(original.values); original.values.title = ''
    const env = environment(records)
    await expect(checkCmsSubmission({ cms: env.cms, form: { path: original.path, id: original.path, crudType: 'update' }, collection: schema, values: valid })).resolves.toMatchObject({ graphChecked: true })
  })
  it('keeps same-project CDN normalization in the real combined beforeSubmit hook', async () => {
    vi.stubEnv('NEXT_PUBLIC_TINA_CLIENT_ID', 'test-project')
    const env = environment()
    const result = await schema.ui.beforeSubmit({ cms: env.cms, form, values: { ...values, featuredImage: { src: 'https://assets.tina.io/test-project/pipeline.webp', alt: 'A diagram.' } } })
    expect(result.featuredImage).toEqual({ src: '/uploads/pipeline.webp', alt: 'A diagram.' })
    expect(parsePublishedPost(result, 'new-guide')!.featuredImage!.src).toBe('/uploads/pipeline.webp')
  })
  it('keeps one persistent preflight warning per Form and dismisses it only after correction succeeds', async () => {
    const env = environment(), dismissals: Array<ReturnType<typeof vi.fn>> = []
    const warn = vi.fn((_message: string, _timeout?: number) => { const dismiss = vi.fn(); dismissals.push(dismiss); return dismiss })
    const cms = { ...env.cms, alerts: { warn } }, invalid = { ...values, title: '' }
    await expect(schema.ui.beforeSubmit({ cms, form, values: invalid })).rejects.toThrow(/title/)
    expect(warn.mock.calls[0][1]).toBe(0)
    await expect(schema.ui.beforeSubmit({ cms, form, values: invalid })).rejects.toThrow(/title/)
    expect(dismissals[0]).toHaveBeenCalledOnce()
    expect(dismissals[1]).not.toHaveBeenCalled()
    await schema.ui.beforeSubmit({ cms, form, values })
    expect(dismissals[1]).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
