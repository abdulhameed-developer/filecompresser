import { afterEach, describe, expect, it, vi } from 'vitest'
import { editorialImagePreview, resolveEditorialImagePreview } from '../tina/media-paths.mjs'

const project = 'preview-project', cdn = `https://assets.tina.io/${project}/__staging/content-review/__file/`
function fixture() {
  let branch = 'content-review'
  const list = vi.fn(async (_options: object): Promise<{ items: object[]; nextOffset?: string | null }> => ({ items: [] }))
  const cms = { api: { tina: { clientId: project, isLocalMode: false, getBranch: () => encodeURIComponent(branch) } }, media: { store: { list } } }
  return { cms, list, setBranch: (value: string) => { branch = value } }
}
afterEach(() => vi.useRealTimers())

describe('display-only authoring image preview', () => {
  it('retains only the validated SDK image URL across canonical values and component remounts', () => {
    const f = fixture(), remote = `${cdn}nested/white%20space.png`
    expect(editorialImagePreview(f.cms, remote).src).toBe(remote)
    expect(editorialImagePreview(f.cms, '/uploads/nested/white space.png').src).toBe(remote)
    expect(f.list).not.toHaveBeenCalled()
    f.setBranch('main')
    expect(editorialImagePreview(f.cms, '/uploads/nested/white space.png').src).toBe('/uploads/nested/white%20space.png')
  })
  it('uses the public SDK listing rather than guessing a CDN or staging URL', async () => {
    const f = fixture(), remote = `${cdn}nested/photo.png`
    f.list.mockResolvedValue({ items: [{ type: 'file', filename: 'photo.png', src: remote }] })
    expect(editorialImagePreview(f.cms, '/uploads/nested/photo.png').src).toBe('')
    expect(await resolveEditorialImagePreview(f.cms, '/uploads/nested/photo.png')).toBe(remote)
    expect(f.list).toHaveBeenCalledExactlyOnceWith({ directory: 'nested', search: 'photo.png', limit: 100, thumbnailSizes: [] })
    expect(editorialImagePreview(f.cms, '/uploads/nested/photo.png').src).toBe(remote)
  })
  it('does not display an authoring staging image when the active branch is main', () => {
    const f = fixture(); f.setBranch('main')
    expect(editorialImagePreview(f.cms, `${cdn}photo.png`)).toMatchObject({ src: '/uploads/photo.png', lookup: false })
    expect(f.list).not.toHaveBeenCalled()
  })
  it('follows native cursors and requires an exact canonical path, filename, project and branch', async () => {
    const f = fixture(), remote = `${cdn}nested/photo.png`
    f.list.mockResolvedValueOnce({ items: [{ type: 'file', filename: 'photo.png', src: `${cdn}other/photo.png` }], nextOffset: 'page-2' })
      .mockResolvedValueOnce({ items: [{ type: 'file', filename: 'photo.png', src: remote }] })
    expect(await resolveEditorialImagePreview(f.cms, '/uploads/nested/photo.png')).toBe(remote)
    expect(f.list.mock.calls[1][0]).toMatchObject({ directory: 'nested', offset: 'page-2' })
    for (const src of [`https://assets.tina.io/foreign-project/photo.png`, `https://assets.tina.io/${project}/__staging/main/__file/photo.png`, `${cdn}wrong.png`, `${cdn}photo.png?token=private`]) {
      const another = fixture()
      another.list.mockResolvedValue({ items: [{ type: 'file', filename: 'photo.png', src }] })
      await expect(resolveEditorialImagePreview(another.cms, '/uploads/photo.png')).rejects.toThrow(/preview could not be loaded/)
      expect(editorialImagePreview(another.cms, '/uploads/photo.png').src).toBe('')
    }
  })
  it('does not reuse a late listing after the active branch changes', async () => {
    const f = fixture()
    let resolve!: (value: { items: object[] }) => void
    f.list.mockImplementation(() => new Promise(done => { resolve = done }))
    const pending = resolveEditorialImagePreview(f.cms, '/uploads/photo.png')
    f.setBranch('main')
    resolve({ items: [{ type: 'file', filename: 'photo.png', src: `${cdn}photo.png` }] })
    await expect(pending).rejects.toThrow(/preview could not be loaded/)
  })
  it('deduplicates only the same scoped read and bounds stalled lookups without writing content', async () => {
    vi.useFakeTimers()
    const f = fixture(); f.list.mockImplementation(() => new Promise(() => {}))
    const first = resolveEditorialImagePreview(f.cms, '/uploads/photo.png', { timeoutMs: 20 })
    const second = resolveEditorialImagePreview(f.cms, '/uploads/photo.png', { timeoutMs: 20 })
    const results = Promise.allSettled([first, second])
    await vi.advanceTimersByTimeAsync(25)
    expect(await results).toMatchObject([{ status: 'rejected' }, { status: 'rejected' }])
    expect(f.list).toHaveBeenCalledOnce()
  })
  it('preserves local filesystem paths and never creates a remote preview for unsafe input', async () => {
    const f = fixture(); f.cms.api.tina.isLocalMode = true
    expect(await resolveEditorialImagePreview(f.cms, '/uploads/photo.png')).toBe('/uploads/photo.png')
    expect(f.list).not.toHaveBeenCalled()
    for (const path of ['/uploads/../photo.png', '/uploads/file.svg', 'https://evil.example/photo.png', `${cdn}photo.png#private`]) expect(() => editorialImagePreview(f.cms, path)).toThrow()
  })
})
