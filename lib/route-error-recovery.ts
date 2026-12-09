/** A route reset cannot clear a rejected React.lazy module promise. */
export function isModuleLoadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const { name, message } = error as { name?: unknown; message?: unknown }
  if (name === 'ChunkLoadError') return true
  if (typeof message !== 'string') return false
  return /^(?:Loading (?:CSS )?chunk [\w-]+ failed\b|Failed to fetch dynamically imported module\b|error loading dynamically imported module\b|Importing a module script failed\b)/i.test(message)
}

/** Full navigation is explicit: in-memory file selections will be cleared. */
export function reloadCurrentPage(): void {
  window.location.reload()
}
