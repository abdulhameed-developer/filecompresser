// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import * as Tina from 'tinacms'
import { Form as ReactFinalForm } from 'react-final-form'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { activeEditorBranch, editorBranchTransitionPending, installAuthoringSession, showAuthoringWarning, hasUnsavedEditorChanges, switchToContentReview } from '../tina/authoring-session.mjs'
import { authoringSessionFieldPlugin, firstAuthoringControlPath } from '../tina/authoring-session-ui.mjs'
import { prepareVerifiedSave } from '../tina/save-lifecycle.mjs'
import { assertCmsRecordCurrent } from '../tina/publication-preflight.mjs'
import { normalizeTinaImageValues } from '../tina/media-paths.mjs'

vi.mock('tinacms', async () => {
  const { createRequire } = await import('node:module')
  const { readFile } = await import('node:fs/promises')
  const { runInThisContext } = await import('node:vm')
  const { transpileModule, ModuleKind, ScriptTarget } = await import('typescript')
  const entry = createRequire(import.meta.url).resolve('tinacms'), require = createRequire(entry)
  const source = await readFile(entry, 'utf8')
  const { outputText } = transpileModule(`${source}\nexport { Alerts2 as NativeAlertMessages };`, { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022, esModuleInterop: true } })
  const vendorModule = { exports: {} }
  runInThisContext(`(function(require, module, exports) { ${outputText}\n})`)(require, vendorModule, vendorModule.exports)
  return vendorModule.exports
})

let host: HTMLDivElement, root: Root
const { NativeAlertMessages } = Tina as typeof Tina & { NativeAlertMessages: React.ComponentType<{ alerts: Tina.TinaCMS['alerts'] }> }
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers() })

function fixture({ branch = 'main', persist = true, local = false } = {}) {
  let selected = branch
  const callbacks: Array<() => void> = [], reload = vi.fn()
  const cms = new Tina.TinaCMS({ enabled: true, sidebar: false, isLocalClient: true })
  cms.registerApi('tina', { isLocalMode: local, getBranch: () => encodeURIComponent(selected) })
  function ObserveCMS() { Tina.useCMS(); return null }
  act(() => root.render(<Tina.TinaCMSProvider cms={cms}><ObserveCMS /></Tina.TinaCMSProvider>))
  const chooseBranch = vi.fn((value: string) => { if (persist) selected = value })
  const plugin = new Tina.BranchSwitcherPlugin({ chooseBranch, listBranches: async () => [], createBranch: async () => '' })
  const install = () => installAuthoringSession(cms, { reload, schedule: (callback: () => void) => { callbacks.push(callback); return 0 as unknown as ReturnType<typeof setTimeout> } })
  const register = () => cms.plugins.add(plugin)
  const addForm = (name = 'owned', title = 'Original title') => {
    const form = new Tina.Form<Record<string, unknown>>({ id: `content/posts/${name}.json`, label: 'Owned test form', fields: [{ type: 'string', name: 'title', label: 'Title', component: 'text' }], initialValues: { title }, onSubmit: async () => {} })
    form.finalForm.registerField('title', () => {}, { dirty: true, value: true })
    act(() => { cms.dispatch({ type: 'forms:add', value: form }); cms.dispatch({ type: 'forms:set-active-form-id', value: form.id }) })
    return form
  }
  return { cms, chooseBranch, plugin, callbacks, reload, install, register, addForm, setBranch: (value: string) => { selected = value } }
}

function warning(cms: Tina.TinaCMS) {
  const alert = cms.alerts.all.filter(row => row.level === 'warn').at(-1)
  expect(alert).toBeDefined()
  expect(typeof alert!.message).toBe('string')
  panel(cms)
  return { switchButton: [...host.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Switch to Content Review' || button.textContent === 'Load Content Review')!, backupButton: [...host.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Download unsaved draft') }
}

function panel(cms: Tina.TinaCMS, name: string | string[] = 'title', includeAlerts = true) {
  const original = { name: 'text', Component: ({ input }: { input: { name: string } }) => <label htmlFor="native-test-input">Title<input id="native-test-input" name={input.name} readOnly /></label> }
  const Wrapped = authoringSessionFieldPlugin(original).Component
  const names = Array.isArray(name) ? name : [name]
  act(() => root.render(<Tina.TinaCMSProvider cms={cms}>{includeAlerts && <NativeAlertMessages alerts={cms.alerts} />}{names.map(fieldName => <Wrapped key={fieldName} input={{ name: fieldName }} />)}</Tina.TinaCMSProvider>))
}

