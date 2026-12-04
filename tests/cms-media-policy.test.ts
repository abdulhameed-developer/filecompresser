import { File } from 'node:buffer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { editorialMediaManager, editorialMediaMessage } from '../tina/media-policy.mjs'
import { MAX_EDITORIAL_IMAGE_BYTES } from '../lib/editorial-upload.mjs'
import { sanitizeFilename, MediaManager, EventBus, TinaMediaStore } from 'tinacms'
import { installAuthoringSession, editorMediaPending } from '../tina/authoring-session.mjs'
import { cmsSaveCapability } from '../tina/publication-preflight.mjs'

// Exercise the actual installed public filename sanitizer. Module-only
// compilation handles the existing Node/color-string interop limitation.
vi.mock('tinacms', async () => {
  const { createRequire } = await import('node:module')
  const { readFile } = await import('node:fs/promises')
  const { runInThisContext } = await import('node:vm')
  const { transpileModule, ModuleKind, ScriptTarget } = await import('typescript')
  const entry = createRequire(import.meta.url).resolve('tinacms'), require = createRequire(entry)
  const { outputText } = transpileModule(await readFile(entry, 'utf8'), { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022, esModuleInterop: true } })
  const vendorModule = { exports: {} }
  runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(require, vendorModule, vendorModule.exports)
  return vendorModule.exports
})

const png = () => { const bytes = new Uint8Array(32); bytes.set([137, 80, 78, 71, 13, 10, 26, 10]); bytes.set([73, 72, 68, 82], 12); return bytes }
const image = () => new File([png()], 'proof.png', { type: 'image/png' })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
type Upload = { directory: string; file: File }
function fixture(local = false) {
  let branch = 'content-review'
  class Store {
    files: { type: string; filename: string; src: string; directory: string }[] = []
    maxSize = 100 * 1024 * 1024
    accept = 'image/*'
    searchable = true
    extensionFilterable = true
    nativeBranch = () => branch
    persist = vi.fn(async (files: Upload[]) => {
      const uploaded = files.map(({ file, directory }) => ({ type: 'file', filename: sanitizeFilename(file.name), src: `/uploads/${[...directory.split('/').filter(Boolean), sanitizeFilename(file.name)].map(encodeURIComponent).join('/')}`, directory, branch: this.nativeBranch() }))
      this.files.push(...uploaded)
      return uploaded
    })
    delete = vi.fn(async (_value: object) => this.nativeBranch())
    rename = vi.fn(async (_from: string, _to: string) => this.nativeBranch())
    list = vi.fn(async (_options?: object) => ({ items: this.files, nextOffset: 0 as string | number, branch: this.nativeBranch(), receiver: this }))
    parse(value: { src: string }) { return value.src }
  }
  class Manager {
    events: string[] = []
    constructor(public store: Store) {}
    get maxSize() { return this.store.maxSize }
    get accept() { return this.store.accept }
    async persist(files: Upload[]) {
      this.events.push('media:upload:start')
      try { const result = await this.store.persist(files); this.events.push('media:upload:success'); return result }
      catch (error) { this.events.push('media:upload:failure'); throw error }
    }
    delete(value: object) { return this.store.delete(value) }
    rename(from: string, to: string) { return this.store.rename(from, to) }
    list() { return this.store.list() }
  }
  const raw = new Store(), manager = new Manager(raw)
  const schemas = [{ name: 'post', path: 'content/posts', fields: [{ name: 'cover', type: 'image' }, { name: 'body', type: 'object', list: true, templates: [{ name: 'image', fields: [{ name: 'src', type: 'image' }] }] }] }]
  const request = vi.fn(async (_query?: string, _options?: object) => ({ postConnection: { edges: [] as { node: { _sys: { path: string }; _values: object } }[], pageInfo: { hasNextPage: false, endCursor: null as string | null } } }))
  const client = { isLocalMode: local, getBranch: () => encodeURIComponent(branch), request, schema: { getCollections: () => schemas } }
  const forms = vi.fn(() => [] as { id: string; finalForm: { getState: () => { values: object } } }[])
  const state = { forms: [] as { tinaForm: { id: string; finalForm: { getState: () => { values: object } } } }[] }
  const cms = { api: { tina: client }, media: manager, forms: { all: forms }, state }
  cms.media = editorialMediaManager(cms)
  return { cms, raw, manager, Store, Manager, request, forms, state, setBranch: (value: string) => { branch = value } }
}

