// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Form as FinalForm } from 'react-final-form'
import { FieldsBuilder, Form, ListFieldPlugin, TinaCMS, TinaCMSProvider } from 'tinacms'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { accessibleListPlugin } from '../tina/accessible-list-field.mjs'

// Tina imports CommonJS color-string names that Node cannot import directly.
// Compile the installed entry's module syntax as its browser bundler does;
// every provider, binding, metadata wrapper and plugin implementation stays real.
vi.mock('tinacms', async () => {
  const { createRequire } = await import('node:module')
  const { readFile } = await import('node:fs/promises')
  const { runInThisContext } = await import('node:vm')
  const { transpileModule, ModuleKind, ScriptTarget } = await import('typescript')
  const entry = createRequire(import.meta.url).resolve('tinacms')
  const require = createRequire(entry)
  const source = await readFile(entry, 'utf8')
  const { outputText: code } = transpileModule(source, { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022, esModuleInterop: true } })
  const vendorModule = { exports: {} }
  runInThisContext(`(function(require, module, exports) { ${code}\n})`)(require, vendorModule, vendorModule.exports)
  return vendorModule.exports
})

let host: HTMLDivElement, root: Root
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks() })

function view(initialValues: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const errors = vi.spyOn(console, 'error'), warnings = vi.spyOn(console, 'warn')
  const cms = new TinaCMS({ enabled: true, sidebar: false, isLocalClient: true })
  cms.fields.add(accessibleListPlugin(ListFieldPlugin))
  const validate = vi.fn((value: unknown) => Array.isArray(value) && value.some(item => typeof item !== 'string' || !item.trim()) ? 'Complete or remove each topic.' : undefined)
  const form = new Form<Record<string, unknown>>({
    id: 'owned-optional-tags', label: 'Owned optional topics fixture', initialValues,
    fields: [{ name: 'tags', label: 'Supporting topics', type: 'string', list: true, component: 'list', validate, ...extra }],
    onSubmit: vi.fn(),
  })
  // Exercise Tina's installed InnerField format/parse binding and real metadata
  // wrapper; passing an input prop directly misses Final Form's default format.
  act(() => root.render(<TinaCMSProvider cms={cms}><FinalForm form={form.finalForm} onSubmit={form.onSubmit}>{() => <FieldsBuilder form={form} fields={form.fields} />}</FinalForm></TinaCMSProvider>))
  return { form, validate, errors, warnings }
}
function button(name: string) { return host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)! }
function input(index: number) { return host.querySelectorAll<HTMLInputElement>('input')[index] }
function edit(index: number, value: string) {
  act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(index), value); input(index).dispatchEvent(new Event('input', { bubbles: true })) })
}

describe('installed Tina optional scalar-list binding', () => {
  it.each([
    ['absent', {}], ['undefined', { tags: undefined }], ['null', { tags: null }], ['empty array', { tags: [] }],
  ] as const)('keeps %s topics pristine on open, then supports add, edit, reorder and remove', (_label, initialValues) => {
    const { form, errors, warnings } = view(initialValues, { max: 2 })
    expect(form.finalForm.getState().values).toEqual(initialValues)
    expect(Object.hasOwn(form.finalForm.getState().values, 'tags')).toBe(Object.hasOwn(initialValues, 'tags'))
    expect(form.pristine).toBe(true)
    expect(host.textContent).toContain('No items yet.')
    expect(host.textContent).not.toContain('could not be read')
    expect(button('Add item to Supporting topics').disabled).toBe(false)
    act(() => button('Add item to Supporting topics').click())
    expect(form.values?.tags).toEqual([''])
    expect(form.finalForm.getState().errors?.tags).toBe('Complete or remove each topic.')
    edit(0, 'Compression')
    expect(form.finalForm.getState().errors?.tags).toBeUndefined()
    act(() => button('Add item to Supporting topics').click()); edit(1, 'Privacy')
    expect(button('Add item to Supporting topics').disabled).toBe(true)
    act(() => button('Move Supporting topics item 2 up').click())
    expect(form.values?.tags).toEqual(['Privacy', 'Compression']); expect(document.activeElement).toBe(input(0))
    act(() => button('Remove Supporting topics item 1').click())
    expect(form.values?.tags).toEqual(['Compression'])
    act(() => button('Remove Supporting topics item 1').click())
    expect(form.values?.tags).toEqual([]); expect(document.activeElement).toBe(button('Add item to Supporting topics'))
    expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })

  it.each(['', 'stored text', { unexpected: 'content' }, 3, false])('refuses malformed stored topics without overwriting them: %j', tags => {
    const { form, errors, warnings } = view({ tags })
    expect(host.textContent).toContain('could not be read')
    expect(button('Add item to Supporting topics').disabled).toBe(true)
    expect(form.values?.tags).toBe(tags); expect(form.pristine).toBe(true)
    act(() => button('Add item to Supporting topics').click())
    expect(form.values?.tags).toBe(tags)
    expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })

  it('keeps malformed array rows visible and repairable with validation', () => {
    const { form, errors, warnings } = view({ tags: ['Keep', 7] })
    expect(form.values?.tags).toEqual(['Keep', 7]); expect(form.pristine).toBe(true)
    expect(input(1).getAttribute('aria-invalid')).toBe('true')
    expect(host.textContent).toContain('Enter text or remove this item.')
    edit(1, 'Repair')
    expect(form.values?.tags).toEqual(['Keep', 'Repair'])
    expect(input(1).getAttribute('aria-invalid')).toBe('false')
    expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
})
