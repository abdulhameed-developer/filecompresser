import { safeEditorialImagePath } from '../lib/editorial-constraints.mjs'

/** Tina projects repo images to their own CDN URLs in editor form values.
 * Keep that editor representation separate from the strict public reader.
 * Only this configured project's exact HTTPS asset origin can map to uploads.
 */
export function tinaEditorialImagePath(value, clientId = process.env.NEXT_PUBLIC_TINA_CLIENT_ID) {
  if (typeof value === 'string' && typeof clientId === 'string' && /^[a-zA-Z0-9_-]+$/.test(clientId)) {
    const prefix = `https://assets.tina.io/${clientId}/`
    if (value.startsWith(prefix)) {
      let relative = value.slice(prefix.length)
      // Match Tina's repo-media staging projection without persisting its
      // transport prefix as a real folder. Invalid branch paths stay invalid.
      if (relative.startsWith('__staging/')) {
        const staged = /^__staging\/(.+?)\/__file\/(.+)$/.exec(relative)
        if (!staged) throw new Error('Choose a raster image stored under /uploads/.')
        let branch
        try { branch = decodeURIComponent(staged[1]) } catch { throw new Error('Invalid image path encoding.') }
        if (/[\\?#\u0000-\u0020\u007f]/.test(branch) || branch.split('/').some(part => !part || part.startsWith('.'))) throw new Error('Choose a raster image stored under /uploads/.')
        relative = staged[2]
      }
      return safeEditorialImagePath(`/uploads/${relative}`)
    }
  }
  return safeEditorialImagePath(value)
}

export function tinaEditorialImageFieldValidator({ required = true } = {}) {
  return value => {
    if (!required && (value === undefined || value === null || typeof value === 'string' && !value.trim())) return
    try { tinaEditorialImagePath(value) } catch (error) { return error.message }
  }
}

/** Called by the supported beforeSubmit hook after validation. Normalize only
 * schema-declared image fields; keep form values, other URLs and local paths
 * unchanged. Copy only changed ancestors, including unopened template rows.
 */
export function normalizeTinaImageValues(schema, values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return values
  const fields = schema.templates?.find(template => template.name === (values._template ?? values.type))?.fields ?? schema.fields ?? []
  let result = values
  for (const field of fields) {
    const value = values[field.name]
    const normalize = item => field.type === 'image'
      ? typeof item === 'string' && item.startsWith('https://') ? tinaEditorialImagePath(item) : item
      : field.type === 'object' ? normalizeTinaImageValues(field, item) : item
    let next = value
    if (field.list && Array.isArray(value)) {
      const mapped = value.map(normalize)
      if (mapped.some((item, index) => item !== value[index])) next = mapped
    } else if (!field.list) next = normalize(value)
    if (next !== value) {
      if (result === values) result = { ...values }
      result[field.name] = next
    }
  }
  return result
}
