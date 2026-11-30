/** Production is main regardless of which content branch Tina is editing. */
export function isIndexableBuild(origin, environment = process.env) {
  const cloudflareBuild = environment.CF_PAGES === '1' || Boolean(environment.CF_PAGES_BRANCH)
  const preview = environment.FILECOMPRESSER_REVIEW_PREVIEW === 'true' ||
    cloudflareBuild && environment.CF_PAGES_BRANCH !== 'main'
  const url = new URL(origin)
  return environment.NEXT_PUBLIC_ENABLE_INDEXING === 'true' &&
    Boolean(environment.NEXT_PUBLIC_SITE_URL) && url.protocol === 'https:' && !preview &&
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
}
