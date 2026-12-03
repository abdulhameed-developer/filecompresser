import { describe, it, expect, vi } from 'vitest'
import { activeEditorBranch, installAuthoringSession, observeAuthoringForms, editorMediaPending, editorBranchTransitionPending, hasUnsavedEditorChanges } from '../tina/authoring-session.mjs'

function fixture(branch = 'main') {
  let active = branch, dirty = false, submitting = false
  const listeners = new Map<string, Array<(event?: object) => void>>()
  const values = new Map([['branch-switcher', true]])
  const dispatch = (type: string) => { for (const fn of listeners.get(type) || []) fn() }
  const formListeners: Array<() => void> = []
  const form = { path: 'content/posts/owned.json', finalForm: { getState: () => ({ dirty, submitting, values: { title: 'Keep this text' } }), subscribe: (cb: () => void) => { formListeners.push(cb); cb(); return vi.fn() } } }
  const chooseBranch = vi.fn((name: string) => { active = name })
  const cms = { api: { tina: { getBranch: () => active } }, state: { forms: [{ tinaForm: form }] }, screens: { find: () => ({ chooseBranch }) }, flags: { get: (name: string) => values.get(name), set: vi.fn((name: string, value: boolean) => values.set(name, value)) }, alerts: { warn: vi.fn(() => vi.fn()) }, events: { subscribe: (types: string | string[], fn: () => void) => { for (const type of Array.isArray(types) ? types : [types]) listeners.set(type, [...listeners.get(type) || [], fn]); return vi.fn() } } }
  return { cms, chooseBranch, form, dispatch, setDirty: (value: boolean) => { dirty = value; for (const fn of formListeners) fn() }, setSubmitting: (value: boolean) => { submitting = value; for (const fn of formListeners) fn() } }
}

describe('supported authoring branch initialization and unsaved-value protection', () => {
  it('migrates a persisted main selection with the public native setter, once only', () => {
    const f = fixture(); const session = installAuthoringSession(f.cms)
    expect(f.chooseBranch).toHaveBeenCalledExactlyOnceWith('content-review')
    expect(activeEditorBranch(f.cms)).toBe('content-review')
    expect(installAuthoringSession(f.cms)).toBe(session)
    expect(f.chooseBranch).toHaveBeenCalledTimes(1)
  })
  it('does not rewrite an already correct branch selection', () => {
    const f = fixture('content-review'); installAuthoringSession(f.cms)
    expect(f.chooseBranch).not.toHaveBeenCalled()
  })
  it('preserves an already dirty main form instead of silently switching', () => {
    const f = fixture(); f.setDirty(true); installAuthoringSession(f.cms)
    expect(f.chooseBranch).not.toHaveBeenCalled()
    expect(f.form.finalForm.getState().values.title).toBe('Keep this text')
    expect(f.cms.alerts.warn).toHaveBeenCalled()
  })
  it('hides native branch switches only while edits or Save are in flight and retains the form', () => {
    const f = fixture('content-review'); observeAuthoringForms(f.cms)
    f.setDirty(true); expect(f.cms.flags.get('branch-switcher')).toBe(false)
    expect(hasUnsavedEditorChanges(f.cms)).toBe(true)
    f.setDirty(false); expect(f.cms.flags.get('branch-switcher')).toBe(true)
    f.setSubmitting(true); expect(f.cms.flags.get('branch-switcher')).toBe(false)
    f.setSubmitting(false); expect(f.cms.flags.get('branch-switcher')).toBe(true)
    expect(f.form.finalForm.getState().values.title).toBe('Keep this text')
  })
  it('does not dispatch unchanged flags on every field render', () => {
    const f = fixture('content-review'); observeAuthoringForms(f.cms); observeAuthoringForms(f.cms)
    expect(f.cms.flags.set).not.toHaveBeenCalled()
  })
  it('holds branch selection for the entire native media upload lifecycle', () => {
    const f = fixture('content-review'); installAuthoringSession(f.cms)
    f.dispatch('media:upload:start'); expect(editorMediaPending(f.cms)).toBe(true)
    expect(f.cms.flags.get('branch-switcher')).toBe(false)
    f.dispatch('media:upload:failure'); expect(editorMediaPending(f.cms)).toBe(false)
    expect(f.cms.flags.get('branch-switcher')).toBe(true)
  })
  it('does not change local filesystem editing or accept a missing branch identity', () => {
    const f = fixture(); Object.assign(f.cms.api.tina, { isLocalMode: true })
    expect(installAuthoringSession(f.cms)).toBeNull()
    expect(activeEditorBranch(f.cms)).toBe('LOCAL_FILESYSTEM')
    expect(activeEditorBranch({ api: { tina: {} } })).toBeNull()
    expect(editorBranchTransitionPending(f.cms)).toBe(false)
  })
})
