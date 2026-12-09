// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RouteError from '@/app/error'
import { isModuleLoadError, reloadCurrentPage } from '@/lib/route-error-recovery'

vi.mock('@/lib/route-error-recovery', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/route-error-recovery')>(),
  reloadCurrentPage: vi.fn(),
}))

let root: Root
let container: HTMLDivElement
const reset = vi.fn()
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  reset.mockReset()
  vi.mocked(reloadCurrentPage).mockReset()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('route module-load recovery', () => {
  it('moves focus to the error heading so the explanation is reached after a scrolled page fails', async () => {
    const error = Object.assign(new Error('Loading chunk 993 failed.'), { name: 'ChunkLoadError' })
    await act(async () => root.render(<RouteError error={error} reset={reset} />))
    const heading = container.querySelector('h1')!
    expect(heading.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(heading)
    expect(reloadCurrentPage).not.toHaveBeenCalled()
    expect(reset).not.toHaveBeenCalled()
  })

  it('offers an explicit full reload for the rejected lazy chunk without leaking its URL or stack', async () => {
    const error = Object.assign(new Error('Loading chunk 993 failed.\n(error: https://39d8452d.filecompresser.pages.dev/_next/static/chunks/993.edce07796e48c10a.js)'), { name: 'ChunkLoadError' })
    error.stack = 'private internal stack and file path'
    await act(async () => root.render(<RouteError error={error} reset={reset} />))
    expect(container.querySelector('h1')?.textContent).toBe('Part of this page could not load.')
    expect(container.textContent).toContain('You will need to add your files again')
    expect(container.textContent).toContain('Your original files stay unchanged on your device')
    expect(container.textContent).not.toContain('993')
    expect(container.innerHTML).not.toContain('39d8452d.filecompresser.pages.dev')
    expect(container.innerHTML).not.toContain('private internal')
    expect(console.error).toHaveBeenCalledWith('Route error:', error)
    expect(reloadCurrentPage).not.toHaveBeenCalled()
    expect(reset).not.toHaveBeenCalled()
    const button = container.querySelector('button')!
    expect(button.textContent).toBe('Reload page')
    await act(async () => button.click())
    expect(reloadCurrentPage).toHaveBeenCalledTimes(1)
    expect(reset).not.toHaveBeenCalled()
  })

  it('preserves ordinary error reset and its reference code', async () => {
    const error = Object.assign(new Error('Private ordinary error details'), { digest: 'test-reference-123' })
    await act(async () => root.render(<RouteError error={error} reset={reset} />))
    expect(container.querySelector('h1')?.textContent).toBe('This page could not finish.')
    expect(container.textContent).toContain('test-reference-123')
    expect(container.textContent).not.toContain('Private ordinary error details')
    expect(container.textContent).not.toContain('add your files again')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/')
    const button = container.querySelector('button')!
    expect(button.textContent).toBe('Try again')
    await act(async () => button.click())
    expect(reset).toHaveBeenCalledTimes(1)
    expect(reloadCurrentPage).not.toHaveBeenCalled()
  })

  it.each([
    new TypeError('Failed to fetch dynamically imported module: https://example.invalid/module.js'),
    new TypeError('error loading dynamically imported module: https://example.invalid/module.js'),
    new TypeError('Importing a module script failed.'),
    new Error('Loading CSS chunk 23 failed. (https://example.invalid/style.css)'),
    Object.assign(new Error('Load failed'), { name: 'ChunkLoadError' }),
  ])('recognizes known module-loader failures: %s', error => {
    expect(isModuleLoadError(error)).toBe(true)
  })

  it.each([new TypeError('Failed to fetch'), new Error('File reading failed'), new Error('Unexpected conversion failure'), null, undefined, 'Loading chunk 993 failed.', { message: 42 }])('does not turn unrelated failures into reload requests: %s', error => {
    expect(isModuleLoadError(error)).toBe(false)
  })

  it('uses the browser full-page reload operation', async () => {
    const actual = await vi.importActual<typeof import('@/lib/route-error-recovery')>('@/lib/route-error-recovery')
    const reload = vi.fn()
    vi.stubGlobal('window', { location: { reload } })
    actual.reloadCurrentPage()
    expect(reload).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  })
})
