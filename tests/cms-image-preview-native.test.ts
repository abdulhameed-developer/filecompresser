import { afterEach, describe, expect, it, vi } from 'vitest'
import { Client, TinaMediaStore, MediaManager, EventBus } from 'tinacms'
import { editorialMediaManager } from '../tina/media-policy.mjs'
import { editorialImagePreview, resolveEditorialImagePreview } from '../tina/media-paths.mjs'

// Compile module syntax only for the installed package's Node/CJS interop.
// Client, MediaManager and TinaMediaStore implementations remain unchanged.
vi.mock('tinacms', async () => {
  const { createRequire } = await import('node:module')
  const { readFile } = await import('node:fs/promises')
  const { runInThisContext } = await import('node:vm')
  const { transpileModule, ModuleKind, ScriptTarget } = await import('typescript')
  const entry = createRequire(import.meta.url).resolve('tinacms'), require = createRequire(entry)
  const { outputText } = transpileModule(await readFile(entry, 'utf8'), { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022, esModuleInterop: true } })
  const vendor = { exports: {} }
  runInThisContext(`(function(require,module,exports){${outputText}\n})`)(require, vendor, vendor.exports)
  return vendor.exports
})
afterEach(() => vi.restoreAllMocks())

const project = 'native-preview-project', filename = 'owned-image.jpg', path = `/uploads/${filename}`
const remote = `https://assets.tina.io/${project}/__staging/content-review/__file/${filename}`
const response = () => new Response(JSON.stringify({ files: [{ filename, src: remote }], directories: [], cursor: null }))
function fixture() {
  const client = new Client({ clientId: project, branch: 'content-review', tinaGraphQLVersion: '4.1' })
  const events = new EventBus()
  const cms = { api: { tina: client }, events, media: null as unknown as MediaManager }
  const replaceStore = () => { cms.media.store = new TinaMediaStore(cms as unknown as ConstructorParameters<typeof TinaMediaStore>[0]) }
  cms.media = new MediaManager(new TinaMediaStore(cms as unknown as ConstructorParameters<typeof TinaMediaStore>[0]), events)
  cms.media = editorialMediaManager(cms)
  let release!: (value: Response) => void
  const transport = vi.spyOn(client.authProvider, 'fetchWithToken').mockImplementation(() => new Promise(resolve => { release = resolve }))
  return { cms, client, transport, replaceStore, finish: () => release(response()) }
}

describe('installed Tina media-store render lifecycle', () => {
  it('completes a cold SDK read and retains its preview when the provider replaces its store during render', async () => {
    const f = fixture(), originalStore = f.cms.media.store
    expect(editorialImagePreview(f.cms, path).src).toBe('')
    const pending = resolveEditorialImagePreview(f.cms, path)
    // TinaCloudProvider.setupMedia performs this assignment on render, e.g.
    // after its branch-switcher flag changes during a native Form Save.
    f.replaceStore()
    expect(f.cms.media.store).not.toBe(originalStore)
    f.finish()
    await expect(pending).resolves.toBe(remote)
    expect(f.transport).toHaveBeenCalledExactlyOnceWith(`https://assets.tinajs.io/v2/${project}/list/?limit=100&branch=content-review&search=${filename}`)
    f.replaceStore()
    expect(editorialImagePreview(f.cms, path).src).toBe(remote)
    await expect(resolveEditorialImagePreview(f.cms, path)).resolves.toBe(remote)
    expect(f.transport).toHaveBeenCalledOnce()
  })
  it.each(['branch', 'project', 'client'])('rejects the same native late response after a %s change', async change => {
    const f = fixture(), pending = resolveEditorialImagePreview(f.cms, path)
    if (change === 'branch') f.client.setBranch('main')
    if (change === 'project') f.client.clientId = 'another-project'
    if (change === 'client') f.cms.api.tina = new Client({ clientId: project, branch: 'content-review', tinaGraphQLVersion: '4.1' })
    f.replaceStore(); f.finish()
    await expect(pending).rejects.toThrow(/preview could not be loaded/)
    expect(f.transport).toHaveBeenCalledOnce()
  })
})
