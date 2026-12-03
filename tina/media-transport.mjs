/** Bound only a media operation's public transport hooks. Keep Tina's auth
 * provider, token handling, session-expiry listener and native request bodies.
 * Aborting a request is never proof that its server-side write did not occur.
 */
export async function withEditorialMediaTransport(cms, store, operation, { readTimeoutMs = 30000, uploadTimeoutMs = 60000 } = {}) {
  if (typeof store?.fetchFunction !== 'function') return operation()
  const client = cms?.api?.tina, provider = client?.authProvider
  const cleanup = new Set(), restore = []
  const timeoutError = () => Object.assign(new Error('The image connection timed out. Check the library before retrying; the result may be uncertain.'), { name: 'TimeoutError', code: 'MEDIA_TRANSPORT_TIMEOUT' })
  const limit = (milliseconds, callerSignal) => {
    const controller = new AbortController()
    let reject, timer, done = false
    const promise = new Promise((_, fail) => { reject = fail })
    // A response may arrive before its body. Keep this deadline alive through
    // json/text consumption; handling the rejection also avoids an orphaned
    // rejected timer when a successful PUT has no response body to consume.
    promise.catch(() => {})
    const abort = reason => { reject(reason); controller.abort(reason) }
    const cancel = () => abort(callerSignal.reason === undefined ? new DOMException('The image operation was cancelled.', 'AbortError') : callerSignal.reason)
    if (callerSignal?.aborted) cancel()
    else callerSignal?.addEventListener('abort', cancel, { once: true })
    timer = setTimeout(() => abort(timeoutError()), milliseconds)
    const finish = () => {
      if (done) return
      done = true; clearTimeout(timer)
      callerSignal?.removeEventListener('abort', cancel)
      cleanup.delete(finish)
    }
    cleanup.add(finish)
    return { controller, promise, finish }
  }
  const boundedAuth = async (original, receiver, args) => {
    const deadline = limit(readTimeoutMs)
    try { return await Promise.race([Reflect.apply(original, receiver, args), deadline.promise]) }
    finally { deadline.finish() }
  }
  const boundedFetch = async (original, receiver, args, milliseconds) => {
    const [input, init] = args
    const callerSignal = init && Object.prototype.hasOwnProperty.call(init, 'signal') ? init.signal : typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined
    const deadline = limit(milliseconds, callerSignal)
    const next = [input, { ...init, signal: deadline.controller.signal }, ...args.slice(2)]
    try {
      if (deadline.controller.signal.aborted) throw deadline.controller.signal.reason
      const response = await Promise.race([Reflect.apply(original, receiver, next), deadline.promise])
      const wrap = target => {
        if (!target || typeof target !== 'object') { deadline.finish(); return target }
        return new Proxy(target, {
          get(object, key) {
            const value = Reflect.get(object, key, object)
            if (typeof value !== 'function') return value
            if (key === 'clone') return (...args) => wrap(Reflect.apply(value, object, args))
            if (['json', 'text', 'arrayBuffer', 'blob', 'formData', 'bytes'].includes(key)) return async (...args) => {
              try { return await Promise.race([Reflect.apply(value, object, args), deadline.promise]) }
              finally { deadline.finish() }
            }
            return value.bind(object)
          },
        })
      }
      return wrap(response)
    } catch (error) { deadline.finish(); throw error }
  }
  const replace = (object, key, factory) => {
    const original = object?.[key]
    if (typeof original !== 'function') return
    const descriptor = Object.getOwnPropertyDescriptor(object, key)
    const wrapped = factory(original)
    if (!Reflect.set(object, key, wrapped) || object[key] !== wrapped) throw new Error('The image transport could not be bounded safely. Reopen the editor before uploading.')
    restore.push(() => {
      if (object[key] !== wrapped) return
      if (descriptor) Object.defineProperty(object, key, descriptor)
      else Reflect.deleteProperty(object, key)
    })
  }
  const url = input => {
    try { return new URL(typeof input === 'string' || input instanceof URL ? input : input.url) } catch { return null }
  }
  const assets = url(client?.assetsApiUrl), content = url(client?.contentApiBase), identity = url(client?.identityApiUrl)
  const project = encodeURIComponent(client?.clientId || '')
  const prefix = base => base.pathname.replace(/\/+$/, '')
  const mediaRequest = input => {
    const requested = url(input)
    if (!requested || !project) return false
    return assets && requested.origin === assets.origin && [1, 2].some(version => requested.pathname.startsWith(`/v${version}/${project}/`))
      || content && requested.origin === content.origin && requested.pathname.startsWith(`${prefix(content)}/request-status/${project}/`)
      || identity && requested.origin === identity.origin && requested.pathname === `${prefix(identity)}/v2/apps/${project}/currentUser`
  }
  try {
    replace(store, 'fetchFunction', original => (...args) => boundedFetch(original, store, args, String(args[1]?.method || 'GET').toUpperCase() === 'PUT' ? uploadTimeoutMs : readTimeoutMs))
    replace(provider, 'fetchWithToken', original => (...args) => mediaRequest(args[0]) ? boundedFetch(original, provider, args, readTimeoutMs) : Reflect.apply(original, provider, args))
    // getUser checks/refreshes tokens before it invokes fetchWithToken. Bound
    // the public authentication wait too, without replacing tokens or their
    // refresh implementation. A late auth result cannot resume this upload.
    replace(provider, 'isAuthenticated', original => (...args) => boundedAuth(original, provider, args))
    return await operation()
  } finally {
    for (const finish of cleanup) finish()
    for (const undo of restore.reverse()) undo()
  }
}
