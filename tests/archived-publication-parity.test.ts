import { describe, expect, it } from 'vitest'
import { inspectUnpublishedDelivery } from '../scripts/content-parity.mjs'

const origin = 'https://filecompresser.com'
const draft = { slug: 'retired-guide', title: 'Retired guide', archived: true }
const manifest = {
  origin,
  canonicalRoutes: ['/', '/image-compressor'],
  redirects: [{ from: '/blog/retired-guide', to: '/image-compressor' }],
}

describe('archived article delivery remains unpublished with its approved exact redirect', () => {
  it.each(['/image-compressor', `${origin}/image-compressor`])('accepts the configured permanent destination %s', location => {
    expect(inspectUnpublishedDelivery(manifest, draft, { status: 301, location }).passed).toBe(true)
  })
  it('requires the configured redirect rather than silently accepting its absence', () => {
    expect(inspectUnpublishedDelivery(manifest, draft, { status: 404 }).passed).toBe(false)
  })
  it.each([200, 302, 307, 308, 403, 500])('rejects unexpected HTTP %i', status => {
    expect(inspectUnpublishedDelivery(manifest, draft, { status, location: '/image-compressor' }).passed).toBe(false)
  })
  it.each([undefined, '/about', 'https://example.com/image-compressor', '/image-compressor?changed=1', '/wav-to-mp3'])('rejects missing or changed destination %s', location => {
    expect(inspectUnpublishedDelivery(manifest, draft, { status: 301, location }).passed).toBe(false)
  })
  it('resolves a relative Location from the requested article directory', () => {
    expect(inspectUnpublishedDelivery(manifest, draft, { status: 301, location: 'image-compressor' }).passed).toBe(false)
    expect(inspectUnpublishedDelivery(manifest, draft, { status: 301, location: '../image-compressor' }).passed).toBe(true)
  })
  it('rejects a redirect to a destination absent from the canonical inventory', () => {
    expect(inspectUnpublishedDelivery({ ...manifest, canonicalRoutes: ['/'] }, draft, { status: 301, location: '/image-compressor' }).passed).toBe(false)
  })
  it('keeps a new unpublished draft strictly absent even if a redirect was configured', () => {
    expect(inspectUnpublishedDelivery(manifest, { ...draft, archived: false }, { status: 301, location: '/image-compressor' }).passed).toBe(false)
    expect(inspectUnpublishedDelivery(manifest, { ...draft, archived: false }, { status: 404 }).passed).toBe(true)
  })
  it('accepts an archive without a configured redirect only when absent', () => {
    const withoutRedirect = { ...manifest, redirects: [] }
    expect(inspectUnpublishedDelivery(withoutRedirect, draft, { status: 404 }).passed).toBe(true)
    expect(inspectUnpublishedDelivery(withoutRedirect, draft, { status: 301, location: '/image-compressor' }).passed).toBe(false)
  })
  it('always rejects an exported HTML file for an archived article', () => {
    expect(inspectUnpublishedDelivery(manifest, draft, { exportFilePresent: true }).passed).toBe(false)
    expect(inspectUnpublishedDelivery(manifest, draft, { exportFilePresent: false }).passed).toBe(true)
  })
})
