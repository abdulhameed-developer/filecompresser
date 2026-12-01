// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import * as Tina from 'tinacms'
import { addNamespaceToSchema, TinaSchema } from '@tinacms/schema-tools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collections } from '../tina/collections.mjs'
import { accessibleListPlugin } from '../tina/accessible-list-field.mjs'

// Keep the actual installed create form, its FormBuilder and filename binding.
// Expose its private entry only for this integration test; no vendor body is
// replaced. Module-only compilation handles Node/color-string interoperability.
vi.mock('tinacms', async () => {
  const { createRequire } = await import('node:module')
  const { readFile } = await import('node:fs/promises')
  const { runInThisContext } = await import('node:vm')
  const { transpileModule, ModuleKind, ScriptTarget } = await import('typescript')
  const entry = createRequire(import.meta.url).resolve('tinacms'), require = createRequire(entry)
  const source = await readFile(entry, 'utf8')
  const { outputText } = transpileModule(`${source}\nexport { RenderForm$1 as NativeCreateForm, HashRouter as NativeRouter };`, { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022, esModuleInterop: true } })
  const vendorModule = { exports: {} }
  runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(require, vendorModule, vendorModule.exports)
  return vendorModule.exports
})

const { NativeCreateForm, NativeRouter } = Tina as typeof Tina & {
  NativeCreateForm: React.ComponentType<Record<string, unknown>>
  NativeRouter: React.ComponentType<{ children: React.ReactNode; future: Record<string, boolean> }>
}
let host: HTMLDivElement, root: Root
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks() })
class Boundary extends React.Component<{ children: React.ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() { return this.state.error ? <p role="alert">{this.state.error.message}</p> : this.props.children }
}
async function view(prefilled = false, allowSave = false) {
  const errors = vi.spyOn(console, 'error'), warnings = vi.spyOn(console, 'warn')
  const schema = new TinaSchema(addNamespaceToSchema({ collections }) as ConstructorParameters<typeof TinaSchema>[0])
  const collection = schema.getCollection('post')
  const cms = new Tina.TinaCMS({ enabled: true, sidebar: false, isLocalClient: true })
  const request = vi.fn(async (query: string, _options?: { variables: Record<string, unknown> }) => {
    if (!allowSave) throw new Error('This create-binding fixture must not write or request content.')
    if (query.includes('mutation')) return { createDocument: {} }
    const name = query.match(/(\w+)Connection\(/)?.[1]
    const definition = collections.find(item => item.name === name)!
    return { [`${name}Connection`]: { pageInfo: { hasNextPage: false, endCursor: '' }, edges: readdirSync(definition.path).filter(file => file.endsWith('.json')).map(file => ({ node: { _sys: { path: `${definition.path}/${file}`, relativePath: file }, _values: JSON.parse(readFileSync(path.join(definition.path, file), 'utf8')) } })) } }
  })
  cms.registerApi('tina', { schema, request, isLocalMode: true, getBranch: () => 'content-review', branchExists: async () => true, usingProtectedBranch: () => false, authProvider: { isAuthenticated: async () => true }, getAnnouncements: async () => [] })
  cms.fields.add(accessibleListPlugin(Tina.ListFieldPlugin))
  function Form() {
    const live = Tina.useCMS()
    return <NativeCreateForm cms={live} collection={collection} folder={{ name: '', fullyQualifiedName: '~', parentName: '', loading: false }} mutationInfo={{ includeCollection: true, includeTemplate: false }} customDefaults={prefilled ? { published: false, archived: false, title: 'A native draft', filename: 'a-native-draft', date: '', readingTime: '', figure: 'pipeline', body: [] } : undefined} />
  }
  await act(async () => root.render(<Tina.TinaCMSProvider cms={cms}><NativeRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Tina.NavProvider><Boundary><Form /></Boundary></Tina.NavProvider></NativeRouter></Tina.TinaCMSProvider>))
  return { cms, schema, request, errors, warnings }
}
function field(name: string) { return host.querySelector<HTMLInputElement>(`input[name="${name}"]`)! }
function save() { return [...host.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === 'Save')! }
async function edit(name: string, value: string) {
  if (name === 'filename') await act(async () => field(name).parentElement!.click())
  await act(async () => {
    const input = field(name)
    input.focus()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function typeFilename(value: string) {
  await edit('filename', '')
  for (const character of value) {
    await act(async () => {
      const input = field('filename')
      input.focus()
      input.dispatchEvent(new KeyboardEvent('keydown', { key: character, bubbles: true }))
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, input.value + character)
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: character }))
      input.dispatchEvent(new KeyboardEvent('keyup', { key: character, bubbles: true }))
    })
  }
}
function assertNoCrash() {
  expect(host.textContent).not.toContain('Unable to find collection')
  expect(field('filename')).toBeTruthy(); expect(field('title')).toBeTruthy()
}

