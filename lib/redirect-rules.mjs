/** Pure redirect policy shared by the CMS and static publication gate. */
const slug = '[a-z0-9]+(?:-[a-z0-9]+)*'
const routePattern = new RegExp(`^/(?:blog/)?${slug}$`)
const reserved = new Set(['admin', 'uploads', 'ffmpeg-core', 'image-worker', 'api', 'opengraph-image', '404', 'wav-to-mp3'])
const fail = message => { throw new Error(`Invalid URL redirects: ${message}`) }
const safePath = (value, allowHome = false) => typeof value === 'string' && value.length <= 240 &&
  ((allowHome && value === '/') || routePattern.test(value)) && !reserved.has(value.split('/')[1])

/** The preview accepts only the exact safe 301 format emitted by this module. */
export function parseRedirectFile(source) {
  const redirects = new Map()
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    const fields = line.trim().split(/\s+/)
    if (fields.length !== 3 || fields[2] !== '301' || !safePath(fields[0]) || !safePath(fields[1], true) ||
      fields[0] === fields[1] || redirects.has(fields[0])) fail('the generated _redirects file contains an invalid exact 301 rule.')
    redirects.set(fields[0], fields[1])
  }
  return redirects
}

/** Exact redirects only. A final published destination prevents chains/loops. */
export function validateRedirectRules(value, publicRoutes) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.rules)) fail('expected an object containing a rules list.')
  if (value.rules.length > 2000) fail('Cloudflare Pages accepts at most 2,000 exact redirects.')
  const sources = new Map()
  for (const [index, rule] of value.rules.entries()) {
    if (!rule || typeof rule !== 'object' || !safePath(rule.from) || !safePath(rule.to, true))
      fail(`rule ${index + 1} must use safe exact site paths, with no domain, query, fragment, wildcard, trailing slash or reserved system path.`)
    if (sources.has(rule.from)) fail(`duplicate old address ${rule.from}.`)
    if (rule.from === rule.to) fail(`a redirect cannot point to itself (${rule.from}).`)
    sources.set(rule.from, rule.to)
  }
  for (const [from, to] of sources) {
    const visited = new Set([from])
    let next = to
    while (sources.has(next)) {
      if (visited.has(next)) fail(`redirect loop beginning at ${from}.`)
      visited.add(next)
      next = sources.get(next)
    }
    if (sources.has(to)) fail(`${from} must point directly to a published page, without a redirect chain.`)
    if (publicRoutes.has(from)) fail(`${from} still has a public page. Rename or archive the old article first.`)
    if (!publicRoutes.has(to)) fail(`${to} is not an existing public page. Destinations cannot be missing, draft or archived articles.`)
  }
  return [...sources].map(([from, to]) => ({ from, to }))
}
