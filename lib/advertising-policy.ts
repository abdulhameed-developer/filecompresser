/** Publisher-controlled preparation only. This module cannot request or show ads. */
export const ADVERTISING_POLICY = Object.freeze({
  mode: 'disabled' as const,
  provider: 'not-integrated' as const,
  futurePlacement: 'article-after-content' as const,
})

/** Exact reviewed editorial routes, not Google eligibility or approval decisions. */
export const REVIEWED_ADVERTISING_ARTICLE_PATHS = Object.freeze([
  '/blog/how-browser-compression-works',
  '/blog/honest-file-size-reporting',
  '/blog/choosing-a-compression-mode',
  '/blog/what-privacy-claim-really-means',
  '/blog/compressing-files-for-the-web',
] as const)

export const ADVERTISING_ACTIVATION_REQUIREMENTS = Object.freeze([
  'verified-owner-and-account-details',
  'account-and-site-approval',
  'owner-approved-privacy-disclosures',
  'reviewed-regional-consent-and-certified-cmp',
  'account-specific-seller-declaration-decision',
  'reviewed-provider-and-placement-implementation',
  'responsive-accessibility-network-and-layout-shift-verification',
] as const)

export type AdvertisingSurface = 'article' | 'tool' | 'home' | 'directory' | 'legal' | 'support' | 'system'
export type AdvertisingContentState = 'published' | 'draft' | 'archived'

export interface AdvertisingContext {
  pathname: string
  surface: AdvertisingSurface
  contentState: AdvertisingContentState
}

export interface AdvertisingDecision {
  status: 'excluded' | 'disabled'
  eligibleForFuturePlacementReview: boolean
  /** Hard false until a separately reviewed real provider integration exists. */
  mayRequestAds: false
  placement: 'article-after-content' | null
  reason: 'not-published' | 'not-editorial' | 'route-not-reviewed' | 'advertising-disabled'
}

/** No environment switch, editor field, URL parameter or caller flag activates ads. */
export function advertisingDecision(context: AdvertisingContext): AdvertisingDecision {
  const excluded = (reason: AdvertisingDecision['reason']): AdvertisingDecision => ({
    status: 'excluded', eligibleForFuturePlacementReview: false,
    mayRequestAds: false, placement: null, reason,
  })
  if (context.contentState !== 'published') return excluded('not-published')
  if (context.surface !== 'article') return excluded('not-editorial')
  if (!REVIEWED_ADVERTISING_ARTICLE_PATHS.some(pathname => pathname === context.pathname)) {
    return excluded('route-not-reviewed')
  }
  return {
    status: 'disabled', eligibleForFuturePlacementReview: true,
    mayRequestAds: false, placement: ADVERTISING_POLICY.futurePlacement,
    reason: 'advertising-disabled',
  }
}