describe('shared public media policy for every native upload route', () => {
  it('keeps stable manager/store/method identities and native class receiver semantics', async () => {
    const { cms, raw, manager, Manager, setBranch } = fixture()
    expect(cms.media).toBeInstanceOf(Manager)
    expect(editorialMediaManager(cms)).toBe(cms.media)
    expect(cms.media.store).toBe(cms.media.store)
    expect(cms.media.store.list).toBe(cms.media.store.list)
    expect(cms.media.persist).toBe(cms.media.persist)
    expect(await cms.media.list()).toMatchObject({ receiver: raw, branch: 'content-review' })
    expect(cms.media.store.parse({ src: '/uploads/ok.png' })).toBe('/uploads/ok.png')
    setBranch('content-review-new')
    expect(await cms.media.list()).toMatchObject({ branch: 'content-review-new' })
    expect(manager.store).toBe(cms.media.store)
  })
  it('preserves native store replacement during render and guards its direct API too', async () => {
    const { cms, raw, Store } = fixture()
    const previous = cms.media.store, replacement = new Store()
    cms.media.store = replacement
    expect(cms.media.store).not.toBe(previous)
    expect(cms.media.store).toBe(cms.media.store)
    expect(cms.media.store.maxSize).toBe(MAX_EDITORIAL_IMAGE_BYTES)
    await cms.media.store.persist([{ directory: 'review', file: image() }])
    expect(replacement.persist).toHaveBeenCalledOnce()
    expect(raw.persist).not.toHaveBeenCalled()
    cms.media.store = previous
    expect(cms.media.store).toBe(previous)
  })
  it('uses the same 10 MiB limit in the global manager and direct store', () => {
    const { cms } = fixture()
    expect(cms.media.maxSize).toBe(MAX_EDITORIAL_IMAGE_BYTES)
    expect(cms.media.store.maxSize).toBe(MAX_EDITORIAL_IMAGE_BYTES)
  })
  it('preserves native failure events so the global library shows validation feedback', async () => {
    const { cms, manager, raw } = fixture()
    await expect(cms.media.persist([{ directory: '', file: new File(['bad'], 'bad.png', { type: 'image/png' }) }])).rejects.toThrow(/expected raster/)
    expect(manager.events).toEqual(['media:upload:start', 'media:upload:failure'])
    expect(raw.persist).not.toHaveBeenCalled()
  })
  it.each(['manager', 'store'] as const)('validates the complete %s upload batch before any persistence', async route => {
    const { cms, raw } = fixture(), target = route === 'manager' ? cms.media : cms.media.store
    await expect(target.persist([{ directory: '', file: image() }, { directory: '', file: new File(['<script>bad</script>'], 'renamed.png', { type: 'image/png' }) }])).rejects.toThrow(/expected raster/)
    expect(raw.persist).not.toHaveBeenCalled()
    await expect(target.persist([{ directory: 'review', file: image() }])).resolves.toMatchObject([{ src: '/uploads/review/proof.png', directory: 'review', branch: 'content-review' }])
    expect(raw.persist).toHaveBeenCalledOnce()
  })
  it('blocks actual oversize files and forbidden formats through the global path', async () => {
    const { cms, raw } = fixture()
    await expect(cms.media.persist([{ directory: '', file: new File([new Uint8Array(MAX_EDITORIAL_IMAGE_BYTES + 1)], 'large.png', { type: 'image/png' }) }])).rejects.toThrow(/10 MiB/)
    await expect(cms.media.store.persist([{ directory: '', file: new File(['<svg></svg>'], 'drawing.svg', { type: 'image/svg+xml' }) }])).rejects.toThrow(/SVG/)
    expect(raw.persist).not.toHaveBeenCalled()
  })
  it.each(['manager', 'store'] as const)('blocks nonlocal main writes through %s while reads remain usable', async route => {
    const { cms, raw, setBranch } = fixture(); setBranch('main')
    const target = route === 'manager' ? cms.media : cms.media.store
    await expect(target.persist([{ directory: '', file: image() }])).rejects.toThrow(/live production branch/)
    await expect(target.delete({})).rejects.toThrow(/live production branch/)
    await expect(target.rename('old.png', 'new.png')).rejects.toThrow(/live production branch/)
    expect(raw.persist).not.toHaveBeenCalled(); expect(raw.delete).not.toHaveBeenCalled(); expect(raw.rename).not.toHaveBeenCalled()
    await expect(cms.media.list()).resolves.toMatchObject({ branch: 'main' })
    setBranch('content-review')
    await expect(target.delete({ directory: '', filename: 'unused.png' })).resolves.toBe('content-review')
    await expect(target.rename('old.png', 'new.png')).resolves.toBe('content-review')
  })
  it('checks the branch again after asynchronous image validation', async () => {
    const { cms, raw, setBranch } = fixture(), file = image()
    const slice = file.slice.bind(file)
    vi.spyOn(file, 'slice').mockImplementation((...args) => { setBranch('main'); return slice(...args) })
    await expect(cms.media.persist([{ directory: '', file }])).rejects.toThrow(/live production branch|branch changed/)
    expect(raw.persist).not.toHaveBeenCalled()
  })
  it('permits the installed LocalClient empty branch without claiming a hosted security boundary', async () => {
    const { cms, setBranch } = fixture(true); setBranch('')
    await expect(cms.media.persist([{ directory: '', file: image() }])).resolves.toMatchObject([{ src: '/uploads/proof.png' }])
  })
  it('does not advertise an unsupported optional rename API', () => {
    const { cms } = fixture()
    Object.defineProperty(cms.media.store, 'rename', { value: undefined })
    expect(cms.media.store.rename).toBeUndefined()
  })

  it('rejects collisions after the actual installed filename sanitizer, without overwriting any file', async () => {
    const { cms, raw } = fixture()
    raw.files.push({ type: 'file', filename: 'white-space.png', directory: '', src: '/uploads/white-space.png' })
    await expect(cms.media.persist([{ directory: '', file: new File([png()], 'white space.png', { type: 'image/png' }) }])).rejects.toThrow(/already uses that filename/)
    expect(raw.persist).not.toHaveBeenCalled()
    await expect(cms.media.persist([{ directory: '', file: image() }, { directory: '', file: image() }])).rejects.toThrow(/same stored filename/)
    expect(raw.persist).not.toHaveBeenCalled()
  })

  it('allows a new filename containing spaces through Tina normalization and returns its actual canonical entry', async () => {
    const { cms, raw } = fixture()
    await expect(cms.media.persist([{ directory: 'new images', file: new File([png()], 'hello world.png', { type: 'image/png' }) }])).resolves.toMatchObject([{ src: '/uploads/new%20images/hello-world.png', filename: 'hello-world.png' }])
    expect(raw.persist).toHaveBeenCalledOnce()
  })

  it('supports the installed Media Manager root directory argument', async () => {
    const { cms, raw } = fixture()
    await expect(cms.media.persist([{ directory: '/', file: image() }])).resolves.toMatchObject([{ src: '/uploads/proof.png', directory: '/' }])
    expect(raw.persist).toHaveBeenCalledOnce()
    expect(raw.list).toHaveBeenCalledWith(expect.objectContaining({ directory: '', thumbnailSizes: [] }))
  })

  it.each(['../outside', 'folder//empty', 'folder?query', 'folder\\other', '.private'])('rejects unsafe upload folder %s before any write', async directory => {
    const { cms, raw } = fixture()
    await expect(cms.media.persist([{ directory, file: image() }])).rejects.toThrow(/folder/)
    expect(raw.persist).not.toHaveBeenCalled()
  })

  it.each([true, false])('protects saved image references even when published is %s', async published => {
    const { cms, raw, request } = fixture()
    request.mockResolvedValue({ postConnection: { edges: [{ node: { _sys: { path: 'content/posts/guide.json' }, _values: { published, cover: '/uploads/proof.png' } } }], pageInfo: { hasNextPage: false, endCursor: null } } })
    await expect(cms.media.delete({ directory: '', filename: 'proof.png' })).rejects.toThrow(/still used in content\/posts\/guide.json.cover/)
    await expect(cms.media.rename('proof.png', 'renamed.png')).rejects.toThrow(/still used/)
    expect(raw.delete).not.toHaveBeenCalled(); expect(raw.rename).not.toHaveBeenCalled()
  })

  it('protects nested unopened image fields and links in published text', async () => {
    const { cms, raw, request } = fixture()
    for (const body of [[{ _template: 'image', src: '/uploads/proof.png' }], [{ _template: 'p', text: 'Download [the diagram](/uploads/proof.png).' }]]) {
      request.mockResolvedValue({ postConnection: { edges: [{ node: { _sys: { path: 'content/posts/guide.json' }, _values: { published: true, body } } }], pageInfo: { hasNextPage: false, endCursor: null } } })
      await expect(cms.media.delete({ directory: '', filename: 'proof.png' })).rejects.toThrow(/still used|still linked/)
    }
    expect(raw.delete).not.toHaveBeenCalled()
  })

  it('protects an image newly selected in an unsaved form', async () => {
    const { cms, raw, forms } = fixture()
    forms.mockReturnValue([{ id: 'content/posts/unsaved.json', finalForm: { getState: () => ({ values: { cover: '/uploads/proof.png' } }) } }])
    await expect(cms.media.delete({ directory: '', filename: 'proof.png' })).rejects.toThrow(/the open form/)
    expect(raw.delete).not.toHaveBeenCalled()
  })

  it.each([{ published: false }, { published: true, archived: true }])('protects links in drafts and archived saved records: %j', async flags => {
    const { cms, raw, request } = fixture()
    const values = { ...flags, body: [{ _template: 'p', text: 'Keep [this image](/uploads/proof.png?download=1#full).' }] }
    request.mockResolvedValue({ postConnection: { edges: [{ node: { _sys: { path: 'content/posts/draft.json' }, _values: values } }], pageInfo: { hasNextPage: false, endCursor: null } } })
    await expect(cms.media.delete({ directory: '', filename: 'proof.png' })).rejects.toThrow(/still linked/)
    expect(values).toEqual({ ...flags, body: [{ _template: 'p', text: 'Keep [this image](/uploads/proof.png?download=1#full).' }] })
    expect(raw.delete).not.toHaveBeenCalled()
  })

  it.each([{ cover: '/uploads/proof.png' }, { published: false, body: [{ _template: 'link', href: 'https://filecompresser.com/uploads/proof.png?download=1' }] }])('protects actual native Admin forms registered in cms.state, including unsaved links', async values => {
    const { cms, raw, state, forms } = fixture()
    expect(forms()).toEqual([])
    state.forms.push({ tinaForm: { id: 'content/posts/unsaved.json', finalForm: { getState: () => ({ values }) } } })
    await expect(cms.media.delete({ directory: '', filename: 'proof.png' })).rejects.toThrow(/the open form/)
    expect(raw.delete).not.toHaveBeenCalled()
  })

  it('fails closed on incomplete saved reference data and retains safe provider feedback', async () => {
    const { cms, raw, request } = fixture()
    request.mockResolvedValueOnce({ postConnection: { edges: [], pageInfo: { hasNextPage: true, endCursor: null } } })
    await expect(cms.media.delete({ directory: '', filename: 'unused.png' })).rejects.toThrow(/did not finish loading/)
    expect(raw.delete).not.toHaveBeenCalled()
    raw.list.mockRejectedValueOnce(Object.assign(new Error('private signed URL or token'), { status: 401 }))
    await expect(cms.media.persist([{ directory: '', file: image() }])).rejects.toThrow(/session or permission has expired/)
    expect(raw.persist).not.toHaveBeenCalled()
  })

  it('recovers a successful upload omitted from the native first-page result without writing again', async () => {
    const { cms, raw } = fixture()
    let saved = false
    raw.persist.mockImplementationOnce(async () => { saved = true; return [] })
    raw.list.mockImplementation(async options => ({ items: (options as { offset?: string })?.offset ? saved ? [{ type: 'file', filename: 'proof.png', directory: '', src: '/uploads/proof.png' }] : [] : Array.from({ length: 100 }, (_, i) => ({ type: 'file', filename: `old-${i}.png`, directory: '', src: `/uploads/old-${i}.png` })), nextOffset: (options as { offset?: string })?.offset ? 0 : 'second-page', branch: 'content-review', receiver: raw }))
    await expect(cms.media.persist([{ directory: '', file: image() }])).resolves.toMatchObject([{ filename: 'proof.png', src: '/uploads/proof.png' }])
    expect(raw.persist).toHaveBeenCalledOnce()
    expect(raw.list).toHaveBeenCalledTimes(4)
  })

  it('does not report success for an unauthenticated/unknown empty upload result', async () => {
    const { cms, raw } = fixture()
    raw.persist.mockResolvedValueOnce([])
    await expect(cms.media.persist([{ directory: '', file: image() }])).rejects.toThrow(/could not be confirmed/)
    expect(raw.persist).toHaveBeenCalledOnce()
  })

  it('rechecks branch identity after an upload rather than applying an old-branch result', async () => {
    const { cms, raw, setBranch } = fixture()
    raw.persist.mockImplementationOnce(async () => { setBranch('main'); return [] })
    await expect(cms.media.persist([{ directory: '', file: image() }])).rejects.toThrow(/branch.*after the image operation/i)
    expect(raw.persist).toHaveBeenCalledOnce()
  })

  it('permits only one in-flight write even before the first async check completes', async () => {
    const { cms, raw } = fixture()
    const first = cms.media.persist([{ directory: '', file: image() }])
    await expect(cms.media.persist([{ directory: '', file: image() }])).rejects.toThrow(/already running/)
    await first
    expect(raw.persist).toHaveBeenCalledOnce()
  })

  it('allows the native MediaManager start/store/success lifecycle while blocking content Save during upload', async () => {
    const { cms, raw } = fixture()
    const events = new EventBus(), flags = new Map<string, boolean>()
    const native = new MediaManager(raw as unknown as ConstructorParameters<typeof MediaManager>[0], events)
    const nativeCms = { ...cms, media: native, events, screens: { find: () => undefined }, flags: { get: (name: string) => flags.get(name), set: (name: string, value: boolean) => flags.set(name, value) } }
    nativeCms.media = editorialMediaManager(nativeCms)
    installAuthoringSession(nativeCms)
    let finish!: () => void
    raw.persist.mockImplementationOnce(async () => {
      await new Promise<void>(resolve => { finish = resolve })
      return [{ type: 'file', filename: 'proof.png', directory: '/', src: '/uploads/proof.png', branch: 'content-review' }]
    })
    // Node's fixture File is runtime-compatible with this browser-only API;
    // its type lacks the unused DOM webkitRelativePath property.
    const file = image() as unknown as Parameters<MediaManager['persist']>[0][number]['file']
    const uploading = nativeCms.media.persist([{ directory: '/', file }])
    expect(editorMediaPending(nativeCms)).toBe(true)
    expect(() => cmsSaveCapability(nativeCms)).toThrow(/image upload is still running/)
    await vi.waitFor(() => expect(raw.persist).toHaveBeenCalledOnce())
    finish()
    await expect(uploading).resolves.toMatchObject([{ src: '/uploads/proof.png' }])
    expect(editorMediaPending(nativeCms)).toBe(false)
    expect(cmsSaveCapability(nativeCms).branch).toBe('content-review')
  })

  it('bounds a hung actual installed TinaMediaStore PUT and reports uncertainty without retry or stale selection', async () => {
    vi.useFakeTimers()
    const { cms } = fixture(), events = new EventBus(), flags = new Map<string, boolean>()
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const provider = { isAuthenticated: vi.fn(async () => true), fetchWithToken: vi.fn(async (input: string) => {
      if (input.includes('/list/')) return new Response(JSON.stringify({ files: [], directories: [], cursor: null }))
      if (input.includes('/upload_url/')) return new Response(JSON.stringify({ signedUrl: 'https://upload.invalid/owned-fixture', requestId: 'owned-request' }))
      throw new Error('Unexpected mocked media route')
    }) }
    Object.assign(cms.api.tina, { clientId: 'owned-project', branch: 'content-review', contentApiUrl: 'https://content.tinajs.io/v1/content/owned-project/github/content-review', contentApiBase: 'https://content.tinajs.io', assetsApiUrl: 'https://assets.tinajs.io', identityApiUrl: 'https://identity.tinajs.io', usingProtectedBranch: () => false, authProvider: provider })
    const store = new TinaMediaStore(cms as unknown as ConstructorParameters<typeof TinaMediaStore>[0])
    const put = vi.fn((_input: RequestInfo, _init?: RequestInit) => new Promise<Response>(() => {}))
    store.fetchFunction = put
    const nativeCms = { ...cms, media: new MediaManager(store, events), events, screens: { find: () => undefined }, flags: { get: (name: string) => flags.get(name), set: (name: string, value: boolean) => flags.set(name, value) } }
    nativeCms.media = editorialMediaManager(nativeCms); installAuthoringSession(nativeCms)
    const file = image() as unknown as Parameters<MediaManager['persist']>[0][number]['file']
    const result = nativeCms.media.persist([{ directory: '/', file }]).catch(error => error)
    expect(editorMediaPending(nativeCms)).toBe(true)
    await vi.advanceTimersByTimeAsync(60010)
    const error = await result
    expect(error.code).toBe('MEDIA_PROVIDER_FAILURE')
    expect(error.cause.code).toBe('MEDIA_TRANSPORT_TIMEOUT')
    expect(error.editorialMediaDiagnostic).toMatchObject({ stage: 'PROVIDER_WRITE', category: 'TIMEOUT', providerCode: 'MEDIA_TRANSPORT_TIMEOUT' })
    expect(editorialMediaMessage(error)).toContain('The image connection timed out.')
    expect(editorialMediaMessage(error)).toContain('may already have been saved')
    expect(put).toHaveBeenCalledOnce(); expect(put.mock.calls[0][1]?.signal?.aborted).toBe(true)
    expect(provider.isAuthenticated).toHaveBeenCalledOnce()
    expect(editorMediaPending(nativeCms)).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
    expect(log.mock.calls.filter(call => call[0] === 'EDITORIAL_MEDIA_FAILURE')).toHaveLength(1)
  })

  it('classifies public error states without leaking raw provider messages', () => {
    expect(editorialMediaMessage({ status: 403, message: 'private token' })).toContain('session or permission')
    expect(editorialMediaMessage({ status: 429, message: 'private token' })).toContain('rate limited')
    expect(editorialMediaMessage({ status: 409, message: 'private token' })).toContain('already uses')
    expect(editorialMediaMessage(new Error('private token'))).toContain('may already have been saved')
    expect(editorialMediaMessage(new Error('private token'), { writeStarted: false })).toContain('No image was uploaded')
    expect(editorialMediaMessage({ ERR_TYPE: 'MediaListError', title: 'Unauthorized', message: "You don't have access to this resource." })).toContain('session or permission')
  })

  it.each([false, true])('explains a timeout truthfully when writeStarted=%s without provider-message leakage', writeStarted => {
    const error = Object.assign(new Error('private-owner secret-filename https://invalid.example/?token=private-token'), { name: 'TimeoutError', code: 'MEDIA_TRANSPORT_TIMEOUT' })
    const message = editorialMediaMessage(error, { writeStarted })
    expect(message).toContain('The image connection timed out')
    expect(message).toContain('Your current image selection is unchanged')
    expect(message).not.toMatch(/private|secret|invalid\.example|token=/)
    if (writeStarted) {
      expect(message).toContain('before retrying')
      expect(message).toContain('may already have been saved')
      expect(message).not.toContain('No image was uploaded')
    } else {
      expect(message).toContain('No image was uploaded, deleted or renamed')
      expect(message).not.toContain('may already have been saved')
    }
  })

  it('retains the original provider cause while logging only allowlisted collision-check metadata', async () => {
    const { cms, raw } = fixture(), log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const original = Object.assign(new Error('private-account secret-filename https://invalid.example/?token=private-token'), { status: 502, code: 'private-provider-code' })
    raw.list.mockRejectedValueOnce(original)
    const failure = await cms.media.persist([{ directory: '', file: image() }]).catch(error => error)
    expect(failure.cause).toBe(original)
    expect(failure.editorialMediaDiagnostic).toEqual({ component: 'EDITORIAL_MEDIA', operation: 'persist', stage: 'COLLISION_CHECK', category: 'HTTP_ERROR', httpStatus: 502, providerCode: 'UNKNOWN', errorType: 'Error' })
    expect(log).toHaveBeenCalledExactlyOnceWith('EDITORIAL_MEDIA_FAILURE', JSON.stringify(failure.editorialMediaDiagnostic))
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/private|secret|invalid\.example|token=/)
    expect(String(failure)).not.toMatch(/private|secret|invalid\.example|token=/)
    expect(editorialMediaMessage(failure)).toContain('No image was uploaded')
    expect(raw.persist).not.toHaveBeenCalled()
  })

  it.each(['PROVIDER_WRITE', 'READBACK'] as const)('identifies %s failure and retains safe retry semantics without a second write', async stage => {
    const { cms, raw } = fixture(), log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const original = new SyntaxError('sensitive provider response')
    if (stage === 'PROVIDER_WRITE') raw.persist.mockRejectedValueOnce(original)
    else {
      raw.persist.mockResolvedValueOnce([])
      raw.list.mockResolvedValueOnce({ items: [], nextOffset: 0, branch: 'content-review', receiver: raw }).mockRejectedValueOnce(original)
    }
    const failure = await cms.media.persist([{ directory: '', file: image() }]).catch(error => error)
    expect(failure.cause).toBe(original)
    expect(failure.editorialMediaDiagnostic.stage).toBe(stage)
    expect(failure.editorialMediaDiagnostic.errorType).toBe('SyntaxError')
    expect(raw.persist).toHaveBeenCalledOnce()
    expect(editorialMediaMessage(failure)).toContain('may already have been saved')
    expect(JSON.stringify(log.mock.calls)).not.toContain('sensitive')
  })
})
