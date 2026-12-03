import { stableSaveJson } from './save-lifecycle.mjs'

export const AUTHORING_BRANCH = 'content-review'
const sessions = new WeakMap()

export function activeEditorBranch(cms) {
  const client = cms?.api?.tina
  if (client?.isLocalMode === true) return 'LOCAL_FILESYSTEM'
  try {
    const branch = decodeURIComponent(client?.getBranch?.())
    return branch && branch !== 'undefined' && !/[\u0000-\u0020\u007f]/.test(branch) ? branch : null
  } catch { return null }
}

export class AuthoringBranchError extends Error {
  constructor(branch) {
    super(branch === 'main'
      ? "You're viewing the live production branch (main). To safely edit website content, switch to Content Review (content-review). Your changes will be saved immediately and considered in the next validated publishing batch. No live edit was submitted."
      : 'This branch is for viewing or publishing. Switch to Content Review (content-review) to edit website content. Your entered content has not been submitted.')
    this.code = 'AUTHORING_BRANCH_REQUIRED'
  }
}

const registeredForms = cms => (cms?.state?.forms || []).map(row => row.tinaForm).filter(Boolean)
const sameValue = (left, right) => {
  if (left === right) return true
  try { return stableSaveJson(left) === stableSaveJson(right) } catch { return false }
}
const formValuesDirty = state => state?.dirty === true || state?.values !== undefined && state?.initialValues !== undefined && !sameValue(state.values, state.initialValues)
export function hasUnsavedEditorChanges(cms) {
  return registeredForms(cms).some(form => {
    const state = form.finalForm?.getState?.()
    return formValuesDirty(state) || state?.submitting === true
  })
}
export const editorMediaPending = cms => (sessions.get(cms)?.uploads || 0) > 0

export function downloadUnsavedDraft(cms) {
  const records = registeredForms(cms).filter(form => formValuesDirty(form.finalForm?.getState?.())).map(form => ({ path: form.path || form.id, branch: activeEditorBranch(cms), values: form.finalForm.getState().values }))
  const url = URL.createObjectURL(new Blob([JSON.stringify({ kind: 'UNSAVED_EDITOR_BACKUP_NOT_PUBLICATION', records }, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = 'filecompresser-unsaved-draft.json'; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function showAuthoringWarning(cms, message) {
  if (!cms?.alerts?.warn) return
  const session = sessions.get(cms)
  session?.dismissWarning?.()
  const dirty = hasUnsavedEditorChanges(cms)
  const text = (message || new AuthoringBranchError(activeEditorBranch(cms)).message)
    + (dirty ? ' Your unsaved text remains in this form. Download a local backup from the branch panel before resetting or switching.' : ' Use Switch to Content Review in the branch panel above the first text field.')
  // Native non-error alerts accept plain text. Actions belong to the supported
  // field panel; component-valued warnings are stringified by Tina's renderer.
  const dismiss = cms.alerts.warn(text, 0)
  if (session) session.dismissWarning = dismiss
}

export function switchToContentReview(cms) {
  const session = sessions.get(cms)
  if (!session?.switchToAuthoring) { showAuthoringWarning(cms); return false }
  return session.switchToAuthoring()
}

/** Use the installed, public BranchSwitcherPlugin.chooseBranch callback. It
 * updates Tina's context, client and persisted choice together. No storage-key
 * writes, DOM patch, production environment override or vendor fork. */
export function installAuthoringSession(cms, { reload = () => window.location.reload(), schedule = callback => setTimeout(callback, 0) } = {}) {
  if (!cms || cms.api?.tina?.isLocalMode === true) return null
  if (sessions.has(cms)) return sessions.get(cms)
  const session = { initialized: false, uploads: 0, forms: new Map(), dismissWarning: null, switchToAuthoring: null, transitioning: false }
  sessions.set(cms, session)
  const refresh = () => {
    const allowed = !hasUnsavedEditorChanges(cms) && !editorMediaPending(cms)
    if (cms.flags.get('branch-switcher') !== allowed) cms.flags.set('branch-switcher', allowed)
  }
  const wire = () => {
    const plugin = cms.screens?.find?.('Select Branch')
    if (!plugin || typeof plugin.chooseBranch !== 'function') return
    session.switchToAuthoring = () => {
      if (hasUnsavedEditorChanges(cms) || editorMediaPending(cms)) { showAuthoringWarning(cms); return false }
      if (activeEditorBranch(cms) === AUTHORING_BRANCH && !session.transitioning) return true
      session.transitioning = true
      if (activeEditorBranch(cms) !== AUTHORING_BRANCH) plugin.chooseBranch(AUTHORING_BRANCH)
      session.dismissWarning?.()
      // The installed document fetcher does not refetch when only the branch
      // context changes. Follow the native switcher's reload behavior after
      // its supported setter persists the new choice, before editing resumes.
      if (typeof window !== 'undefined') schedule(() => {
        if (!hasUnsavedEditorChanges(cms) && !editorMediaPending(cms) && activeEditorBranch(cms) === AUTHORING_BRANCH) reload()
        else showAuthoringWarning(cms, 'The branch change is waiting. Preserve any entered text, then reopen the editor to load the confirmed Content Review record. No content was submitted.')
      })
      return true
    }
    if (!session.initialized) {
      session.initialized = true
      if (activeEditorBranch(cms) !== AUTHORING_BRANCH) session.switchToAuthoring()
    }
  }
  cms.events.subscribe('plugin:add:screen', wire)
  cms.events.subscribe('media:upload:start', () => { session.uploads++; refresh() })
  const finish = () => { session.uploads = Math.max(0, session.uploads - 1); refresh() }
  cms.events.subscribe(['media:upload:success', 'media:upload:failure'], finish)
  session.observeForms = () => {
    const current = new Set(registeredForms(cms))
    for (const [form, observation] of session.forms) if (!current.has(form)) {
      observation.unsubscribe?.()
      for (const unregister of observation.fields.values()) unregister()
      session.forms.delete(form)
    }
    for (const form of current) if (form.finalForm?.subscribe) {
      let observation = session.forms.get(form)
      if (!observation) { observation = { fields: new Map(), unsubscribe: null }; session.forms.set(form, observation) }
      // Native groups unmount their leaf fields. Retain only existing schema
      // roots so Final Form's own toolbar still sees edits in hidden groups.
      // No initial/default values, validators or serialized fields are added.
      for (const field of form.fields || []) if (typeof field.name === 'string' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(field.name) && !observation.fields.has(field.name) && form.finalForm.registerField) {
        observation.fields.set(field.name, form.finalForm.registerField(field.name, () => {}, {}, { isEqual: sameValue }))
      }
      if (!observation.unsubscribe) observation.unsubscribe = form.finalForm.subscribe(refresh, { dirty: true, submitting: true, values: true, initialValues: true })
    }
    refresh()
  }
  wire()
  return session
}

export function observeAuthoringForms(cms) { installAuthoringSession(cms)?.observeForms?.() }
export function editorBranchTransitionPending(cms) { return sessions.get(cms)?.transitioning === true }
