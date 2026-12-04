import { normalizeTinaImageValues } from './media-paths.mjs'
const forms = new WeakMap()
const clients = new WeakMap()
const REVIEW = 'content-review'
const READBACK = `query VerifyEditorSave($collection: String!, $relativePath: String!) {
  document(collection: $collection, relativePath: $relativePath) {
    ... on Document { _values _sys { path relativePath } }
  }
}`
const defaults = { timeoutMs: 12000, mutationTimeoutMs: 30000, attempts: 4, delayMs: 400 }

export class CmsSaveError extends Error {
  constructor(code, message) { super(message); this.name = 'CmsSaveError'; this.code = code }
}
const branch = client => { try { return decodeURIComponent(client.getBranch()) } catch { return null } }
const fail = (code, message) => { throw new CmsSaveError(code, message) }
const assertBranch = client => {
  if (branch(client) !== REVIEW) fail('AUTHORING_BRANCH_REQUIRED', 'Switch to Content Review before saving. Your entered content remains in this form; no production edit is allowed.')
}
const relative = value => typeof value === 'string' ? value.replace(/^\/+/, '') : ''
const safePath = value => value && !value.split('/').some(part => !part || part === '..' || part === '.') && !/[\\\u0000-\u001f\u007f]/.test(value)

/** JSON wire equality: key order is irrelevant; null, empty groups, array order
 * and scalar types are not. Undefined object members alone are omitted. */
export function stableSaveJson(value) {
  return JSON.stringify(value, (_key, item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
    return item
  })
}

export function classifySaveError(error, attempted = false) {
  if (error instanceof CmsSaveError) return error
  const status = Number(error?.status ?? error?.response?.status)
  const message = String(error?.message || '')
  if (status === 401 || status === 403 || /session.expired|unauthenticated|not.authenticated|unauthorized|forbidden/i.test(message)) return new CmsSaveError('AUTHENTICATION', 'Your editor session could not authorize Save. Your edits remain in this form. Sign in again, then check saved content before retrying if a request was already sent.')
  if (status === 409 || /conflict|already.exists/i.test(message)) return new CmsSaveError('CONFLICT', 'The record changed or its filename is already in use. Your edits remain in this form. Compare the saved record before trying again.')
  if (status === 429 || /rate.limit/i.test(message)) return new CmsSaveError('RATE_LIMIT', 'The content service is temporarily limiting requests. Your edits remain in this form. Wait, then check saved content before another Save.')
  if (status >= 500) return new CmsSaveError('SERVER', 'The content service could not confirm Save. Your edits remain in this form. Check saved content before another Save; nothing is claimed as published.')
  return new CmsSaveError(attempted ? 'SAVE_UNCERTAIN' : 'SAVE_FAILED', attempted
    ? 'Save could not be confirmed. Your edits remain in this form. Check saved content before another Save to avoid sending the same edit twice. Nothing is claimed as published.'
    : 'No content Save was confirmed. Your edits remain in this form. Check your connection and editor sign-in before trying again.')
}

async function bounded(promise, milliseconds) {
  let timer
  try {
    return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new CmsSaveError('SAVE_UNCERTAIN', 'The content service has not confirmed Save yet. Your edits remain in this form. Check saved content before another Save.')), Math.max(1, milliseconds)) })])
  } finally { clearTimeout(timer) }
}

async function readback(state, operation) {
  assertBranch(state.client)
  const deadline = Date.now() + state.options.timeoutMs
  for (let attempt = 0; attempt < state.options.attempts; attempt++) {
    try {
      const result = await bounded(state.scope.originalRequest(READBACK, { variables: { collection: operation.collection, relativePath: operation.relativePath } }), deadline - Date.now())
      assertBranch(state.client)
      const saved = result?.document
      const expectedPath = `${state.collection.path}/${operation.relativePath}`.replace(/\/+/g, '/')
      if (saved?._values && relative(saved._sys?.relativePath) === operation.relativePath && relative(saved._sys?.path) === relative(expectedPath)) {
        // Tina projects this project's Git-backed image paths through its CDN.
        // Compare the same schema-scoped canonical representation as Save;
        // foreign origins, different assets and all non-image values stay exact.
        const actual = state.client.schema.transformPayload(state.collection.name, normalizeTinaImageValues(state.collection, saved._values))
        if (stableSaveJson(actual) === operation.paramsJson) { operation.confirmed = true; return true }
      }
    } catch (error) {
      if (error?.code === 'AUTHORING_BRANCH_REQUIRED') throw error
      operation.readError = error
    }
    if (attempt + 1 < state.options.attempts && Date.now() + state.options.delayMs < deadline) await new Promise(resolve => setTimeout(resolve, state.options.delayMs))
    if (Date.now() >= deadline) break
  }
  return false
}

