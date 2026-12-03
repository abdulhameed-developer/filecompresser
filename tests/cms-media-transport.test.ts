import { afterEach, describe, expect, it, vi } from 'vitest'
import { withEditorialMediaTransport } from '../tina/media-transport.mjs'

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
const options = { readTimeoutMs: 30, uploadTimeoutMs: 60 }
function fixture() {
  const provider = { isAuthenticated: vi.fn(async () => true), fetchWithToken: vi.fn(async (_input: unknown, _init?: RequestInit, ..._rest: unknown[]) => new Response('{"saved":true}')), sessionExpiredListener: vi.fn() }
  const store = { fetchFunction: vi.fn(async (_input: unknown, _init?: RequestInit, ..._rest: unknown[]) => new Response('', { status: 200 })) }
  const client = { clientId: 'owned-project', assetsApiUrl: 'https://assets.tinajs.io', contentApiBase: 'https://content.tinajs.io', identityApiUrl: 'https://identity.tinajs.io', authProvider: provider }
  return { cms: { api: { tina: client } }, provider, store }
}
const pending = () => new Promise<Response>(() => {})

describe('bounded public Tina media transport', () => {
  it('preserves receivers, every argument, headers, caller signal, and restores original public methods', async () => {
    const { cms, provider, store } = fixture(), original = { fetch: store.fetchFunction, auth: provider.isAuthenticated, token: provider.fetchWithToken, listener: provider.sessionExpiredListener }
    const caller = new AbortController(), body = new Blob(['owned']), headers = { 'Content-Type': 'image/png' }, extra = Symbol('extra')
    store.fetchFunction.mockImplementation(async function (this: typeof store, _input, init, last) {
      expect(this).toBe(store); expect(init?.body).toBe(body); expect(init?.headers).toBe(headers); expect(last).toBe(extra)
      expect(init?.signal).toBeInstanceOf(AbortSignal); expect(init?.signal).not.toBe(caller.signal)
      return new Response('', { status: 200 })
    })
    await withEditorialMediaTransport(cms, store, () => store.fetchFunction('https://upload.invalid/owned', { method: 'PUT', body, headers, signal: caller.signal }, extra), options)
    expect(store.fetchFunction).toBe(original.fetch); expect(provider.fetchWithToken).toBe(original.token); expect(provider.isAuthenticated).toBe(original.auth)
    expect(provider.sessionExpiredListener).toBe(original.listener); expect(caller.signal.aborted).toBe(false)
  })

  it('bounds an unresponsive PUT with an aborted actual signal and no second write', async () => {
    vi.useFakeTimers()
    const { cms, store } = fixture()
    store.fetchFunction.mockImplementation(pending)
    const result = withEditorialMediaTransport(cms, store, () => store.fetchFunction('https://upload.invalid/owned', { method: 'PUT' }), options).catch(error => error)
    await vi.advanceTimersByTimeAsync(61)
    const error = await result
    expect(error.code).toBe('MEDIA_TRANSPORT_TIMEOUT')
    expect(store.fetchFunction).toHaveBeenCalledOnce()
    expect(store.fetchFunction.mock.calls[0][1]?.signal?.aborted).toBe(true)
  })

  it('forwards caller cancellation without aborting the caller controller or retrying', async () => {
    const { cms, store } = fixture(), controller = new AbortController()
    store.fetchFunction.mockImplementation(pending)
    const result = withEditorialMediaTransport(cms, store, () => store.fetchFunction('https://upload.invalid/owned', { method: 'PUT', signal: controller.signal }), options).catch(error => error)
    const reason = new DOMException('Owner cancelled', 'AbortError'); controller.abort(reason)
    expect(await result).toBe(reason)
    expect(store.fetchFunction).toHaveBeenCalledOnce()
    expect(store.fetchFunction.mock.calls[0][1]?.signal?.aborted).toBe(true)
  })

  it.each(['https://assets.tinajs.io/v1/owned-project/upload_url/owned.png', 'https://content.tinajs.io/request-status/owned-project/owned-request', 'https://identity.tinajs.io/v2/apps/owned-project/currentUser'])('bounds the exact media request %s', async input => {
    vi.useFakeTimers()
    const { cms, provider, store } = fixture()
    provider.fetchWithToken.mockImplementation(pending)
    const result = withEditorialMediaTransport(cms, store, () => provider.fetchWithToken(input, { method: 'GET' }), options).catch(error => error)
    await vi.advanceTimersByTimeAsync(31)
    expect((await result).code).toBe('MEDIA_TRANSPORT_TIMEOUT')
    expect(provider.fetchWithToken).toHaveBeenCalledOnce()
    expect(provider.fetchWithToken.mock.calls[0][1]?.signal?.aborted).toBe(true)
  })

  it('does not alter normal GraphQL/Save requests or requests for another project', async () => {
    const { cms, provider, store } = fixture(), init = { method: 'POST', body: 'owned content' }, extra = Symbol('extra')
    for (const input of ['https://content.tinajs.io/v1/content/owned-project/github/content-review', 'https://assets.tinajs.io/v1/another-project/upload_url/owned.png']) {
      await withEditorialMediaTransport(cms, store, () => provider.fetchWithToken(input, init, extra), options)
      expect(provider.fetchWithToken).toHaveBeenLastCalledWith(input, init, extra)
    }
  })

  it('bounds response JSON consumption after headers arrive and preserves Response semantics', async () => {
    vi.useFakeTimers()
    const { cms, provider, store } = fixture()
    const response = new Response('{}')
    vi.spyOn(response, 'json').mockImplementation(() => new Promise(() => {}))
    provider.fetchWithToken.mockResolvedValueOnce(response)
    const result = withEditorialMediaTransport(cms, store, async () => {
      const received = await provider.fetchWithToken('https://assets.tinajs.io/v2/owned-project/list/', { method: 'GET' })
      expect(received).toBeInstanceOf(Response); expect(received.status).toBe(200)
      return received.json()
    }, options).catch(error => error)
    await vi.advanceTimersByTimeAsync(31)
    expect((await result).code).toBe('MEDIA_TRANSPORT_TIMEOUT')
  })

  it('bounds a hanging public authentication wait without replacing tokens or letting a late result start a write', async () => {
    vi.useFakeTimers()
    const { cms, provider, store } = fixture()
    let finish!: (value: boolean) => void
    provider.isAuthenticated.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const result = withEditorialMediaTransport(cms, store, async () => { await provider.isAuthenticated(); await store.fetchFunction('https://upload.invalid/owned', { method: 'PUT' }) }, options).catch(error => error)
    await vi.advanceTimersByTimeAsync(31)
    expect((await result).code).toBe('MEDIA_TRANSPORT_TIMEOUT')
    finish(true); await Promise.resolve(); await Promise.resolve()
    expect(store.fetchFunction).not.toHaveBeenCalled()
  })

  it('retains original errors and clears all timer resources on failure', async () => {
    vi.useFakeTimers()
    const { cms, provider, store } = fixture(), original = new TypeError('controlled network failure')
    provider.fetchWithToken.mockRejectedValueOnce(original)
    await expect(withEditorialMediaTransport(cms, store, () => provider.fetchWithToken('https://assets.tinajs.io/v1/owned-project/upload_url/owned.png'), options)).rejects.toBe(original)
    expect(vi.getTimerCount()).toBe(0)
  })
})
