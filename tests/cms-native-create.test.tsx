// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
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
async function view(prefilled = false) {
  const errors = vi.spyOn(console, 'error'), warnings = vi.spyOn(console, 'warn')
  const schema = new TinaSchema(addNamespaceToSchema({ collections }) as ConstructorParameters<typeof TinaSchema>[0])
  const collection = schema.getCollection('post')
  const cms = new Tina.TinaCMS({ enabled: true, sidebar: false, isLocalClient: true })
  const request = vi.fn(() => { throw new Error('This create-binding fixture must not write or request content.') })
  cms.registerApi('tina', { schema, request, isLocalMode: true, usingProtectedBranch: () => false, getAnnouncements: async () => [] })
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
  it('repairs a manually cleared filename and preserves it when the title later changes', async () => {
    const { request, errors, warnings } = await view(true)
    await edit('filename', ''); assertNoCrash(); expect(save().disabled).toBe(true)
    await edit('filename', 'Owned Manual Guide'); assertNoCrash(); expect(field('filename').value).toBe('owned-manual-guide'); expect(save().disabled).toBe(false)
    await edit('title', 'A different title'); assertNoCrash(); expect(field('filename').value).toBe('owned-manual-guide')
    expect(request).not.toHaveBeenCalled(); expect(errors).not.toHaveBeenCalled(); expect(warnings).not.toHaveBeenCalled()
  })
})