function installClient(client) {
  if (clients.has(client)) return clients.get(client)
  const scope = { originalRequest: client.request.bind(client), active: null }
  client.request = async function verifiedEditorRequest(query, options, ...rest) {
    const text = typeof query === 'string' ? query.replace(/#[^\n]*/g, '') : ''
    const kind = /\bmutation\b/.test(text) && text.match(/\b(updateDocument|createDocument)\s*\(/)?.[1]
    const state = scope.active
    if (!state || !kind) return scope.originalRequest(query, options, ...rest)
    assertBranch(client)
    const variables = options?.variables
    const relativePath = relative(variables?.relativePath)
    if (state.operation) fail('DUPLICATE_SAVE', 'This Save already sent one content request. Your edits remain in this form; a second request was blocked.')
    if (variables?.collection !== state.collection.name || !safePath(relativePath) || !variables.params || typeof variables.params !== 'object') fail('SAVE_IDENTITY', 'The editor could not confirm the record being saved. Your edits remain in this form. Reopen the record before retrying.')
    const formPath = relative(state.form.path)
    if (formPath?.startsWith(`${state.collection.path}/`) && formPath !== `${state.collection.path}/${relativePath}`) fail('SAVE_IDENTITY', 'The editor selected a different record for Save. Your edits remain in this form; no request was sent.')
    const operation = { kind, collection: variables.collection, relativePath, paramsJson: stableSaveJson(variables.params), intentJson: state.intentJson, attempted: true, confirmed: false }
    state.operation = operation
    let response
    try {
      response = await bounded(scope.originalRequest(query, options, ...rest), state.options.mutationTimeoutMs)
    } catch (error) {
      operation.error = error
      // A rejected mutation can already have committed remotely. Never resend.
      state.pending = operation
      throw error
    }
    if (!await readback(state, operation)) {
      state.pending = operation
      fail('SAVE_UNCERTAIN', 'The content service accepted the request, but the saved values could not yet be verified. Your edits remain in this form. Check saved content before another Save; nothing is claimed as published.')
    }
    assertBranch(client)
    return response
  }
  clients.set(client, scope)
  return scope
}

export function confirmedSaveMessage(values) {
  if (values?.published === false) return 'Saved as a draft to Content Review. The draft is stored and remains unpublished.'
  if (values?.archived === true) return 'Saved to Content Review. The archive change is stored and awaits the next validated publishing batch; it is not live yet.'
  return 'Saved to Content Review. Your changes are stored and will be considered in the next validated publishing batch; they are not live yet.'
}

/** Native Tina initializes its ORIGINAL pre-hook snapshot before Final Form
 * ends submitting. Finalize through the public subscription/API afterwards,
 * using the verified canonical snapshot as the new baseline. Capture newer
 * edits first, including a change back to the old initial value (which ordinary
 * keepDirtyOnReinitialize cannot distinguish). No timer or method patch. */
function finalizeConfirmedForm(state, submitted) {
  const api = state.form.finalForm
  if (!api?.getState || !api.subscribe || !api.batch || !api.initialize || !api.change || !api.setConfig || api.getState().submitting !== true) return
  const canonical = normalizeTinaImageValues(state.collection, submitted)
  let latest = api.getState().values
  try { latest = normalizeTinaImageValues(state.collection, latest) } catch { /* Preserve invalid newer input too; the next Save must validate it. */ }
  const changes = Object.keys({ ...canonical, ...latest }).filter(key => stableSaveJson(canonical?.[key]) !== stableSaveJson(latest?.[key])).map(key => [key, latest?.[key]])
  state.finalizeUnsubscribe?.()
  let armed = false
  const unsubscribe = api.subscribe(({ submitting }) => {
    if (!armed || submitting !== false) return
    state.finalizeUnsubscribe?.()
    state.finalizeUnsubscribe = null
    // The native completion notification is synchronous. No new browser input
    // can arrive between the capture above and this finalization callback.
    api.batch(() => {
      api.setConfig('keepDirtyOnReinitialize', false)
      try {
        api.initialize(canonical)
        for (const [key, value] of changes) api.change(key, value)
      } finally { api.setConfig('keepDirtyOnReinitialize', true) }
    })
  }, { submitting: true })
  state.finalizeUnsubscribe = unsubscribe
  armed = true
}

function showFailure(state, error) {
  state.dismissWarning?.()
  // Installed Tina's non-error alert renderer treats messages as strings.
  // Action controls belong in the supported editor field/banner component.
  state.dismissWarning = state.cms.alerts?.warn?.(error.message, 0)
}

/** Install on the public Form.onSubmit capability from the collection's
 * beforeSubmit hook. Local filesystem editing deliberately keeps Tina's path.
 * No mutation, auth endpoint, vendor implementation or console is replaced. */
export function prepareVerifiedSave({ cms, form, collection, values, originalValues = /** @type {object | undefined} */ (undefined) }, options = {}) {
  const client = cms?.api?.tina
  if (!cms || !form || typeof form.onSubmit !== 'function') return { status: 'NO_RUNTIME_FORM' }
  if (client?.isLocalMode === true) return { status: 'LOCAL_FILESYSTEM' }
  if (!client || typeof client.request !== 'function' || typeof client.schema?.transformPayload !== 'function') fail('SAVE_UNAVAILABLE', 'The editor cannot verify content saves. Your edits remain in this form. Reload and sign in before saving.')
  assertBranch(client)
  // Async publication checks can outlive another keystroke. Native Tina next
  // applies its returned overrides, so stop BEFORE it can overwrite newer text.
  // Compare the original raw snapshot, never a deliberately normalized override.
  if (originalValues !== undefined && typeof form.finalForm?.getState === 'function' && stableSaveJson(form.finalForm.getState().values) !== stableSaveJson(originalValues)) fail('FORM_CHANGED_DURING_CHECKS', 'Your content changed while Save was being checked. Your latest edits remain in this form; no content request was submitted. Save again once the checks finish.')
  // Native Tina initializes its submitted snapshot after awaiting onSubmit.
  // Final Form's supported option preserves text entered during that await;
  // unchanged submitted fields still become pristine against the new snapshot.
  form.finalForm?.setConfig?.('keepDirtyOnReinitialize', true)
  let state = forms.get(form)
  if (!state) {
    // The pinned Tina Form declares handleSubmit private. This compatibility
    // bridge re-enters its native preflight after React adopts onSubmit;
    // installed Form/React regressions must pass before any SDK upgrade.
    state = { cms, form, collection, client, scope: installClient(client), originalSubmit: form.onSubmit, nativeHandleSubmit: typeof form.handleSubmit === 'function' ? form.handleSubmit.bind(form) : null, options: { ...defaults, ...options }, pending: null, operation: null, flight: null, entryFlight: null, prepared: false, status: 'READY' }
    forms.set(form, state)
    form.onSubmit = function verifiedSubmit(...args) {
      if (state.flight) return state.flight
      // React Final Form can adopt this public callback after a parent render,
      // replacing the initially configured native handleSubmit. Re-enter that
      // unchanged native handler unless this submission JUST passed its hook;
      // it supplies validation, overrides and FORM_ERROR behavior itself.
      const ready = state.prepared && state.prepared === stableSaveJson(client.schema.transformPayload(collection.name, normalizeTinaImageValues(collection, args[0])))
      if (!ready && state.nativeHandleSubmit) {
        if (!state.entryFlight) state.entryFlight = Promise.resolve().then(() => state.nativeHandleSubmit(...args)).finally(() => { state.entryFlight = null })
        return state.entryFlight
      }
      state.prepared = false
      // Schedule the body after assigning flight, so two same-tick calls cannot
      // both enter the native callback before its first await.
      state.flight = Promise.resolve().then(async () => {
        assertBranch(client)
        if (state.scope.active) fail('SAVE_BUSY', 'Another content Save is being verified. Your edits remain in this form. Wait for that Save to finish.')
        if (state.pending) {
          if (relative(form.path) !== relative(`${state.collection.path}/${state.pending.relativePath}`)) fail('SAVE_IDENTITY', 'Your earlier Save belongs to a different filename. Your newly entered content and filename remain in this form; no new content request was sent. Download an unsaved draft, reopen the original saved record, then start a separate new record if needed.')
          if (!state.pending.confirmed || state.pending.intentJson !== state.intentJson) fail('SAVE_UNCERTAIN', 'An earlier Save still needs confirmation. Your entered content remains in this form. Check saved content before another Save.')
          state.pending = null
          state.status = 'CONFIRMED'
          finalizeConfirmedForm(state, args[0])
          cms.alerts?.success?.(confirmedSaveMessage(args[0]))
          return
        }
        state.operation = null
        state.scope.active = state
        state.status = 'SAVING'
        const alerts = cms.alerts
        const success = alerts?.success, error = alerts?.error
        const suppressSuccess = function(message, ...tail) { return /^Document (updated|created)!$/.test(String(message)) ? () => {} : success?.call(this, message, ...tail) }
        const suppressError = function(message, options) { return options?.title === 'Save Failed' ? () => {} : error?.call(this, message, options) }
        if (alerts) { alerts.success = suppressSuccess; alerts.error = suppressError }
        try {
          const response = await state.originalSubmit.apply(form, args)
          if (!state.operation?.attempted) fail('SAVE_NOT_SUBMITTED', 'No content request was submitted. Your edits remain in this form. Sign in again before saving; no Save or publication has been confirmed.')
          assertBranch(client)
          if (!state.operation.confirmed) fail('SAVE_UNCERTAIN', 'Save could not be verified. Your edits remain in this form. Check saved content before another Save.')
          state.status = 'CONFIRMED'
          state.dismissWarning?.()
          finalizeConfirmedForm(state, args[0])
          success?.call(alerts, confirmedSaveMessage(args[0]))
          return response
        } catch (caught) {
          // Tina can fail while updating its optional search index AFTER the
          // content write. A verified stored record is still a successful Save;
          // do not invite another write to repair an unrelated editor refresh.
          if (state.operation?.confirmed && branch(client) === REVIEW) {
            state.status = 'CONFIRMED'
            state.dismissWarning?.()
            finalizeConfirmedForm(state, args[0])
            success?.call(alerts, confirmedSaveMessage(args[0]))
            alerts?.warn?.('Your content Save was verified, but an additional editor refresh failed. Reopen the saved record if needed; you do not need to submit the same content again.')
            return
          }
          if (state.operation?.attempted) state.pending = state.operation
          const classified = classifySaveError(state.operation?.error || caught, Boolean(state.operation?.attempted))
          state.status = state.pending ? 'UNCERTAIN' : 'FAILED'
          showFailure(state, classified)
          throw classified
        } finally {
          if (alerts?.success === suppressSuccess) alerts.success = success
          if (alerts?.error === suppressError) alerts.error = error
          state.scope.active = null
        }
      }).catch(caught => {
        // Guards before entering the native callback need the same actionable
        // feedback, but must never clear an existing uncertain operation.
        if (state.status !== 'FAILED' && state.status !== 'UNCERTAIN') { state.status = state.pending ? 'UNCERTAIN' : 'FAILED'; showFailure(state, classifySaveError(caught)) }
        throw caught
      }).finally(() => { state.flight = null })
      return state.flight
    }
  }
  state.intentJson = stableSaveJson(client.schema.transformPayload(collection.name, normalizeTinaImageValues(collection, values)))
  state.prepared = state.intentJson
  return { status: state.status }
}

export function getSaveStatus(form) { const state = forms.get(form); return { status: state?.status || 'NOT_ATTACHED', pending: Boolean(state?.pending) } }

/** Explicit read-only recovery: never calls the native submit or a mutation.
 * A matching readback unlocks the SAME Save only; changed unsaved values are
 * preserved and require comparison/reopening rather than silent initialization. */
export async function confirmPendingSave({ cms, form }) {
  const state = forms.get(form)
  if (!state || state.cms !== cms || !state.pending) return { status: 'NO_PENDING_SAVE' }
  if (state.flight || state.checking) return { status: 'CHECK_IN_PROGRESS' }
  state.checking = true
  try {
    if (!await readback(state, state.pending)) fail('SAVE_UNCERTAIN', 'The saved record does not yet match the pending Save. Your edits remain in this form. Reconnect or compare the saved record before retrying; no duplicate request was sent.')
    state.status = 'CONFIRMED_PENDING_FORM'
    state.dismissWarning?.()
    cms.alerts?.success?.(state.pending.kind === 'createDocument'
      ? 'Your new record is now verified in Content Review. Your current form values have been preserved. Open the saved record from its collection to continue editing; do not create it again.'
      : 'Your earlier Save is now verified in Content Review. Your current form values have been preserved. Save the same values again to clear the pending form state without sending another content request.')
    return { status: 'CONFIRMED', relativePath: state.pending.relativePath }
  } catch (caught) { const error = classifySaveError(caught, true); showFailure(state, error); throw error }
  finally { state.checking = false }
}