function verifiedPanelFixture({ published = true, archived = false } = {}) {
  const f = fixture({ branch: 'content-review' }), form = f.addForm()
  let saved: Record<string, unknown> = { title: 'Original title', published, archived }, mode = 'success'
  form.finalForm.initialize(saved)
  const request = vi.fn(async (query: string, options?: { variables: { params: { post: Record<string, unknown> } } }) => {
    if (query.includes('mutation')) {
      saved = options!.variables.params.post
      if (mode === 'uncertain') throw new Error('Response failed after content was stored')
      return { updateDocument: { __typename: 'Post' } }
    }
    return { document: { _values: mode === 'read-mismatch' ? { title: 'A different stored title' } : saved, _sys: { path: 'content/posts/owned.json', relativePath: 'owned.json' } } }
  })
  Object.assign(f.cms.api.tina!, { request, schema: { transformPayload: (_collection: string, input: object) => ({ post: input }) } })
  form.onSubmit = async (input: Record<string, unknown>) => {
    if (mode === 'auth-false') return
    if (mode === 'failure') throw new Error('No authorized content request was sent')
    await f.cms.api.tina!.request('mutation Save { updateDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'owned.json', params: { post: input } } })
  }
  form.beforeSubmit = async input => {
    prepareVerifiedSave({ cms: f.cms, form, collection: { name: 'post', path: 'content/posts' }, values: input, originalValues: input }); return input
  }
  f.register(); f.install(); panel(f.cms, 'title', false)
  return { ...f, form, request, setMode: (value: string) => { mode = value } }
}

describe('actual supported branch plugin and scheduled browser reload', () => {
  it('detects native plugin registration after initialization, persists through chooseBranch and reloads only in its scheduled callback', () => {
    const f = fixture(); const session = f.install()
    expect(f.cms.screens.find('Select Branch')).toBeUndefined()
    expect(f.chooseBranch).not.toHaveBeenCalled()
    f.register()
    expect(f.cms.screens.find('Select Branch')).toBe(f.plugin)
    expect(f.chooseBranch).toHaveBeenCalledExactlyOnceWith('content-review')
    expect(activeEditorBranch(f.cms)).toBe('content-review')
    expect(editorBranchTransitionPending(f.cms)).toBe(true)
    expect(f.callbacks).toHaveLength(1)
    expect(f.reload).not.toHaveBeenCalled()
    f.callbacks[0]()
    expect(f.reload).toHaveBeenCalledOnce()
    expect(f.install()).toBe(session)
    expect(f.chooseBranch).toHaveBeenCalledOnce()
  })
  it('does not reload or alter an already correct authoring branch', () => {
    const f = fixture({ branch: 'content-review' }); f.register(); f.install()
    expect(f.chooseBranch).not.toHaveBeenCalled()
    expect(f.callbacks).toHaveLength(0)
    expect(f.reload).not.toHaveBeenCalled()
    expect(editorBranchTransitionPending(f.cms)).toBe(false)
  })
  it('waits instead of reloading when the supported setter has not confirmed its selected branch', () => {
    const f = fixture({ persist: false }); f.addForm(); f.register(); f.install(); f.callbacks[0]()
    expect(activeEditorBranch(f.cms)).toBe('main')
    expect(f.reload).not.toHaveBeenCalled()
    warning(f.cms)
    expect(host.textContent).toMatch(/branch change is waiting/)
  })
  it('refuses the deferred reload if a real registered form becomes dirty after switching', () => {
    const f = fixture(), form = f.addForm(); f.register(); f.install()
    form.finalForm.change('title', 'Entered during branch transition')
    f.callbacks[0]()
    expect(f.reload).not.toHaveBeenCalled()
    expect(form.finalForm.getState().values.title).toBe('Entered during branch transition')
    const rendered = warning(f.cms)
    expect(rendered.switchButton.disabled).toBe(true)
    expect(rendered.backupButton).toBeDefined()
    expect(host.textContent).toMatch(/unsaved text remains/)
  })
  it('refuses the deferred reload while a native media-upload event is active', () => {
    const f = fixture(); f.addForm(); f.register(); f.install()
    f.cms.events.dispatch({ type: 'media:upload:start' })
    f.callbacks[0]()
    expect(f.reload).not.toHaveBeenCalled()
    const rendered = warning(f.cms)
    expect(rendered.switchButton.disabled).toBe(true)
    expect(host.textContent).toMatch(/branch change is waiting/)
    f.cms.events.dispatch({ type: 'media:upload:success' })
  })
  it('preserves dirty text when the actual plugin is registered late, then offers an actionable switch after the form is safely reset', () => {
    const f = fixture(), form = f.addForm()
    form.finalForm.change('title', 'Keep my entered heading')
    f.install(); f.register()
    expect(f.chooseBranch).not.toHaveBeenCalled()
    expect(f.callbacks).toHaveLength(0)
    const first = warning(f.cms)
    expect(first.switchButton.disabled).toBe(true)
    expect(form.finalForm.getState().values.title).toBe('Keep my entered heading')
    act(() => form.finalForm.reset())
    const second = warning(f.cms)
    expect(second.switchButton.disabled).toBe(false)
    expect(second.backupButton).toBeUndefined()
    act(() => second.switchButton.click())
    expect(f.chooseBranch).toHaveBeenCalledExactlyOnceWith('content-review')
    expect(f.callbacks).toHaveLength(1)
    f.callbacks[0](); expect(f.reload).toHaveBeenCalledOnce()
  })
  it('renders readable native warning text and safely refuses an unavailable switcher', () => {
    const f = fixture(); f.addForm(); f.install(); showAuthoringWarning(f.cms)
    const rendered = warning(f.cms)
    expect(host.textContent).toMatch(/viewing the live production branch/)
    expect(rendered.switchButton.getAttribute('type')).toBe('button')
    act(() => rendered.switchButton.click())
    expect(f.chooseBranch).not.toHaveBeenCalled()
    expect(f.callbacks).toHaveLength(0)
  })
  it('does not initialize a production branch session for the local filesystem client', () => {
    const f = fixture({ local: true }); f.register()
    expect(f.install()).toBeNull()
    expect(f.chooseBranch).not.toHaveBeenCalled()
    expect(f.callbacks).toHaveLength(0)
  })
})

describe('rendered local unsaved-content backup', () => {
  it('downloads only dirty registered records, retains exact text and revokes the local object URL', async () => {
    vi.useFakeTimers()
    const f = fixture(), form = f.addForm()
    f.addForm('untouched', 'Unchanged record must not be copied')
    act(() => f.cms.dispatch({ type: 'forms:set-active-form-id', value: form.id }))
    form.finalForm.change('title', 'Unsaved <heading> & exact characters')
    f.install(); f.register()
    let downloaded: Blob | undefined
    const revoke = vi.fn(), create = vi.fn((blob: Blob) => { downloaded = blob; return 'blob:owned-local-backup' })
    const OriginalURL = URL
    vi.stubGlobal('URL', class extends OriginalURL { static createObjectURL = create; static revokeObjectURL = revoke })
    const clicked: Array<{ href: string; download: string }> = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) { clicked.push({ href: this.href, download: this.download }) })
    const rendered = warning(f.cms)
    act(() => rendered.backupButton!.click())
    expect(create).toHaveBeenCalledOnce()
    expect(downloaded!.type).toBe('application/json')
    expect(clicked).toEqual([{ href: 'blob:owned-local-backup', download: 'filecompresser-unsaved-draft.json' }])
    vi.useRealTimers()
    const text = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsText(downloaded!) })
    const backup = JSON.parse(text)
    expect(backup).toEqual({ kind: 'UNSAVED_EDITOR_BACKUP_NOT_PUBLICATION', records: [{ path: 'content/posts/owned.json', branch: 'main', values: { title: 'Unsaved <heading> & exact characters' } }] })
    expect(form.finalForm.getState().dirty).toBe(true)
    expect(f.chooseBranch).not.toHaveBeenCalled()
    expect(f.reload).not.toHaveBeenCalled()
    // Backup is an object URL created in this browser, never a CMS write.
    expect(backup.kind).not.toBe('PUBLISHED')
    // Its timeout was installed while fake timers were active; keep exact
    // timer verification in the independent synchronous case below.
  })
  it('cleans up its temporary object URL after the documented delay', () => {
    vi.useFakeTimers()
    const f = fixture(), form = f.addForm(); form.finalForm.change('title', 'Temporary backup'); f.install(); f.register()
    const revoke = vi.fn(), OriginalURL = URL
    vi.stubGlobal('URL', class extends OriginalURL { static createObjectURL = vi.fn(() => 'blob:cleanup'); static revokeObjectURL = revoke })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const rendered = warning(f.cms)
    act(() => rendered.backupButton!.click())
    vi.advanceTimersByTime(999); expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1); expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:cleanup')
  })
})

