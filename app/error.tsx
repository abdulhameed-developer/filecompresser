'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { isModuleLoadError, reloadCurrentPage } from '@/lib/route-error-recovery'

/**
 * Route-level error boundary.
 *
 * Next renders this in place of a crashed segment, still inside the root
 * layout — so the header, footer and navigation stay available, which is the
 * difference between "this page broke" and "the site is down".
 *
 * Only the digest (a build-time identifier) is shown. The raw error and its
 * stack are never rendered: they can contain internal paths and library
 * internals, which is exactly what a public error page must not leak.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const moduleLoadFailed = isModuleLoadError(error)
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // Surfaces in the browser console for the visitor and in platform logs for
    // us; the message itself is not put on the page.
    console.error('Route error:', error)
    headingRef.current?.focus()
  }, [error])

  return (
    <div className="notFoundPage">
      <p className="notFoundCode">{moduleLoadFailed ? 'Page loading interrupted' : 'Something went wrong'}</p>
      <h1 ref={headingRef} tabIndex={-1}>{moduleLoadFailed ? 'Part of this page could not load.' : 'This page could not finish.'}</h1>
      <p className="notFoundLead">
        {moduleLoadFailed
          ? 'Reload the page to try loading it again. You will need to add your files again. Your original files stay unchanged on your device.'
          : 'An unexpected error interrupted this page. Try again, or return home to choose a tool. Your original files stay on your device.'}
      </p>

      {error.digest && (
        <p className="errorDigest">
          Reference code: <code>{error.digest}</code>
        </p>
      )}

      <div className="notFoundActions">
        <button type="button" className="navbtn" onClick={moduleLoadFailed ? reloadCurrentPage : reset}>
          {moduleLoadFailed ? 'Reload page' : 'Try again'}
        </button>
        <Link className="navbtn secondary" href="/">
          Back home
        </Link>
      </div>
    </div>
  )
}
