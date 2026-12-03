import { describe, expect, it, vi } from 'vitest'
import { createRequest, publishingWindow, runPublishing, verifyLivePublication } from '../scripts/cms-batch/run.mjs'

const prefix = '/repos/abdulhameed-developer/filecompresser'
const token = 'TEST_INSTALLATION_TOKEN'
const fetcher = () => vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => Response.json({ verified: true }))

describe('two-hour Asia/Karachi publishing windows', () => {
  it('changes slots exactly at even local hours :17 across the UTC date boundary', () => {
    const start = new Date('2026-12-03T00:17:00.000+05:00')
    const first = publishingWindow(start)
    expect(publishingWindow(new Date('2026-12-02T19:17:00.000Z'))).toBe(first)
    expect(Number(publishingWindow(new Date(start.getTime() - 1)))).toBe(Number(first) - 1)
    for (let index = 0; index < 12; index++) {
      const boundary = start.getTime() + index * 2 * 3600000
      expect(Number(publishingWindow(new Date(boundary)))).toBe(Number(first) + index)
      expect(Number(publishingWindow(new Date(boundary + 2 * 3600000 - 1)))).toBe(Number(first) + index)
    }
    expect(Number(publishingWindow(new Date('2026-12-04T00:17:00.000+05:00')))).toBe(Number(first) + 12)
  })
  it('refuses invalid dates instead of generating an unbounded or shared invalid slot', () => {
    expect(() => publishingWindow(new Date(NaN))).toThrow(/valid publishing window/)
    expect(() => publishingWindow(new Date('not-a-date'))).toThrow(/valid publishing window/)
  })
})

describe('publishing API authentication and bounds', () => {
  it('accepts the actual Git comparison and state routes used by recovery without accepting traversal', async () => {
    const fetch = fetcher(), { request } = createRequest(token, fetch)
    const endpoints = [`${prefix}/compare/${'a'.repeat(40)}...${'b'.repeat(40)}`, `${prefix}/git/ref/heads/cms-publish/${'a'.repeat(24)}`, `${prefix}/git/refs/heads/cms-publishing-state`, `${prefix}/actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=${'b'.repeat(40)}`]
    for (const endpoint of endpoints) await expect(request('GET', endpoint)).resolves.toEqual({ verified: true })
    expect(fetch.mock.calls.map(call => call[0])).toEqual(endpoints.map(endpoint => `https://api.github.com${endpoint}`))
  })
  it('authenticates only fixed original-repository GitHub API requests', async () => {
    const fetch = fetcher(), { request } = createRequest(token, fetch)
    await expect(request('GET', `${prefix}/pulls?head=abdulhameed-developer%3Acms-publish%2Fexample`)).resolves.toEqual({ verified: true })
    expect(fetch).toHaveBeenCalledOnce()
    expect(fetch.mock.calls[0][0]).toBe(`https://api.github.com${prefix}/pulls?head=abdulhameed-developer%3Acms-publish%2Fexample`)
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: 'GET', redirect: 'error', headers: { authorization: `Bearer ${token}` } })
  })
  it.each([
    '/repos/another-owner/filecompresser/pulls', 'https://api.github.com/user',
    `${prefix}/../secrets`, `${prefix}/%2e%2e/%2e%2e/user`, `${prefix}/%2E%2E/user`,
    `${prefix}/%252e%252e/user`, `${prefix}/%2fuser`, `${prefix}/%5cuser`,
    `${prefix}/pulls\r\nx-header: value`, `${prefix}/\\user`,
  ])('rejects repository escapes before sending credentials: %s', async endpoint => {
    const fetch = fetcher(), { request } = createRequest(token, fetch)
    await expect(request('GET', endpoint)).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('rejects absent, malformed and header-injecting installation credentials', () => {
    for (const invalid of ['', undefined, null, {}, 123, 'header\r\ninjection']) expect(() => createRequest(invalid)).toThrow()
  })
  it('uses JSON bodies and retains HTTP failure status for safe retry decisions', async () => {
    const fetch = fetcher(), { request } = createRequest(token, fetch)
    await request('POST', `${prefix}/git/refs`, { ref: 'refs/heads/cms-publish/example' })
    expect(fetch.mock.calls[0][1]?.body).toBe('{"ref":"refs/heads/cms-publish/example"}')
    fetch.mockResolvedValue(new Response('', { status: 429 }))
    await expect(request('GET', `${prefix}/pulls`)).rejects.toMatchObject({ status: 429 })
    fetch.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(request('GET', `${prefix}/pulls`)).resolves.toBeNull()
  })
  it('rejects oversized API JSON using both declared and streamed byte limits', async () => {
    const fetch = fetcher(), { request } = createRequest(token, fetch)
    fetch.mockResolvedValue(new Response('{}', { headers: { 'content-length': '16000001' } }))
    await expect(request('GET', `${prefix}/pulls`)).rejects.toThrow(/bounded/)
    fetch.mockResolvedValue(new Response(new Uint8Array(16000001)))
    await expect(request('GET', `${prefix}/pulls`)).rejects.toThrow(/bounded/)
  })
})