describe('supported field-panel placement and pending-Save action', () => {
  it('shows branch instructions only at the active Form first text field and preserves the native input', () => {
    const f = fixture({ branch: 'content-review' }); f.addForm(); f.register(); f.install()
    panel(f.cms, 'other')
    expect(host.querySelector('[role="status"]')).toBeNull()
    expect(host.querySelector('input')!.name).toBe('other')
    panel(f.cms, 'title')
    expect(host.querySelector('[role="status"]')!.textContent).toMatch(/Content Review.*Save stores edits immediately/)
    expect(host.querySelector('input')!.name).toBe('title')
  })
  it('places one panel at the image control in the actual active nested image group, rather than the hidden root title', () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    form.updateFields([{ name: 'title', type: 'string', component: 'text' }, { name: 'featuredImage', type: 'object', component: 'group', fields: [{ name: 'src', type: 'image', component: 'image' }, { name: 'alt', type: 'string', component: 'text' }, { name: 'caption', type: 'string', component: 'textarea' }] }])
    form.finalForm.change('featuredImage', { src: '/uploads/owned.png', alt: 'Keep this alt', caption: 'Keep this caption' })
    act(() => f.cms.dispatch({ type: 'forms:set-active-field-name', value: { formId: form.id, fieldName: 'featuredImage' } }))
    expect(firstAuthoringControlPath(form, 'featuredImage')).toBe('featuredImage.src')
    panel(f.cms, ['featuredImage.src', 'featuredImage.alt', 'featuredImage.caption'])
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(host.querySelectorAll('input')).toHaveLength(3)
    expect(host.querySelector('[role="status"]')!.parentElement!.querySelector('input')!.name).toBe('featuredImage.src')
  })
  it('selects a visible scalar-list control and never recurses into a collapsed image group', () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    form.updateFields([{ name: 'published', type: 'boolean', component: 'toggle' }, { name: 'featuredImage', type: 'object', component: 'group', fields: [{ name: 'src', type: 'image', component: 'image' }] }, { name: 'keywords', type: 'string', list: true, component: 'list' }, { name: 'title', type: 'string', component: 'text' }])
    expect(firstAuthoringControlPath(form)).toBe('keywords')
    panel(f.cms, ['keywords', 'title'])
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(host.querySelector('[role="status"]')!.parentElement!.querySelector('input')!.name).toBe('keywords')
  })
  it('resolves object-list indices and the current native template row before choosing its first image or list field', () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    const templates = {
      image: { name: 'image', label: 'Image', fields: [{ name: 'src', type: 'image', component: 'image' }, { name: 'caption', type: 'string', component: 'text' }] },
      links: { name: 'links', label: 'Links', fields: [{ name: 'items', type: 'string', list: true, component: 'list' }, { name: 'title', type: 'string', component: 'text' }] }
    }
    form.updateFields([{ name: 'title', type: 'string', component: 'text' }, { name: 'blocks', type: 'object', list: true, component: 'blocks', templates }])
    form.finalForm.change('blocks', [{ _template: 'image', src: '/uploads/owned.png', caption: 'Image caption' }, { _template: 'links', items: ['One', 'Two'], title: 'Links' }])
    act(() => f.cms.dispatch({ type: 'forms:set-active-field-name', value: { formId: form.id, fieldName: 'blocks.0' } }))
    expect(firstAuthoringControlPath(form, 'blocks[0]')).toBe('blocks.0.src')
    panel(f.cms, ['blocks[0].src', 'blocks[0].caption'])
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(1)
    act(() => f.cms.dispatch({ type: 'forms:set-active-field-name', value: { formId: form.id, fieldName: 'blocks.1' } }))
    expect(firstAuthoringControlPath(form, 'blocks.1')).toBe('blocks.1.items')
    panel(f.cms, ['blocks[1].items', 'blocks[1].title'])
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(host.querySelector('[role="status"]')!.parentElement!.querySelector('input')!.name).toBe('blocks[1].items')
  })
  it('renders the Check saved content action and performs read-only confirmation of the actual active Form pending Save', async () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    const saved = { title: 'Stored despite uncertain response' }
    form.finalForm.change('title', saved.title)
    const request = vi.fn(async (query: string) => {
      if (query.includes('mutation')) throw new Error('Unknown network response after remote storage')
      return { document: { _values: saved, _sys: { path: 'content/posts/owned.json', relativePath: 'owned.json' } } }
    })
    Object.assign(f.cms.api.tina!, { request, schema: { transformPayload: (_collection: string, input: object) => ({ post: input }) } })
    form.onSubmit = async (input: object) => { await f.cms.api.tina!.request('mutation Save { updateDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'owned.json', params: { post: input } } }) }
    f.register(); f.install()
    prepareVerifiedSave({ cms: f.cms, form, collection: { name: 'post', path: 'content/posts' }, values: saved })
    await expect(form.onSubmit(saved, form.finalForm, () => {})).rejects.toMatchObject({ code: 'SAVE_UNCERTAIN' })
    panel(f.cms)
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(row => row.textContent === 'Check saved content')!
    expect(button).toBeDefined()
    expect(host.textContent).toMatch(/current edits are preserved/)
    await act(async () => { button.click(); await Promise.resolve() })
    expect(request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(1)
    expect(request.mock.calls.filter(([query]) => !query.includes('mutation'))).toHaveLength(1)
    expect(host.textContent).toMatch(/earlier Save is now verified in Content Review/)
    expect(form.finalForm.getState().dirty).toBe(true)
  })
})