describe('installed Tina native new-post filename lifecycle', () => {
  it('opens the empty create form without inventing a saved filename', async () => {
    const { schema, request, errors, warnings } = await view()
    assertNoCrash()
    expect(field('filename').value).toBe(''); expect(save().disabled).toBe(true)
    for (const path of ['content/posts/.json', 'content/posts/.hidden.json', 'content/posts/nested/guide.json']) expect(() => schema.getCollectionByFullPath(path)).toThrow('Unable to find collection')
    expect(request).not.toHaveBeenCalled(); expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
  it.each(['', '!!!', '   ', '.', '../'])('keeps the form usable and Save disabled for an empty or unusable filename: %j', async value => {
    const { request, errors, warnings } = await view(true)
    assertNoCrash(); await edit('filename', value); assertNoCrash()
    expect(field('filename').value).toBe(''); expect(save().disabled).toBe(true)
    expect(request).not.toHaveBeenCalled(); expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
  it.each([['.Hidden Draft', 'hidden-draft'], ['folder/Guide', 'folder-guide'], ['A__Guide', 'a-guide'], ['safe-guide', 'safe-guide']])('shows the canonical filename before Save: %s → %s', async (typed, expected) => {
    const { request, errors, warnings } = await view(true)
    assertNoCrash(); await edit('filename', typed); assertNoCrash()
    expect(field('filename').value).toBe(expected); expect(save().disabled).toBe(false)
    expect(request).not.toHaveBeenCalled(); expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
  it('keeps title-driven punctuation/clear transitions safe and then generates a usable slug', async () => {
    const { request, errors, warnings } = await view(true)
    await edit('title', '!!!'); assertNoCrash(); expect(field('filename').value).toBe(''); expect(save().disabled).toBe(true)
    await edit('title', ''); assertNoCrash(); expect(field('filename').value).toBe('')
    await edit('title', 'A useful NEW guide'); assertNoCrash(); expect(field('filename').value).toBe('a-useful-new-guide'); expect(save().disabled).toBe(false)
    expect(request).not.toHaveBeenCalled(); expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
  it.each([['owned-hyphen-keyboard-guide', 'owned-hyphen-keyboard-guide'], ['Owned Space Keyboard Guide', 'owned-space-keyboard-guide']])('keeps separators during real per-character filename edits and submits the canonical path: %s', async (typed, expected) => {
    const { request, errors, warnings } = await view(true, true)
    await typeFilename(typed)
    assertNoCrash(); expect(field('filename').value).toBe(expected)
    await edit('title', 'A changed title after manual typing')
    expect(field('filename').value).toBe(expected)
    await act(async () => { save().click(); await new Promise(resolve => setTimeout(resolve, 30)) })
    const mutations = request.mock.calls.filter(([query]) => query.includes('mutation'))
    expect(mutations).toHaveLength(1)
    expect(mutations[0][1]?.variables).toMatchObject({ collection: 'post', relativePath: `/${expected}.json` })
    expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
  it('preserves one trailing separator while editing but keeps the existing preflight Save refusal', async () => {
    const { cms, schema, request } = await view(true, true)
    await typeFilename('owned ')
    expect(field('filename').value).toBe('owned-')
    const form = cms.state.forms.find(item => item.tinaForm.crudType === 'create')!.tinaForm
    expect(form.path).toBe('content/posts/owned-.json')
    const collection = schema.getCollection('post')
    await expect(collection.ui!.beforeSubmit!({ cms, form, values: form.values })).rejects.toThrow(/filename/)
    expect(request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(0)
  })
  it('repairs a manually cleared filename and preserves it when the title later changes', async () => {
    const { request, errors, warnings } = await view(true)
    await edit('filename', ''); assertNoCrash(); expect(save().disabled).toBe(true)
    await edit('filename', 'Owned Manual Guide'); assertNoCrash(); expect(field('filename').value).toBe('owned-manual-guide'); expect(save().disabled).toBe(false)
    await edit('title', 'A different title'); assertNoCrash(); expect(field('filename').value).toBe('owned-manual-guide')
    expect(request).not.toHaveBeenCalled(); expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
})
