import { createElement, useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { useCMS } from 'tinacms'
import { getSaveStatus, confirmPendingSave, confirmedSaveMessage } from './save-lifecycle.mjs'
import { activeEditorBranch, observeAuthoringForms, AUTHORING_BRANCH, switchToContentReview, downloadUnsavedDraft, hasUnsavedEditorChanges, editorMediaPending, editorBranchTransitionPending } from './authoring-session.mjs'

const normalizedPath = name => typeof name === 'string' ? name.replace(/\[(\d+)\]/g, '.$1') : ''
const wrappedControl = field => {
  if (typeof field.component === 'string') return ['text', 'textarea', 'image', 'list'].includes(field.component)
  if (field.component || field.ui?.component) return false
  return field.type === 'image' || field.type === 'string' && !field.options
}

/** Use the same supported group resolver as Tina's FormBuilder. It reads the
 * current Final Form values to resolve object-list indices and _template rows,
 * and supplies the full paths actually rendered in that visible group. Never
 * recurse into a collapsed group to choose an invisible control. */
export function firstAuthoringControlPath(form, activeFieldName = '') {
  if (!form) return null
  let group
  try { group = typeof form.getActiveField === 'function' ? form.getActiveField(normalizedPath(activeFieldName)) : activeFieldName ? null : form }
  catch { return null }
  const first = group?.fields?.find(wrappedControl)
  return first ? normalizedPath(first.name) : null
}

/** A supported field-plugin wrapper observes the real Final Form instances.
 * Dirty/uploading forms hide both native branch controls until edits are safe. */
export function authoringSessionFieldPlugin(plugin) {
  const Field = plugin.Component
  function AuthoringSessionField(props) {
    const cms = useCMS()
    useEffect(() => { observeAuthoringForms(cms) })
    const active = cms.state.forms.find(row => row.tinaForm.id === cms.state.activeFormId)
    const form = active?.tinaForm
    const submitError = useSyncExternalStore(
      useCallback(notify => form?.finalForm?.subscribe ? form.finalForm.subscribe(notify, { submitError: true }) : () => {}, [form]),
      useCallback(() => form?.finalForm?.getState?.().submitError, [form]),
      () => undefined)
    const submission = useSyncExternalStore(
      useCallback(notify => form?.finalForm?.subscribe ? form.finalForm.subscribe(notify, { submitSucceeded: true, submitting: true, submitError: true, dirty: true }) : () => {}, [form]),
      useCallback(() => {
        const state = form?.finalForm?.getState?.()
        return state?.submitting ? 'SUBMITTING' : state?.submitError ? 'FAILED' : state?.dirty ? 'DIRTY' : state?.submitSucceeded ? 'SUCCEEDED' : 'IDLE'
      }, [form]),
      () => 'IDLE')
    const [check, setCheck] = useState(null)
    const errorMessage = typeof submitError === 'string' ? submitError : typeof submitError?.message === 'string' ? submitError.message : submitError ? 'Save did not complete. Your current edits remain in this form; preserve them before reopening the saved record.' : null
    const name = normalizedPath(props.input?.name)
    const first = name && name === firstAuthoringControlPath(form, active?.activeFieldName)
    const branch = activeEditorBranch(cms)
    const dirty = hasUnsavedEditorChanges(cms)
    const transitioning = editorBranchTransitionPending(cms)
    const save = getSaveStatus(form)
    const currentCheck = check?.form === form ? check : null
    const recoveredError = currentCheck?.status === 'CONFIRMED' && currentCheck.error === submitError && save.status === 'CONFIRMED_PENDING_FORM'
    const checkSaved = async () => {
      setCheck({ form, status: 'CHECKING', error: submitError })
      try { const result = await confirmPendingSave({ cms, form }); setCheck({ form, status: result.status, error: submitError }) }
      catch (error) { setCheck({ form, status: 'FAILED', error: submitError, message: error.message }) }
    }
    return createElement('div', { style: { width: '100%', maxWidth: '100%', minWidth: 0, whiteSpace: 'normal' } },
      first && createElement('div', { role: 'status', style: { marginBottom: 16, padding: '12px 14px', border: '1px solid #cbd5c8', borderRadius: 8, color: '#203e34', background: '#f3f7f0', fontSize: 14, lineHeight: 1.5 } },
        createElement('strong', null, transitioning ? 'Content Review · reload pending' : branch === AUTHORING_BRANCH ? 'Content Review' : branch === 'main' ? 'Live production · viewing only' : 'Viewing branch'),
        createElement('span', { style: { marginLeft: 8 } }, branch || 'Branch not confirmed'),
        createElement('p', { style: { margin: '4px 0 0' } }, transitioning ? 'The authoring branch is selected, but this record must reload before Save. Preserve any unsaved text first.' : branch === AUTHORING_BRANCH ? 'Save stores edits immediately. Eligible changes go live after a validated publishing batch; drafts stay unpublished.' : 'Choose Content Review before editing. Preserve unsaved text before switching branches.'),
        (branch !== AUTHORING_BRANCH || transitioning) && createElement('button', { type: 'button', disabled: dirty || editorMediaPending(cms), onClick: () => switchToContentReview(cms), style: { minHeight: 44, padding: '8px 0', textDecoration: 'underline' } }, transitioning ? 'Load Content Review' : 'Switch to Content Review'),
        dirty && createElement('button', { type: 'button', onClick: () => downloadUnsavedDraft(cms), style: { minHeight: 44, padding: '8px 12px', textDecoration: 'underline' } }, 'Download unsaved draft'),
        submission === 'SUCCEEDED' && !dirty && !transitioning && branch === AUTHORING_BRANCH && save.status === 'CONFIRMED' && createElement('p', { style: { margin: '8px 0 0', fontWeight: 500 } }, confirmedSaveMessage(form.finalForm.getState().values)),
        errorMessage && !recoveredError && createElement('div', { role: 'alert', style: { marginTop: 8, padding: 10, border: '1px solid #d9b96c', borderRadius: 6, color: '#563c12', background: '#fff9e7' } }, createElement('strong', null, 'Save needs attention'), createElement('p', { style: { margin: '4px 0 0' } }, errorMessage)),
        save.pending && createElement('div', null,
          createElement('p', null, currentCheck?.status === 'CHECKING' ? 'Checking the saved record. Your current edits are preserved.' : save.status === 'CONFIRMED_PENDING_FORM' && currentCheck?.status !== 'FAILED' ? 'Your earlier Save is verified in Content Review. Your current entered content is preserved and has not been submitted again. Preserve an unsaved draft, then open the saved record to continue editing.' : 'An earlier Save needs confirmation. Your current edits are preserved.'),
          currentCheck?.status === 'FAILED' && createElement('p', { role: 'alert' }, currentCheck.message),
          createElement('button', { type: 'button', disabled: currentCheck?.status === 'CHECKING', onClick: checkSaved, style: { minHeight: 44, textDecoration: 'underline' } }, currentCheck?.status === 'CHECKING' ? 'Checking saved content…' : 'Check saved content'))),
      createElement(Field, props))
  }
  return { ...plugin, Component: AuthoringSessionField }
}
