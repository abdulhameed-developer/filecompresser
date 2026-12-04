// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { File } from 'node:buffer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ cms: { media: { open: vi.fn(), persist: vi.fn(), store: { parse: (item: { src: string }) => item.src } } } }))
vi.mock('tinacms', () => ({ useCMS: () => state.cms, wrapFieldsWithMeta: (component: unknown) => component }))
import { accessibleImagePlugin } from '../tina/accessible-image-field.mjs'

let host: HTMLDivElement, root: Root
const png = () => { const bytes = new Uint8Array(32); bytes.set([137, 80, 78, 71, 13, 10, 26, 10]); bytes.set([73, 72, 68, 82], 12); return bytes }
function view(value = '/uploads/pipeline.webp') {
  const input = { name: 'featuredImage.src', value, onChange: vi.fn(), onFocus: vi.fn(), onBlur: vi.fn() }
  const values = { featuredImage: { src: value, alt: 'Existing alt text' } }
  const form = { getState: () => ({ values }) }
  const original = { name: 'image', parse: vi.fn(), validate: vi.fn(), Component: () => null }
  const plugin = accessibleImagePlugin(original)
  const Component = plugin.Component as React.ComponentType<Record<string, unknown>>
  const refresh = () => act(() => root.render(<Component input={input} field={{ label: 'Featured image', clearable: true }} form={form} />))
  refresh()
  return { input, original, plugin, values, refresh }
}
const tick = async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }) }
async function chooseFile(file: File) {
  const picker = host.querySelector<HTMLInputElement>('input[type=file]')!
  Object.defineProperty(picker, 'files', { configurable: true, value: [file] })
  await act(async () => { picker.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(resolve => setTimeout(resolve, 0)) })
}
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  state.cms = { media: { open: vi.fn(), persist: vi.fn().mockResolvedValue([{ src: '/uploads/new-image.png' }]), store: { parse: (item: { src: string }) => item.src } } }
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllEnvs() })

