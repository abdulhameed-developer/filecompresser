import { MAX_EDITORIAL_IMAGE_BYTES, validateEditorialUpload } from '../lib/editorial-upload.mjs'
import { cmsSaveCapability } from './publication-preflight.mjs'

const installed = new WeakMap()
const writes = new Set(['persist', 'delete', 'rename'])

/** Guard the documented public media APIs while preserving Tina's own store,
 * authentication, branch selection and replacement during a render. Both the
 * manager and direct store entrypoints share the same publication policy.
 * This is editor feedback; repository protection is the security boundary.
 */
export function editorialMediaManager(cms) {
  const manager = cms.media
  if (installed.has(manager)) return installed.get(manager)
  const views = new WeakMap(), originals = new WeakMap()
  const view = (target, isManager = false) => {
    if (!target || typeof target !== 'object') throw new Error('The image library is unavailable. Reload the editor before uploading.')
    if (originals.has(target)) return target
    if (views.has(target)) return views.get(target)
    const methods = new Map()
    const proxy = new Proxy(target, {
      get(object, key) {
        if (isManager && key === 'store') return view(object.store)
        const value = Reflect.get(object, key, object)
        if (key === 'maxSize') return Math.min(typeof value === 'number' && value > 0 ? value : MAX_EDITORIAL_IMAGE_BYTES, MAX_EDITORIAL_IMAGE_BYTES)
        if (typeof value !== 'function') return value
        const cached = methods.get(key)
        if (cached?.original === value) return cached.bound
        // Keep the manager's own start/success/failure events. Its native
        // methods delegate to the guarded store below, so library failures
        // still reach Tina's normal alert mapping.
        const bound = !isManager && writes.has(key) ? async (...args) => {
          const capability = cmsSaveCapability(cms)
          if (key === 'persist') {
            const files = args[0]
            if (!Array.isArray(files)) throw new Error('Choose image files from the library upload control.')
            // Finish the whole batch check before the first network write.
            for (const entry of files) await validateEditorialUpload(entry?.file)
          }
          const current = cmsSaveCapability(cms)
          if (current.branch !== capability.branch) throw new Error('The selected branch changed during the image check. Stay on one review branch and try again; nothing was uploaded.')
          return Reflect.apply(value, object, args)
        } : value.bind(object)
        methods.set(key, { original: value, bound })
        return bound
      },
      set(object, key, value) {
        const original = originals.get(value) || value
        return Reflect.set(object, key, isManager && key === 'store' ? view(original) : original, object)
      },
    })
    views.set(target, proxy); originals.set(proxy, target)
    if (isManager) target.store = view(target.store)
    return proxy
  }
  const guarded = view(manager, true)
  installed.set(manager, guarded); installed.set(guarded, guarded)
  return guarded
}
