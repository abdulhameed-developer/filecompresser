import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import ArticleAdvertisingBoundary from '@/components/advertising/ArticleAdvertisingBoundary'
import {
  ADVERTISING_POLICY, ADVERTISING_ACTIVATION_REQUIREMENTS,
  REVIEWED_ADVERTISING_ARTICLE_PATHS, advertisingDecision,
  type AdvertisingSurface, type AdvertisingContentState,
} from '@/lib/advertising-policy'
import { allPostSlugs } from '@/lib/blog'
import { TOOLS } from '@/lib/tools'

afterEach(() => vi.unstubAllEnvs())

describe('disabled editorial advertising boundary', () => {
  it('has no activation switch or provider, including when environment flags are set', () => {
    vi.stubEnv('FILECOMPRESSER_ADVERTISING_ENABLED', 'true')
    vi.stubEnv('NEXT_PUBLIC_ADVERTISING_ENABLED', 'true')
    expect(ADVERTISING_POLICY).toMatchObject({ mode: 'disabled', provider: 'not-integrated' })
    expect(Object.isFrozen(ADVERTISING_POLICY)).toBe(true)
    for (const pathname of REVIEWED_ADVERTISING_ARTICLE_PATHS) {
      expect(advertisingDecision({ pathname, surface: 'article', contentState: 'published' })).toMatchObject({
        status: 'disabled', mayRequestAds: false, eligibleForFuturePlacementReview: true,
      })
    }
  })

  it('keeps every published guide ad-free without making future publication depend on this allowlist', () => {
    for (const slug of allPostSlugs()) {
      expect(advertisingDecision({ pathname: `/blog/${slug}`, surface: 'article', contentState: 'published' }).mayRequestAds).toBe(false)
      expect(renderToStaticMarkup(<ArticleAdvertisingBoundary pathname={`/blog/${slug}`} contentState="published" />)).toBe('')
    }
    expect(Object.isFrozen(REVIEWED_ADVERTISING_ARTICLE_PATHS)).toBe(true)
  })

  it.each(TOOLS.map(tool => tool.slug))('excludes the functional /%s workspace', slug => {
    expect(advertisingDecision({ pathname: `/${slug}`, surface: 'tool', contentState: 'published' })).toMatchObject({
      status: 'excluded', placement: null, mayRequestAds: false,
    })
  })

  it.each(['draft', 'archived'] as AdvertisingContentState[])('excludes %s content even at a reviewed URL', contentState => {
    expect(advertisingDecision({ pathname: REVIEWED_ADVERTISING_ARTICLE_PATHS[0], surface: 'article', contentState })).toMatchObject({
      status: 'excluded', reason: 'not-published', mayRequestAds: false,
    })
    expect(renderToStaticMarkup(<ArticleAdvertisingBoundary pathname={REVIEWED_ADVERTISING_ARTICLE_PATHS[0]} contentState={contentState} />)).toBe('')
  })

  it.each(['ready-for-review', 'approved', undefined, 'published '])('does not treat an unknown state %s as published', contentState => {
    expect(advertisingDecision({
      pathname: REVIEWED_ADVERTISING_ARTICLE_PATHS[0], surface: 'article',
      contentState: contentState as AdvertisingContentState,
    })).toMatchObject({ status: 'excluded', reason: 'not-published', mayRequestAds: false })
  })

  it.each(['home', 'directory', 'legal', 'support', 'system', 'tool'] as AdvertisingSurface[])('excludes the %s surface despite an allowed-looking path', surface => {
    expect(advertisingDecision({ pathname: REVIEWED_ADVERTISING_ARTICLE_PATHS[0], surface, contentState: 'published' }).mayRequestAds).toBe(false)
    expect(advertisingDecision({ pathname: REVIEWED_ADVERTISING_ARTICLE_PATHS[0], surface, contentState: 'published' }).eligibleForFuturePlacementReview).toBe(false)
  })

  it.each([
    '/', '/about', '/contact', '/privacy', '/terms', '/disclaimer', '/blog', '/sitemap',
    '/wav-to-mp3', '/admin', '/missing-page', '/blog/png-lossless-smart-maximum-measured',
    '/blog/new-unreviewed-article', '/blog/how-browser-compression-works/',
    '/blog/how-browser-compression-works?advertising=enabled',
    '/blog/how-browser-compression-works#download',
    '/BLOG/how-browser-compression-works', 'https://example.com/blog/how-browser-compression-works',
  ])('does not broaden exact eligibility for %s', pathname => {
    const context = { pathname, surface: 'article' as const, contentState: 'published' as const }
    expect(advertisingDecision(context)).toMatchObject({ status: 'excluded', mayRequestAds: false, placement: null })
    expect(renderToStaticMarkup(<ArticleAdvertisingBoundary pathname={pathname} contentState="published" />)).toBe('')
  })

  it('emits no DOM, placeholder gap, provider script, request or CMP for any published guide', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    try {
      for (const pathname of REVIEWED_ADVERTISING_ARTICLE_PATHS) {
        expect(renderToStaticMarkup(<ArticleAdvertisingBoundary pathname={pathname} contentState="published" />)).toBe('')
      }
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally { fetchSpy.mockRestore() }
    // The owner's AdSense ownership file may exist; it authorizes a seller and loads nothing.
    if (existsSync(path.resolve('public/ads.txt')))
      expect(readFileSync(path.resolve('public/ads.txt'), 'utf8')).toBe('google.com, pub-8663196059228420, DIRECT, f08c47fec0942fa0\n')
    expect(ADVERTISING_ACTIVATION_REQUIREMENTS).toContain('reviewed-regional-consent-and-certified-cmp')
    expect(ADVERTISING_ACTIVATION_REQUIREMENTS).toContain('owner-approved-privacy-disclosures')
  })

  it('integrates only in article reading flow before the separate tool CTA', () => {
    const article = readFileSync(path.resolve('app/blog/[slug]/page.tsx'), 'utf8')
    expect(article.indexOf('<ArticleAdvertisingBoundary')).toBeGreaterThan(article.indexOf('<BlogContent'))
    expect(article.indexOf('<ArticleAdvertisingBoundary')).toBeGreaterThan(article.indexOf('className="articleReferences"'))
    expect(article.indexOf('<ArticleAdvertisingBoundary')).toBeLessThan(article.indexOf('className="articleToolCta"'))
    for (const file of ['app/layout.tsx', 'app/page.tsx', 'app/[tool]/page.tsx', 'components/ToolWorkspace.tsx']) {
      expect(readFileSync(path.resolve(file), 'utf8')).not.toContain('ArticleAdvertisingBoundary')
    }
  })
})
