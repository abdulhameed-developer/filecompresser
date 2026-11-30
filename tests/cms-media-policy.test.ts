import { File } from 'node:buffer'
import { describe, expect, it, vi } from 'vitest'
import { editorialMediaManager } from '../tina/media-policy.mjs'
import { MAX_EDITORIAL_IMAGE_BYTES } from '../lib/editorial-upload.mjs'

const png = () => { const bytes = new Uint8Array(32); bytes.set([137, 80, 78, 71, 13, 10, 26, 10]); bytes.set([73, 72, 68, 82], 12); return bytes }
const image = () => new File([png()], 'proof.png', { type: 'image/png' })
type Upload = { directory: string; file: File }
function fixture(local = false) {
  let branch = 'content-review'
  class Store {
    maxSize = 100 * 1024 * 1024
    accept = 'image/*'
    searchable = true
    extensionFilterable = true
    nativeBranch = () => branch
    persist = vi.fn(async (files: Upload[]) => files.map(({ file, directory }) => ({ src: `/uploads/${file.name}`, directory, branch: this.nativeBranch() })))
    delete = vi.fn(async (_value: object) => this.nativeBranch())
    rename = vi.fn(async (_from: string, _to: string) => this.nativeBranch())
    list = vi.fn(async () => ({ branch: this.nativeBranch(), receiver: this }))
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
  const client = { isLocalMode: local, getBranch: () => encodeURIComponent(branch), request: vi.fn() }
  const cms = { api: { tina: client }, media: manager }
  cms.media = editorialMediaManager(cms)
  return { cms, raw, manager, Store, Manager, setBranch: (value: string) => { branch = value } }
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
    await expect(target.persist([{ directory: 'review', file: image() }])).resolves.toMatchObject([{ src: '/uploads/proof.png', directory: 'review', branch: 'content-review' }])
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
    await expect(target.persist([{ directory: '', file: image() }])).rejects.toThrow(/main branch is the live site/)
    await expect(target.delete({})).rejects.toThrow(/main branch is the live site/)
    await expect(target.rename('old.png', 'new.png')).rejects.toThrow(/main branch is the live site/)
    expect(raw.persist).not.toHaveBeenCalled(); expect(raw.delete).not.toHaveBeenCalled(); expect(raw.rename).not.toHaveBeenCalled()
    await expect(cms.media.list()).resolves.toMatchObject({ branch: 'main' })
    setBranch('content-review')
    await expect(target.delete({})).resolves.toBe('content-review')
    await expect(target.rename('old.png', 'new.png')).resolves.toBe('content-review')
  })
  it('checks the branch again after asynchronous image validation', async () => {
    const { cms, raw, setBranch } = fixture(), file = image()
    const slice = file.slice.bind(file)
    vi.spyOn(file, 'slice').mockImplementation((...args) => { setBranch('main'); return slice(...args) })
    await expect(cms.media.persist([{ directory: '', file }])).rejects.toThrow(/main branch is the live site|branch changed/)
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
})
