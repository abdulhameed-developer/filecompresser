import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
beforeEach(() => {
  // Each case supplies its deployment identity independently of the test host.
  for (const name of [
    'CF_PAGES',
    'CF_PAGES_BRANCH',
    'FILECOMPRESSER_REVIEW_PREVIEW',
    'NEXT_PUBLIC_TINA_BRANCH',
    'NEXT_PUBLIC_SITE_URL',
    'NEXT_PUBLIC_ENABLE_INDEXING',
    'NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION',
    'NEXT_PUBLIC_BING_SITE_VERIFICATION',
  ]) vi.stubEnv(name, undefined)
})
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })
async function config(origin: string, indexing = 'false') {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin)
  vi.stubEnv('NEXT_PUBLIC_ENABLE_INDEXING', indexing)
  vi.resetModules()
  return await import('@/lib/seo')
}
describe('publication identity without accidental indexing', () => {
  it('builds intended public URLs without enabling indexing implicitly', async () => {
    const seo = await config('https://filecompresser.com')
    expect(seo.absoluteUrl('/blog')).toBe('https://filecompresser.com/blog')
    expect(seo.SITE_INDEXABLE).toBe(false)
  })
  it('requires an explicit indexing flag for a configured public origin', async () => {
    expect((await config('https://filecompresser.com', 'true')).SITE_INDEXABLE).toBe(true)
  })
  it.each(['http://localhost:3210', 'http://127.0.0.1:3210', 'http://[::1]:3000'])('never indexes loopback origin %s', async origin => {
    expect((await config(origin, 'true')).SITE_INDEXABLE).toBe(false)
  })
  it.each(['https://example.invalid/path', 'https://name:secret@example.invalid', 'ftp://example.invalid'])('rejects unsafe site origin %s', async origin => {
    await expect(config(origin)).rejects.toThrow()
  })

  it('keeps a Cloudflare review branch noindex when Tina edits that same branch', async () => {
    vi.stubEnv('CF_PAGES', '1')
    vi.stubEnv('CF_PAGES_BRANCH', 'review-article')
    vi.stubEnv('NEXT_PUBLIC_TINA_BRANCH', 'review-article')
    expect((await config('https://filecompresser.com', 'true')).SITE_INDEXABLE).toBe(false)
  })

  it('does not mistake the production branch for a preview when Tina uses a review branch', async () => {
    vi.stubEnv('CF_PAGES', '1')
    vi.stubEnv('CF_PAGES_BRANCH', 'main')
    vi.stubEnv('NEXT_PUBLIC_TINA_BRANCH', 'editorial-review')
    expect((await config('https://filecompresser.com', 'true')).SITE_INDEXABLE).toBe(true)
  })

  it('fails closed when Cloudflare does not identify its branch', async () => {
    vi.stubEnv('CF_PAGES', '1')
    vi.stubEnv('CF_PAGES_BRANCH', '')
    expect((await config('https://filecompresser.com', 'true')).SITE_INDEXABLE).toBe(false)
  })

  it('never indexes an explicit isolated review preview, even with production-like variables', async () => {
    vi.stubEnv('CF_PAGES_BRANCH', 'main')
    vi.stubEnv('FILECOMPRESSER_REVIEW_PREVIEW', 'true')
    const seo = await config('https://filecompresser.com', 'true')
    expect(seo.SITE_INDEXABLE).toBe(false)
    expect(seo.pageMetadata({ title: 'Review', description: 'Review only', path: '/blog' }).robots)
      .toMatchObject({ index: false, googleBot: { index: false } })
  })
})
