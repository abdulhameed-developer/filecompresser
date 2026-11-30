// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('tinacms', () => ({ wrapFieldsWithMeta: (component: unknown) => component }))
import { accessibleListPlugin } from '../tina/accessible-list-field.mjs'

let host: HTMLDivElement, root: Root
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })
function view(initial: unknown = ['First', 'Second'], extra: Record<string, unknown> = {}, meta: Record<string, unknown> = {}) {
  const validate = vi.fn((value: string) => !value.trim() ? 'Enter text or remove this item.' : value.includes('javascript:') ? 'Choose a safe HTTPS address.' : undefined)
  const original = { name: 'list', parse: vi.fn(), validate: vi.fn(), Component: () => <p>Native fallback</p> }
  const plugin = accessibleListPlugin(original)
  const Component = plugin.Component as React.ComponentType<Record<string, unknown>>
  const onChange = vi.fn(), onFocus = vi.fn(), onBlur = vi.fn(), getState = () => ({ values: { published: false } })
  let latest = initial
  function App() {
    const [value, setValue] = React.useState(initial)
    latest = value
    return <Component input={{ name: 'body.0.items', value, onChange: (next: unknown) => { onChange(next); setValue(next) }, onFocus, onBlur }} field={{ type: 'string', label: 'List items', field: { component: 'text', validate }, ...extra }} form={{ getState }} meta={meta} />
  }
  act(() => root.render(<App />))
  return { original, plugin, onChange, onFocus, onBlur, validate, values: () => latest }
}
function button(name: string) { return host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)! }
function input(index: number) { return host.querySelectorAll<HTMLInputElement>('input')[index] }
function edit(index: number, value: string) {
  act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(index), value); input(index).dispatchEvent(new Event('input', { bubbles: true })) })
}
describe('supported stable scalar string-list field', () => {
  it('keeps parsing/validation and never rewrites arrays or calls child metadata mutators on mount', () => {
    const initial = ['First', 'Second'], result = view(initial)
    expect(result.plugin.parse).toBe(result.original.parse); expect(result.plugin.validate).toBe(result.original.validate)
    expect(result.onChange).not.toHaveBeenCalled(); expect(result.values()).toBe(initial)
    expect(result.validate).toHaveBeenCalledWith('First', { published: false })
    for (const control of host.querySelectorAll('button')) expect(control.type).toBe('button')
  })
  it('keeps empty and unsafe rows editable with associated feedback without a registration loop', () => {
    const errors = vi.spyOn(console, 'error')
    const result = view(['', 'Read javascript:alert(1)'])
    expect(host.querySelectorAll('[role=alert]')).toHaveLength(2)
    expect(input(0).getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(input(0).getAttribute('aria-describedby')!)?.textContent).toContain('Enter text')
    edit(0, 'A complete item'); edit(1, 'Read [privacy](/privacy).')
    expect(result.values()).toEqual(['A complete item', 'Read [privacy](/privacy).'])
    expect(host.querySelector('[role=alert]')).toBeNull()
    expect(errors).not.toHaveBeenCalled(); errors.mockRestore()
  })
  it('adds, edits, moves and removes plain array values with deliberate focus', () => {
    const result = view()
    act(() => button('Add item to List items').click())
    expect(result.values()).toEqual(['First', 'Second', '']); expect(document.activeElement).toBe(input(2))
    edit(2, 'Third'); act(() => button('Move List items item 3 up').click())
    expect(result.values()).toEqual(['First', 'Third', 'Second']); expect(document.activeElement).toBe(input(1))
    act(() => button('Remove List items item 2').click())
    expect(result.values()).toEqual(['First', 'Second']); expect(document.activeElement).toBe(input(1))
  })
  it('preserves prepend defaults and configured row labels without touching prior values', () => {
    const defaultItem = vi.fn(() => 'New item')
    const result = view(['Keep'], { defaultItem, addItemBehavior: 'prepend', itemProps: (value: string) => ({ label: `Row: ${value}`, className: 'configured-row' }) })
    expect(host.querySelector('label')!.textContent).toBe('Row: Keep')
    act(() => button('Add item to List items').click())
    expect(defaultItem).toHaveBeenCalledOnce(); expect(result.values()).toEqual(['New item', 'Keep'])
    expect(document.activeElement).toBe(input(0)); expect(host.querySelectorAll('.configured-row')).toHaveLength(2)
  })
  it('respects fixed lengths and min/max bounds without removing existing values', () => {
    view(['First'], { min: 1, max: 2 })
    expect(button('Remove List items item 1').disabled).toBe(true)
    act(() => button('Add item to List items').click())
    expect(button('Add item to List items').disabled).toBe(true)
    act(() => root.unmount()); root = createRoot(host)
    view(['First'], { min: 1, max: 1 })
    expect(host.querySelector('button[aria-label^="Remove"]')).toBeNull(); expect(button('Add item to List items').disabled).toBe(true)
  })
  it('returns focus to Add after removing the final item', () => {
    const result = view(['Only'])
    act(() => button('Remove List items item 1').click())
    expect(result.values()).toEqual([]); expect(document.activeElement).toBe(button('Add item to List items'))
  })
  it('repairs incomplete or excessive fixed-length lists without silently changing values', () => {
    const result = view(['First'], { min: 2, max: 2 })
    expect(result.onChange).not.toHaveBeenCalled(); expect(button('Add item to List items').disabled).toBe(false)
    act(() => button('Add item to List items').click()); expect(result.values()).toEqual(['First', ''])
    act(() => root.unmount()); root = createRoot(host)
    const excessive = view(['First', 'Second', 'Third'], { min: 2, max: 2 })
    act(() => button('Remove List items item 3').click()); expect(excessive.values()).toEqual(['First', 'Second'])
  })
  it.each([{ disabled: true }, { readOnly: true }])('respects locked fields: %j', extra => {
    const result = view(['Keep'], extra)
    expect(input(0).disabled).toBe(true)
    for (const control of host.querySelectorAll<HTMLButtonElement>('button')) expect(control.disabled).toBe(true)
    expect(result.onChange).not.toHaveBeenCalled()
  })
  it('locks controls during submission and supports multiline row fields', () => {
    view(['Keep'], { field: { component: 'textarea' } }, { submitting: true })
    expect(host.querySelector<HTMLTextAreaElement>('textarea')!.disabled).toBe(true)
    for (const control of host.querySelectorAll<HTMLButtonElement>('button')) expect(control.disabled).toBe(true)
  })
  it.each([{ type: 'image' }, { type: 'string', options: ['A', 'B'] }, { type: 'string', field: { component: 'select', options: ['A'] } }, { type: 'string', field: { component: 'custom-control' } }])('preserves the native non-scalar or options component: %j', extra => {
    const result = view(['Keep'], extra)
    expect(host.textContent).toBe('Native fallback'); expect(result.onChange).not.toHaveBeenCalled()
  })
  it('preserves native formatting for non-scalar, options and custom controls', () => {
    const format = vi.fn((value: unknown) => ({ native: value }))
    const original = { name: 'list', Component: () => null, format }
    const plugin = accessibleListPlugin(original)
    for (const field of [{ type: 'image' }, { type: 'string', options: ['A'] }, { type: 'string', field: { component: 'select', options: ['A'] } }, { type: 'string', field: { component: 'custom-control' } }]) {
      const value = ['Keep']
      expect(plugin.format(value, 'items', field)).toEqual({ native: value })
      expect(format).toHaveBeenLastCalledWith(value, 'items', field)
    }
    const native = accessibleListPlugin({ name: 'list', Component: () => null })
    expect(native.format(undefined, 'images', { type: 'image' })).toBe('')
    expect(native.format(null, 'images', { type: 'image' })).toBeNull()
  })
  it('does not silently replace a malformed backend value with an empty list', () => {
    const result = view({ unexpected: 'content' })
    expect(host.querySelector('[role=alert]')!.textContent).toContain('could not be read')
    expect(button('Add item to List items').disabled).toBe(true)
    expect(result.onChange).not.toHaveBeenCalled()
  })
})
