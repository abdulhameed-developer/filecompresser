export const PRODUCTION_BRANCH = 'main'
export const PRODUCTION_ORIGIN = 'https://filecompresser.com'

export function reviewBranch(value) {
  if (typeof value !== 'string' || value === PRODUCTION_BRANCH ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,119}$/.test(value) ||
      value.includes('..') || value.split('/').some(part => !part || part.startsWith('.') || part.endsWith('.') || part.endsWith('.lock'))) {
    throw new Error('Choose a review branch, not main, using letters, numbers, dashes or slashes.')
  }
  return value
}

/** This is an operator attestation, not an Access policy implementation. */
export function reviewBuildPolicy({ branch, origin, accessVerified = false, publishedOnlyBootstrap = false }) {
  reviewBranch(branch)
  const url = new URL(origin)
  if (url.origin !== origin || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('Use a plain preview origin without a path, query or credentials.')
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  const remote = url.protocol === 'https:' && /^[a-z0-9-]+\.filecompresser\.pages\.dev$/.test(url.hostname)
  if (!local && !remote) throw new Error('Review builds are restricted to loopback or the project preview host, never the public website.')
  if (remote && accessVerified !== true && publishedOnlyBootstrap !== true) throw new Error('Verify anonymous Access denial and the owner preview login before enabling remote draft output. Noindex is not access protection. An explicit published-only bootstrap can be built first.')
  return { branch, origin, local, remote, indexable: false, draftOutputRequiresAccess: remote, draftOutputAllowed: !remote || accessVerified === true, publishedOnlyBootstrap: publishedOnlyBootstrap === true, accessProtectionOperatorVerified: remote && accessVerified === true }
}

export function reviewPreviewUrl(branch) {
  reviewBranch(branch)
  const alias = branch.toLowerCase().replace(/[^a-z0-9]/g, '-')
  if (alias.length > 63 || alias.startsWith('-') || alias.endsWith('-')) throw new Error('Use a shorter branch name that produces a valid preview hostname.')
  return `https://${alias}.filecompresser.pages.dev`
}
