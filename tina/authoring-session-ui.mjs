import { createElement, useEffect } from 'react'
import { useCMS } from 'tinacms'
import { getSaveStatus, confirmPendingSave } from './save-lifecycle.mjs'
import { activeEditorBranch, observeAuthoringForms, AUTHORING_BRANCH, switchToContentReview, downloadUnsavedDraft, hasUnsavedEditorChanges, editorMediaPending, editorBranchTransitionPending } from './authoring-session.mjs'

function firstTextPath(fields, prefix = '') {
  for (const field of fields || []) {
    const name = prefix + field.name
    if (field.type === 'string' && !field.list && !field.options) return name
    if (field.type === 'object' && field.fields) {
      const nested = firstTextPath(field.fields, `${name}${field.list ? '.0' : ''}.`)
      if (nested) return nested
    }
  }
}

/** A supported field-plugin wrapper observes the real Final Form instances.
 * Dirty/uploading forms hide both native branch controls until edits are safe. */
export function authoringSessionFieldPlugin(plugin) {
  const Field = plugin.Component
  function AuthoringSessionField(props) {
    const cms = useCMS()
    useEffect(() => { observeAuthoringForms(cms) })
    const form = cms.state.forms.find(row => row.tinaForm.id === cms.state.activeFormId)?.tinaForm
    const name = props.input?.name?.replace(/\[(\d+)\]/g, '.$1')
    const first = name && name === firstTextPath(form?.fields)
    const branch = activeEditorBranch(cms)
    const dirty = hasUnsavedEditorChanges(cms)
    const transitioning = editorBranchTransitionPending(cms)
    const save = getSaveStatus(form)
    return createElement('div', null,
      first && createElement('div', { role: 'status', style: { marginBottom: 16, padding: '12px 14px', border: '1px solid #cbd5c8', borderRadius: 8, color: '#203e34', background: '#f3f7f0', fontSize: 14, lineHeight: 1.5 } },
        createElement('strong', null, transitioning ? 'Content Review · reload pending' : branch === AUTHORING_BRANCH ? 'Content Review' : branch === 'main' ? 'Live production · viewing only' : 'Viewing branch'),
        createElement('span', { style: { marginLeft: 8 } }, branch || 'Branch not confirmed'),
        createElement('p', { style: { margin: '4px 0 0' } }, transitioning ? 'The authoring branch is selected, but this record must reload before Save. Preserve any unsaved text first.' : branch === AUTHORING_BRANCH ? 'Save stores edits immediately. Eligible changes go live after a validated publishing batch; drafts stay unpublished.' : 'Choose Content Review before editing. Preserve unsaved text before switching branches.'),
        (branch !== AUTHORING_BRANCH || transitioning) && createElement('button', { type: 'button', disabled: dirty || editorMediaPending(cms), onClick: () => switchToContentReview(cms), style: { minHeight: 44, padding: '8px 0', textDecoration: 'underline' } }, transitioning ? 'Load Content Review' : 'Switch to Content Review'),
        (branch !== AUTHORING_BRANCH || transitioning) && dirty && createElement('button', { type: 'button', onClick: () => downloadUnsavedDraft(cms), style: { minHeight: 44, padding: '8px 12px', textDecoration: 'underline' } }, 'Download unsaved draft'),
        save.pending && createElement('div', null, createElement('p', null, 'An earlier Save needs confirmation. Your current edits are preserved.'), createElement('button', { type: 'button', onClick: () => confirmPendingSave({ cms, form }).catch(() => {}), style: { minHeight: 44, textDecoration: 'underline' } }, 'Check saved content'))),
      createElement(Field, props))
  }
  return { ...plugin, Component: AuthoringSessionField }
}