describe('native nested-group dirty state and retained schema roots', () => {
  it('reproduces native hidden-edit pristine state, then retains existing roots without changing serialized values or permitting a branch switch', () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    form.updateFields([{ name: 'title', type: 'string', component: 'text' }, { name: 'body', type: 'object', list: true, component: 'blocks', fields: [{ name: 'text', type: 'string', component: 'textarea' }] }])
    form.finalForm.initialize({ title: 'Original title', body: [{ text: 'Original paragraph' }] })
    const unmountEditedLeaf = form.finalForm.registerField('body.0.text', () => {}, { value: true, dirty: true })
    form.finalForm.change('body.0.text', 'Keep the unsaved heading')
    expect(form.finalForm.getState().dirty).toBe(true)
    unmountEditedLeaf()
    // The actual Final Form considers only mounted fields. Its hidden body
    // still differs from initialValues even though the native toolbar is clean.
    expect(form.finalForm.getState().dirty).toBe(false)
    expect(hasUnsavedEditorChanges(f.cms)).toBe(true)
    const before = JSON.stringify(form.finalForm.getState().values)
    f.register(); const session = f.install()!
    const register = vi.spyOn(form.finalForm, 'registerField')
    act(() => session.observeForms!())
    expect(form.finalForm.getState().dirty).toBe(true)
    expect(f.cms.flags.get('branch-switcher')).toBe(false)
    expect(JSON.stringify(form.finalForm.getState().values)).toBe(before)
    expect(register).toHaveBeenCalledTimes(2)
    act(() => session.observeForms!()); expect(register).toHaveBeenCalledTimes(2)
    f.setBranch('main')
    expect(switchToContentReview(f.cms)).toBe(false)
    expect(f.chooseBranch).not.toHaveBeenCalled()
    expect(form.finalForm.getState().values.body).toEqual([{ text: 'Keep the unsaved heading' }])
  })
  it('keeps hidden nested edits dirty across group remounts and becomes pristine only after a verified native Save', async () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    form.updateFields([{ name: 'title', type: 'string', component: 'text' }, { name: 'body', type: 'object', list: true, component: 'blocks', fields: [{ name: 'text', type: 'string', component: 'textarea' }] }])
    form.finalForm.initialize({ title: 'Original title', body: [{ text: 'Original paragraph' }, { text: '' }] })
    f.register(); const session = f.install()!; act(() => session.observeForms!())
    const oldGroup = form.finalForm.registerField('body.0.text', () => {}, { value: true, dirty: true })
    form.finalForm.change('body.0.text', 'Previously edited heading')
    oldGroup()
    const newGroup = form.finalForm.registerField('body.1.text', () => {}, { value: true, dirty: true })
    expect(form.finalForm.getState().dirty).toBe(true)
    newGroup()
    expect(form.finalForm.getState().dirty).toBe(true)
    let stored: object = {}
    const request = vi.fn(async (query: string, options?: { variables: { params: { post: object } } }) => {
      if (query.includes('mutation')) { stored = options!.variables.params.post; return { updateDocument: { __typename: 'Post' } } }
      return { document: { _values: stored, _sys: { path: 'content/posts/owned.json', relativePath: 'owned.json' } } }
    })
    Object.assign(f.cms.api.tina!, { request, schema: { transformPayload: (_collection: string, input: object) => ({ post: input }) } })
    const schema = { name: 'post', path: 'content/posts', fields: form.fields }
    form.onSubmit = async input => { await f.cms.api.tina!.request('mutation Save { updateDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'owned.json', params: { post: input } } }) }
    form.beforeSubmit = async input => { prepareVerifiedSave({ cms: f.cms, form, collection: schema, values: input, originalValues: input }); return input }
    const before = JSON.stringify(form.finalForm.getState().values)
    await act(async () => { await form.finalForm.submit() })
    expect(form.finalForm.getState().dirty).toBe(false)
    expect(hasUnsavedEditorChanges(f.cms)).toBe(false)
    expect(f.cms.flags.get('branch-switcher')).toBe(true)
    expect(JSON.stringify(form.finalForm.getState().values)).toBe(before)
    expect(request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(1)
  })
  it('releases the retained root registrations when a Form is removed and preserves its values', () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    form.updateFields([{ name: 'title', type: 'string', component: 'text' }, { name: 'body', type: 'string', component: 'textarea' }])
    form.finalForm.initialize({ title: 'Original title', body: 'Keep this body' })
    f.register(); const session = f.install()!; act(() => session.observeForms!())
    expect(form.finalForm.getRegisteredFields()).toContain('body')
    const before = JSON.stringify(form.finalForm.getState().values)
    act(() => { f.cms.dispatch({ type: 'forms:remove', value: form.id }) })
    act(() => session.observeForms!())
    expect(form.finalForm.getRegisteredFields()).not.toContain('body')
    expect(JSON.stringify(form.finalForm.getState().values)).toBe(before)
    expect(session.forms.size).toBe(0)
  })
})

