import { advertisingDecision, type AdvertisingContentState } from '@/lib/advertising-policy'

interface ArticleAdvertisingBoundaryProps {
  pathname: string
  contentState: AdvertisingContentState
}

/**
 * Server-only editorial integration point. Disabled/excluded decisions emit no
 * HTML, reserved gap, script, request or consent UI. There is no provider loader.
 * Enabling requires a separate owner-approved implementation and release.
 */
export default function ArticleAdvertisingBoundary({ pathname, contentState }: ArticleAdvertisingBoundaryProps): null {
  const decision = advertisingDecision({ pathname, contentState, surface: 'article' })
  switch (decision.status) {
    case 'excluded':
    case 'disabled':
      return null
  }
}
