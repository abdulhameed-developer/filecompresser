import { describe, expect, it, vi } from 'vitest'
import { waitForPublishedCommit } from '../scripts/verify-publication.mjs'

it('can require exactly one identity observation without a timer-dependent second request', async () => {
  let calls = 0, delayed = false
  const result = await waitForPublishedCommit({ expectedCommit: 'a'.repeat(40), maxAttempts: 1, timeoutMs: 100, intervalMs: 1, now: () => 0, delay: async () => { delayed = true }, fetcher: async () => { calls++; return Response.json({ sha: 'b'.repeat(40) }) } })
  expect(result.passed).toBe(false); expect(result.attempts).toHaveLength(1)
  expect(calls).toBe(1); expect(delayed).toBe(false)
})

it('rejects invalid observation limits before any network request', async () => {
  let calls = 0
  for (const maxAttempts of [0, -1, 1.5, Infinity, NaN, 100001]) await expect(waitForPublishedCommit({ expectedCommit: 'a'.repeat(40), maxAttempts, fetcher: async () => { calls++; return Response.json({}) } })).rejects.toThrow(/attempt limit/)
  expect(calls).toBe(0)
})

const commit = 'a'.repeat(40)
function clock() {
  let time = 0
  return { now: () => time, delay: async (ms: number) => { time += ms } }
}
describe('custom-domain publication acceptance', () => {
  it('waits for the intended deployed commit rather than accepting the last good release', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ sha: 'b'.repeat(40) })).mockResolvedValueOnce(Response.json({ sha: commit }))
    const result = await waitForPublishedCommit({ expectedCommit: commit, fetcher, timeoutMs: 100, intervalMs: 10, ...clock() })
    expect(result.passed).toBe(true)
    expect(result.attempts.map(attempt => attempt.observedCommit)).toEqual(['b'.repeat(40), commit])
    expect(fetcher.mock.calls[0][1].redirect).toBe('error')
  })
  it('fails a bounded stale release and preserves observed evidence', async () => {
    const result = await waitForPublishedCommit({ expectedCommit: commit, fetcher: async () => Response.json({ sha: 'b'.repeat(40) }), timeoutMs: 20, intervalMs: 10, ...clock() })
    expect(result.passed).toBe(false)
    expect(result.attempts).toHaveLength(2)
  })
  it('does not accept a 404, malformed JSON, an abbreviated commit or a transport failure', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(new Response('<html>challenge</html>')).mockResolvedValueOnce(Response.json({ sha: 'aaaaaaa' })).mockRejectedValueOnce(new Error('connection reset'))
    const result = await waitForPublishedCommit({ expectedCommit: commit, fetcher, timeoutMs: 40, intervalMs: 10, ...clock() })
    expect(result.passed).toBe(false)
    expect(result.attempts).toHaveLength(4)
    expect(result.attempts[0].status).toBe(404)
    expect(result.attempts[3].error).toContain('connection reset')
  })
  it('rejects unknown destinations, credentials, query strings and invalid commit identities before requests', async () => {
    const fetcher = vi.fn()
    for (const base of ['https://other.example', 'https://filecompresser.com/?key=value', 'https://user:secret@filecompresser.com']) await expect(waitForPublishedCommit({ expectedCommit: commit, base, fetcher })).rejects.toThrow()
    await expect(waitForPublishedCommit({ expectedCommit: 'main', fetcher })).rejects.toThrow(/full Git commit/)
    expect(fetcher).not.toHaveBeenCalled()
  })
})