describe('native React Final Form callback continuity', () => {
  it.each([
    { published: true, archived: false, message: /Saved to Content Review.*not live yet/ },
    { published: false, archived: true, message: /Saved as a draft.*remains unpublished/ },
    { published: true, archived: true, message: /archive change is stored.*not live yet/ },
  ])('shows only verified native Save success without toast rendering (%j)', async ({ published, archived, message }) => {
    const f = verifiedPanelFixture({ published, archived })
    expect(host.textContent).not.toMatch(/Saved (?:as a draft )?to Content Review/)
    act(() => f.form.finalForm.change('title', 'Verified stored title'))
    await act(async () => { await f.form.finalForm.submit() })
    expect(f.request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(1)
    expect(f.request.mock.calls.filter(([query]) => !query.includes('mutation'))).toHaveLength(1)
    expect(f.form.finalForm.getState().dirty).toBe(false)
    expect(host.textContent).toMatch(message)
    act(() => f.form.finalForm.change('title', 'Newer unsaved title C'))
    expect(host.textContent).not.toMatch(/Saved (?:as a draft )?to Content Review/)
    expect(host.textContent).toContain('Download unsaved draft')
  })
  it('does not show success when native authentication returns without a mutation', async () => {
    const f = verifiedPanelFixture(); f.setMode('auth-false')
    act(() => f.form.finalForm.change('title', 'Still unsaved'))
    await act(async () => { await f.form.finalForm.submit() })
    expect(f.request).not.toHaveBeenCalled()
    expect(host.textContent).not.toMatch(/Saved (?:as a draft )?to Content Review/)
    expect(host.querySelector('[role="alert"]')!.textContent).toContain('No content request was submitted')
    expect(f.form.finalForm.getState().values.title).toBe('Still unsaved')
  })
  it('clears old visible success when a subsequent native Save fails', async () => {
    const f = verifiedPanelFixture()
    act(() => f.form.finalForm.change('title', 'First saved title'))
    await act(async () => { await f.form.finalForm.submit() })
    expect(host.textContent).toContain('Saved to Content Review')
    f.setMode('failure')
    act(() => f.form.finalForm.change('title', 'Second unsaved title'))
    await act(async () => { await f.form.finalForm.submit() })
    expect(host.textContent).not.toContain('Saved to Content Review')
    expect(host.querySelector('[role="alert"]')).not.toBeNull()
    expect(f.request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(1)
  })
  it('does not label newer text C saved when it was entered during the confirmed Save B', async () => {
    const f = verifiedPanelFixture(), originalSubmit = f.form.onSubmit
    let release!: () => void, started!: () => void
    const held = new Promise<void>(resolve => { release = resolve }), entered = new Promise<void>(resolve => { started = resolve })
    f.form.onSubmit = async input => { started(); await held; return originalSubmit(input, f.form.finalForm) }
    act(() => f.form.finalForm.change('title', 'Submitted title B'))
    let pending: ReturnType<typeof f.form.finalForm.submit>
    await act(async () => { pending = f.form.finalForm.submit(); await entered })
    act(() => f.form.finalForm.change('title', 'Newer unsaved title C'))
    await act(async () => { release(); await pending })
    expect(f.request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(1)
    expect(f.form.finalForm.getState().values.title).toBe('Newer unsaved title C')
    expect(f.form.finalForm.getState().dirty).toBe(true)
    expect(host.textContent).not.toContain('Saved to Content Review')
    expect(host.textContent).toContain('Download unsaved draft')
  })
  it('shows read-only confirmation without a toast and preserves newer unsaved content', async () => {
    const f = verifiedPanelFixture(); f.setMode('uncertain')
    act(() => f.form.finalForm.change('title', 'Stored title B'))
    await act(async () => { await f.form.finalForm.submit() })
    act(() => f.form.finalForm.change('title', 'Newer unsaved title C'))
    expect(host.querySelector('[role="alert"]')).not.toBeNull()
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(row => row.textContent === 'Check saved content')!
    await act(async () => { button.click(); await Promise.resolve() })
    expect(host.textContent).toContain('Your earlier Save is verified in Content Review')
    expect(host.textContent).toContain('current entered content is preserved and has not been submitted again')
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(host.textContent).not.toContain('An earlier Save needs confirmation')
    expect(host.textContent).not.toContain('Your changes are stored')
    expect(f.form.finalForm.getState().values.title).toBe('Newer unsaved title C')
    expect(f.form.finalForm.getState().dirty).toBe(true)
    expect(f.request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(1)
    expect(f.request.mock.calls.filter(([query]) => !query.includes('mutation'))).toHaveLength(1)
  })
  it('keeps uncertain recovery visible and unsaved content intact when read-only confirmation fails', async () => {
    const f = verifiedPanelFixture(); f.setMode('uncertain')
    act(() => f.form.finalForm.change('title', 'Submitted title B'))
    await act(async () => { await f.form.finalForm.submit() })
    f.setMode('read-mismatch')
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(row => row.textContent === 'Check saved content')!
    await act(async () => { button.click(); await new Promise(resolve => setTimeout(resolve, 1300)) })
    expect(host.textContent).not.toContain('Your earlier Save is verified')
    expect(host.textContent).toContain('does not yet match the pending Save')
    expect(host.textContent).toContain('An earlier Save needs confirmation')
    expect(f.form.finalForm.getState().values.title).toBe('Submitted title B')
    expect(f.form.finalForm.getState().dirty).toBe(true)
    expect(f.request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(1)
  })
  it('shows the public native submit error persistently in the field panel without any toast and clears it after success', async () => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    form.beforeSubmit = async () => { throw new Error('A newer saved record exists. Your entered content remains in this form; download it before reopening.') }
    form.finalForm.change('title', 'Preserved local heading')
    panel(f.cms)
    await act(async () => { await form.finalForm.submit() })
    expect(f.cms.alerts.all).toHaveLength(0)
    expect(host.querySelector('[role="alert"]')!.textContent).toMatch(/Save needs attention.*newer saved record/)
    expect(host.textContent).toContain('Download unsaved draft')
    vi.useFakeTimers(); await act(async () => { vi.advanceTimersByTime(10000) })
    expect(host.querySelector('[role="alert"]')!.textContent).toContain('entered content remains')
    expect(form.finalForm.getState().values.title).toBe('Preserved local heading')
    vi.useRealTimers()
    form.beforeSubmit = async input => input
    act(() => form.finalForm.change('title', 'Checked latest heading'))
    await act(async () => { await form.finalForm.submit() })
    expect(host.querySelector('[role="alert"]')).toBeNull()
  })
  it.each([false, true])('rechecks native preflight after a parent rerender and preserves native error handling (remote conflict: %s)', async conflict => {
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    let saved: object = { title: 'Original title' }
    const request = vi.fn(async (query: string, options?: { variables: { params: { post: object } } }) => {
      if (query.includes('mutation')) { saved = options!.variables.params.post; return { updateDocument: { __typename: 'Post' } } }
      return { document: { _values: saved, _sys: { path: 'content/posts/owned.json', relativePath: 'owned.json' } } }
    })
    Object.assign(f.cms.api.tina!, { request, schema: { transformPayload: (_collection: string, input: object) => ({ post: input }) } })
    form.onSubmit = async input => { await f.cms.api.tina!.request('mutation Save { updateDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'owned.json', params: { post: input } } }) }
    const definition = { name: 'post', path: 'content/posts' }
    const before = vi.fn(async (input: Record<string, unknown>) => {
      assertCmsRecordCurrent({ client: f.cms.api.tina, form, collection: definition, remote: saved, values: input })
      prepareVerifiedSave({ cms: f.cms, form, collection: definition, values: input, originalValues: input }); return input
    })
    form.beforeSubmit = before
    function NativeBridge() { return <ReactFinalForm form={form.finalForm} onSubmit={form.onSubmit}>{() => <span>Native callback bridge</span>}</ReactFinalForm> }
    act(() => root.render(<NativeBridge />))
    act(() => form.finalForm.change('title', 'First saved title'))
    await act(async () => { await form.finalForm.submit() })
    if (conflict) saved = { title: 'Remote title saved by another editor' }
    // Native parents rerender after pristine/active-field/context changes.
    act(() => root.render(<NativeBridge />))
    act(() => form.finalForm.change('title', 'Second saved title'))
    await act(async () => { await form.finalForm.submit() })
    expect(before).toHaveBeenCalledTimes(2)
    expect(request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(conflict ? 1 : 2)
    expect(form.finalForm.getState().dirty).toBe(conflict)
    if (conflict) expect(form.finalForm.getState().submitError).toMatchObject({ code: 'CONFLICT' })
  })
  it('normalizes a staged CDN image on the second native React Save and verifies the exact canonical stored values', async () => {
    vi.stubEnv('NEXT_PUBLIC_TINA_CLIENT_ID', 'owned-project')
    const f = fixture({ branch: 'content-review' }), form = f.addForm()
    type ImageValues = { title: string; featuredImage?: { src: string; alt: string; caption: string } }
    let saved: ImageValues = { title: 'Original title' }
    const fields: Parameters<typeof form.updateFields>[0] = [{ name: 'title', type: 'string', component: 'text' }, { name: 'featuredImage', type: 'object', component: 'group', fields: [{ name: 'src', type: 'image', component: 'image' }, { name: 'alt', type: 'string', component: 'text' }, { name: 'caption', type: 'string', component: 'text' }] }]
    const definition = { name: 'post', path: 'content/posts', fields }
    form.updateFields(definition.fields)
    const request = vi.fn(async (query: string, options?: { variables: { params: { post: ImageValues } } }) => {
      if (query.includes('mutation')) { saved = options!.variables.params.post; return { updateDocument: { __typename: 'Post' } } }
      const projected = saved.featuredImage ? { ...saved, featuredImage: { ...saved.featuredImage, src: 'https://assets.tina.io/owned-project/__staging/content-review/__file/owned.png' } } : saved
      return { document: { _values: projected, _sys: { path: 'content/posts/owned.json', relativePath: 'owned.json' } } }
    })
    Object.assign(f.cms.api.tina!, { request, schema: { transformPayload: (_collection: string, input: object) => ({ post: input }) } })
    form.onSubmit = async input => { await f.cms.api.tina!.request('mutation Save { updateDocument(collection:$collection,relativePath:$relativePath,params:$params){__typename} }', { variables: { collection: 'post', relativePath: 'owned.json', params: { post: input } } }) }
    const before = vi.fn(async (input: Record<string, unknown>) => {
      const normalized = normalizeTinaImageValues(definition, input)
      assertCmsRecordCurrent({ client: f.cms.api.tina, form, collection: definition, remote: saved, values: normalized })
      prepareVerifiedSave({ cms: f.cms, form, collection: definition, values: normalized, originalValues: input }); return normalized
    })
    form.beforeSubmit = before
    function NativeBridge() { return <ReactFinalForm form={form.finalForm} onSubmit={form.onSubmit}>{() => <span>Native callback bridge</span>}</ReactFinalForm> }
    act(() => root.render(<NativeBridge />))
    act(() => form.finalForm.change('title', 'First saved title'))
    await act(async () => { await form.finalForm.submit() })
    act(() => root.render(<NativeBridge />))
    const image = { src: 'https://assets.tina.io/owned-project/__staging/content-review/__file/owned.png', alt: 'Exact alternate text', caption: 'Exact image caption' }
    act(() => form.finalForm.change('featuredImage', image))
    await act(async () => { await form.finalForm.submit() })
    expect(before).toHaveBeenCalledTimes(2)
    expect(request.mock.calls.filter(([query]) => query.includes('mutation'))).toHaveLength(2)
    expect(request.mock.calls.filter(([query]) => !query.includes('mutation'))).toHaveLength(2)
    expect(saved.featuredImage).toEqual({ ...image, src: '/uploads/owned.png' })
    expect(form.finalForm.getState().values.featuredImage).toEqual(saved.featuredImage)
    expect(form.finalForm.getState().submitError).toBeUndefined()
    expect(form.finalForm.getState().dirty).toBe(false)
  })
})