describe('publishing artifact download isolation', () => {
  it('strips credentials before following an official GitHub artifact-storage redirect', async () => {
    const destination = 'https://productionresultssa1.blob.core.windows.net/actions-results/artifact.zip?sig=TEST'
    const fetch = fetcher()
    fetch.mockResolvedValueOnce(new Response('', { status: 302, headers: { location: destination } }))
    fetch.mockResolvedValueOnce(new Response('zip'))
    const { downloadArtifact } = createRequest(token, fetch)
    await expect(downloadArtifact(`${prefix}/actions/artifacts/123/zip`, { maxBytes: 10 })).resolves.toEqual(Buffer.from('zip'))
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[0][1]).toMatchObject({ redirect: 'manual', headers: { authorization: `Bearer ${token}` } })
    expect(String(fetch.mock.calls[1][0])).toBe(destination)
    expect(fetch.mock.calls[1][1]).toMatchObject({ redirect: 'error' })
    expect(fetch.mock.calls[1][1]?.headers).toBeUndefined()
  })
  it.each([
    'http://productionresultssa1.blob.core.windows.net/unsafe',
    'https://attacker.example/artifact',
    'https://productionresultssa1.blob.core.windows.net.attacker.example/artifact',
    'https://user:password@productionresultssa1.blob.core.windows.net/artifact',
    'https://api.github.com/repos/another-owner/private/artifact',
  ])('rejects unsafe artifact redirect %s', async destination => {
    const fetch = fetcher(); fetch.mockResolvedValue(new Response('', { status: 302, headers: { location: destination } }))
    await expect(createRequest(token, fetch).downloadArtifact(`${prefix}/actions/artifacts/123/zip`)).rejects.toThrow(/trusted/)
    expect(fetch).toHaveBeenCalledOnce()
  })
  it('bounds direct and redirected artifact streams without relying on Content-Length', async () => {
    for (const redirected of [false, true]) {
      const fetch = fetcher()
      if (redirected) fetch.mockResolvedValueOnce(new Response('', { status: 302, headers: { location: 'https://productionresultssa1.blob.core.windows.net/artifact' } }))
      fetch.mockResolvedValueOnce(new Response('too large'))
      await expect(createRequest(token, fetch).downloadArtifact(`${prefix}/actions/artifacts/123/zip`, { maxBytes: 3 })).rejects.toThrow(/bounded/)
    }
  })
  it.each([NaN, Infinity, -1, 0, 1.5, 10000001])('rejects invalid artifact bound %s before networking', async maxBytes => {
    const fetch = fetcher()
    await expect(createRequest(token, fetch).downloadArtifact(`${prefix}/actions/artifacts/123/zip`, { maxBytes })).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('trusted publisher execution entry', () => {
  it('refuses disabled, fork, preview and save-push invocation before Git/network operations', async () => {
    const baseline = { NODE_ENV: 'test' as const, CMS_BATCH_ENABLED: 'true', GITHUB_REPOSITORY: 'abdulhameed-developer/filecompresser', GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'schedule' }
    for (const value of [
      { ...baseline, CMS_BATCH_ENABLED: 'false' },
      { ...baseline, GITHUB_REPOSITORY: 'attacker/filecompresser' },
      { ...baseline, GITHUB_REF: 'refs/heads/content-review' },
      { ...baseline, GITHUB_EVENT_NAME: 'push' },
      { ...baseline, GITHUB_EVENT_NAME: 'pull_request' },
    ]) await expect(runPublishing(value)).rejects.toThrow(/disabled|trusted/)
  })
})

describe('fresh custom-domain publication identity before acknowledgement', () => {
  const P = 'e'.repeat(40), M = 'c'.repeat(40)
  const success = () => ({ outcome: 'success', mergeRevision: M, publishedRevision: P, evidence: { publishedRevision: P, sourceRevision: 'd'.repeat(40) }, ciRunId: 123 })
  it('accepts the current verified P through a fixed public request without installation credentials or redirects', async () => {
    const fetch = fetcher(); fetch.mockResolvedValue(Response.json({ sha: P }))
    const result = await verifyLivePublication(success(), fetch)
    expect(result).toMatchObject({ outcome: 'success', mergeRevision: M, publishedRevision: P, liveIdentity: { passed: true, expectedCommit: P, base: 'https://filecompresser.com' } })
    expect(fetch).toHaveBeenCalledOnce()
    expect(fetch.mock.calls[0][0]).toBe('https://filecompresser.com/release.json')
    expect(fetch.mock.calls[0][1]).toMatchObject({ redirect: 'error', cache: 'no-store' })
    expect(fetch.mock.calls[0][1]?.headers).toBeUndefined()
    expect(fetch.mock.calls[0][1]?.method).toBeUndefined()
  })
  it('retains pending state when the live site rolled back or currently returns an error', async () => {
    for (const response of [Response.json({ sha: M }), new Response('', { status: 503 })]) {
      const fetch = fetcher(); fetch.mockResolvedValue(response)
      const input = success(), result = await verifyLivePublication(input, fetch)
      expect(result).toMatchObject({ outcome: 'pending', mergeRevision: M, publishedRevision: P, liveIdentity: { passed: false, expectedCommit: P } })
      expect(input.outcome).toBe('success')
      expect(fetch).toHaveBeenCalledOnce()
    }
  })
  it('never fetches for unconfirmed publication and refuses malformed source identities before networking', async () => {
    const fetch = fetcher()
    for (const outcome of ['pending', 'failed']) {
      const input = { outcome, reason: 'Prior authenticated checks have not passed' }
      expect(await verifyLivePublication(input, fetch)).toBe(input)
    }
    for (const publishedRevision of ['', 'content-review', 'https://attacker.example', 'e'.repeat(39)]) {
      await expect(verifyLivePublication({ ...success(), evidence: { publishedRevision } }, fetch)).rejects.toThrow(/full Git commit/)
    }
    expect(fetch).not.toHaveBeenCalled()
  })
})
