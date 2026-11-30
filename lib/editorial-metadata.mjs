/** Search snippets are plain, bounded text. Recommended lengths stay guidance,
 * not rigid minimums that reject concise, accurate titles or optional defaults.
 */
export const EDITORIAL_SEO_LIMITS = Object.freeze({ seoTitle: 160, seoDescription: 350 })
export function editorialSeoText(value, key, { required = false } = {}) {
  if (!required && (value === undefined || value === null || value === '')) return ''
  const maximum = EDITORIAL_SEO_LIMITS[key]
  if (typeof value !== 'string' || !value.trim() || !maximum || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) throw new Error(`${key}: use one line of non-empty text up to ${maximum} characters, or clear an optional override.`)
  return value
}

/** Date-only source values use UTC, consistently with displayed/schema dates. */
export function editorialDate(value, { optional = false, published = false, now = new Date() } = {}) {
  if (optional && (value === undefined || value === null || value === '')) return undefined
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Use a real date in YYYY-MM-DD format.')
  const parsed = new Date(`${value}T00:00:00Z`)
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error('Use a real calendar date in YYYY-MM-DD format.')
  if (published && value > now.toISOString().slice(0, 10)) throw new Error('A published or reviewed date cannot be in the future. Use today or the actual earlier date; keep planned articles as drafts.')
  return value
}