describe('supported accessible image-plugin replacement', () => {
  it('keeps the authoring image visible after confirmed Save canonicalization and field remount, without changing its value', () => {
    const cdn = 'https://assets.tina.io/preview-project/__staging/content-review/__file/owned.png'
    Object.assign(state.cms, { api: { tina: { clientId: 'preview-project', isLocalMode: false, getBranch: () => 'content-review' } } })
    view(cdn)
    expect(host.querySelector('img')!.getAttribute('src')).toBe(cdn)
    const saved = view('/uploads/owned.png')
    expect(host.querySelector('img')!.getAttribute('src')).toBe(cdn)
    expect(saved.values.featuredImage.src).toBe('/uploads/owned.png')
    expect(saved.input.onChange).not.toHaveBeenCalled()
  })
  it('resolves an unseen authoring-only image through the library after Save and reports preview failures separately', async () => {
    const cdn = 'https://assets.tina.io/preview-project/__staging/content-review/__file/only-on-review.png'
    Object.assign(state.cms, { api: { tina: { clientId: 'preview-project', isLocalMode: false, getBranch: () => 'content-review' } } })
    const list = vi.fn().mockResolvedValue({ items: [{ type: 'file', filename: 'only-on-review.png', src: cdn }] })
    Object.assign(state.cms.media.store, { list })
    const saved = view('/uploads/only-on-review.png')
    expect(host.querySelector('img')).toBeNull()
    await tick()
    expect(host.querySelector('img')!.getAttribute('src')).toBe(cdn)
    expect(saved.input.onChange).not.toHaveBeenCalled()
    list.mockRejectedValue(new Error('Private provider details'))
    const failed = view('/uploads/missing.png'); await tick()
    expect(host.querySelector('img')).toBeNull()
    expect(host.textContent).toContain('image preview could not be loaded')
    expect(host.textContent).not.toContain('Private provider details')
    expect(failed.input.onChange).not.toHaveBeenCalled()
  })
  it('preserves a newer image selection when an earlier library lookup finishes late', async () => {
    const cdn = 'https://assets.tina.io/preview-project/__staging/content-review/__file/'
    Object.assign(state.cms, { api: { tina: { clientId: 'preview-project', isLocalMode: false, getBranch: () => 'content-review' } } })
    let finish!: (value: object) => void
    const first = new Promise(resolve => { finish = resolve })
    const list = vi.fn(({ search }) => search === 'first.png' ? first : Promise.resolve({ items: [{ type: 'file', filename: 'second.png', src: `${cdn}second.png` }] }))
    Object.assign(state.cms.media.store, { list })
    const rendered = view('/uploads/first.png')
    rendered.input.value = '/uploads/second.png'; rendered.values.featuredImage.src = '/uploads/second.png'; rendered.refresh()
    await tick()
    expect(host.querySelector('img')!.getAttribute('src')).toBe(`${cdn}second.png`)
    await act(async () => { finish({ items: [{ type: 'file', filename: 'first.png', src: `${cdn}first.png` }] }); await Promise.resolve() })
    expect(host.querySelector('img')!.getAttribute('src')).toBe(`${cdn}second.png`)
    expect(rendered.input.onChange).not.toHaveBeenCalled()
    expect(rendered.values.featuredImage.src).toBe('/uploads/second.png')
  })
  it('keeps the reference after an image request fails and retries its preview when the same library image is selected', () => {
    const rendered = view('/uploads/pipeline.webp')
    act(() => host.querySelector('img')!.dispatchEvent(new Event('error')))
    expect(host.querySelector('img')).toBeNull()
    expect(host.textContent).toContain('Preview unavailable')
    expect(host.textContent).toContain('Your image reference is unchanged')
    expect(rendered.input.onChange).not.toHaveBeenCalled()
    expect(rendered.values.featuredImage.src).toBe('/uploads/pipeline.webp')
    act(() => (host.querySelector('button[aria-label="Choose Featured image"]') as HTMLButtonElement).click())
    act(() => state.cms.media.open.mock.calls[0][0].onSelect({ src: '/uploads/pipeline.webp' }))
    expect(host.querySelector('img')!.getAttribute('src')).toBe('/uploads/pipeline.webp')
    expect(host.textContent).not.toContain('Preview unavailable')
    expect(rendered.input.onChange).toHaveBeenCalledExactlyOnceWith('/uploads/pipeline.webp')
    expect(rendered.values.featuredImage.src).toBe('/uploads/pipeline.webp')
    expect(state.cms.media.persist).not.toHaveBeenCalled()
  })
  it('keeps plugin parsing/validation and gives every visible control an accessible name', () => {
    const { plugin, original } = view()
    expect(plugin.parse).toBe(original.parse); expect(plugin.validate).toBe(original.validate)
    for (const button of host.querySelectorAll('button')) expect(button.getAttribute('aria-label') || button.textContent).toBeTruthy()
    expect(host.querySelector('button[aria-label="Choose Featured image"] img')!.getAttribute('alt')).toBe('')
    expect(host.querySelector('input[type=file]')!.getAttribute('tabindex')).toBe('-1')
  })
  it('uses the normal media-manager selection and clear callback without rewriting existing media', () => {
    const { input } = view()
    act(() => (host.querySelector('button[aria-label="Choose Featured image"]') as HTMLButtonElement).click())
    const options = state.cms.media.open.mock.calls[0][0]
    expect(options.allowDelete).toBe(true)
    act(() => options.onSelect({ src: '/uploads/selected.png' }))
    expect(input.onChange).toHaveBeenCalledWith('/uploads/selected.png')
    act(() => (host.querySelector('button[aria-label="Remove Featured image"]') as HTMLButtonElement).click())
    expect(input.onChange).toHaveBeenCalledWith('')
  })
  it('uploads through Tina persist, then uses its normal store parser', async () => {
    const { input } = view('')
    const file = new File([png()], 'diagram.png', { type: 'image/png' })
    await chooseFile(file); await tick()
    expect(state.cms.media.persist).toHaveBeenCalledWith([{ directory: '', file }])
    expect(input.onChange).toHaveBeenCalledWith('/uploads/new-image.png')
    expect(host.querySelector('[role=alert]')).toBeNull()
  })
  it('blocks unsafe uploads before persist and preserves the existing selection', async () => {
    const { input } = view()
    await chooseFile(new File(['<script>bad</script>'], 'script.png', { type: 'image/png' }))
    expect(state.cms.media.persist).not.toHaveBeenCalled()
    expect(input.onChange).not.toHaveBeenCalled()
    expect(host.querySelector('[role=alert]')!.textContent).toContain('expected raster image format')
  })
  it('refuses foreign-library selections and hides raw upload errors', async () => {
    vi.stubEnv('NEXT_PUBLIC_TINA_CLIENT_ID', 'this-project')
    const { input } = view()
    act(() => (host.querySelector('button[aria-label="Choose Featured image"]') as HTMLButtonElement).click())
    act(() => state.cms.media.open.mock.calls[0][0].onSelect({ src: 'https://assets.tina.io/another-project/image.png' }))
    expect(input.onChange).not.toHaveBeenCalled()
    expect(host.querySelector('[role=alert]')!.textContent).toContain('/uploads/')
    state.cms.media.persist.mockRejectedValue(new Error('Private account or token data'))
    await chooseFile(new File([png()], 'diagram.png', { type: 'image/png' }))
    expect(host.querySelector('[role=alert]')!.textContent).not.toContain('Private')
    expect(input.onChange).not.toHaveBeenCalled()
  })

  it('preserves the selection when the native parser or library-open operation fails', () => {
    const { input } = view()
    const choose = host.querySelector('button[aria-label="Choose Featured image"]') as HTMLButtonElement
    act(() => choose.click())
    state.cms.media.store.parse = () => { throw new Error('Private parser response') }
    expect(() => act(() => state.cms.media.open.mock.calls[0][0].onSelect(undefined))).not.toThrow()
    expect(host.querySelector('[role=alert]')!.textContent).toContain('incomplete selection')
    expect(host.textContent).not.toContain('Private')
    expect(input.onChange).not.toHaveBeenCalled()
    state.cms.media.open.mockImplementation(() => { throw new Error('Private session detail') })
    expect(() => act(() => choose.click())).not.toThrow()
    expect(host.querySelector('[role=alert]')!.textContent).toContain('could not be opened')
    expect(host.textContent).not.toContain('Private')
  })

  it('rejects same-tick duplicate uploads and only confirms after the native result arrives', async () => {
    let complete!: (items: { src: string }[]) => void
    state.cms.media.persist.mockImplementation(() => new Promise(resolve => { complete = resolve }))
    const { input } = view('')
    const picker = host.querySelector<HTMLInputElement>('input[type=file]')!
    Object.defineProperty(picker, 'files', { configurable: true, value: [new File([png()], 'diagram.png', { type: 'image/png' })] })
    act(() => { picker.dispatchEvent(new Event('change', { bubbles: true })); picker.dispatchEvent(new Event('change', { bubbles: true })) })
    await tick()
    expect(state.cms.media.persist).toHaveBeenCalledOnce()
    expect(input.onChange).not.toHaveBeenCalled()
    expect(host.querySelector('[role=status]')!.textContent).toContain('Uploading and checking')
    expect([...host.querySelectorAll('button')].every(button => button.disabled)).toBe(true)
    await act(async () => { complete([{ src: '/uploads/confirmed.png' }]); await Promise.resolve() })
    expect(input.onChange).toHaveBeenCalledExactlyOnceWith('/uploads/confirmed.png')
    expect(host.querySelector('[role=status]')!.textContent).toContain('Save this record')
    expect(host.textContent).not.toContain('Published')
  })

  it('does not retry or claim success when Tina returns no confirmed image', async () => {
    state.cms.media.persist.mockResolvedValue([])
    const { input } = view()
    await chooseFile(new File([png()], 'diagram.png', { type: 'image/png' }))
    expect(state.cms.media.persist).toHaveBeenCalledOnce()
    expect(input.onChange).not.toHaveBeenCalled()
    expect(host.querySelector('[role=alert]')!.textContent).toContain('may already have been saved')
    expect(host.querySelector('[role=status]')!.textContent).toBe('')
  })

  it('handles missing drag data and the native array-like drag types safely', () => {
    view()
    const area = host.querySelector('[aria-busy]')!
    expect(() => act(() => area.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true })))).not.toThrow()
    const drag = new Event('dragover', { bubbles: true, cancelable: true })
    Object.defineProperty(drag, 'dataTransfer', { value: { types: { 0: 'Files', length: 1 } } })
    act(() => area.dispatchEvent(drag))
    expect(drag.defaultPrevented).toBe(true)
    expect(state.cms.media.persist).not.toHaveBeenCalled()
  })

  it('does not apply a late upload receipt to an unmounted record', async () => {
    let complete!: (items: { src: string }[]) => void
    state.cms.media.persist.mockImplementation(() => new Promise(resolve => { complete = resolve }))
    const { input } = view()
    await chooseFile(new File([png()], 'diagram.png', { type: 'image/png' }))
    act(() => root.render(null))
    await act(async () => { complete([{ src: '/uploads/late.png' }]); await Promise.resolve() })
    expect(input.onChange).not.toHaveBeenCalled()
  })

  it('keeps an externally changed or reset image selection when an upload completes', async () => {
    let complete!: (items: { src: string }[]) => void
    state.cms.media.persist.mockImplementation(() => new Promise(resolve => { complete = resolve }))
    const { input, values } = view()
    await chooseFile(new File([png()], 'diagram.png', { type: 'image/png' }))
    values.featuredImage.src = '/uploads/reset.png'
    await act(async () => { complete([{ src: '/uploads/late.png' }]); await Promise.resolve() })
    expect(input.onChange).not.toHaveBeenCalled()
    expect(host.querySelector('[role=status]')!.textContent).toContain('Your current image selection was kept')
    expect(host.querySelector('[role=status]')!.textContent).not.toContain('Save this record')
  })

  it('allows unrelated alt-text edits while awaiting an upload', async () => {
    let complete!: (items: { src: string }[]) => void
    state.cms.media.persist.mockImplementation(() => new Promise(resolve => { complete = resolve }))
    const { input, values } = view()
    await chooseFile(new File([png()], 'diagram.png', { type: 'image/png' }))
    values.featuredImage.alt = 'New alt text while uploading'
    await act(async () => { complete([{ src: '/uploads/confirmed.png' }]); await Promise.resolve() })
    expect(input.onChange).toHaveBeenCalledExactlyOnceWith('/uploads/confirmed.png')
    expect(values.featuredImage.alt).toBe('New alt text while uploading')
  })
})
