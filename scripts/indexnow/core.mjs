import { createHash } from 'node:crypto'

export const INDEXNOW_ORIGIN = 'https://filecompresser.com'
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'
export const INDEXNOW_PROJECTION_VERSION = 3
const digest = value => createHash('sha256').update(stableJson(value)).digest('hex')
const pick = (value, keys) => Object.fromEntries(keys.filter(key => value?.[key] !== undefined).map(key => [key, value[key]]))
const card = value => pick(value, ['slug', 'title', 'description', 'readingTime', 'figure', 'category', 'featuredImage', 'image'])

export function stableJson(value) {
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']'
  if (value && typeof value === 'object') return '{' + Object.keys(value).filter(key => value[key] !== undefined).sort().map(key => JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}'
  return JSON.stringify(value)
}

export function canonicalNotificationUrl(route) {
  if (route !== '/' && !/^\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/.test(route)) throw new Error('Only canonical public page paths can be notified.')
  return new URL(route, INDEXNOW_ORIGIN).href
}

/** Public rendered fields only. Draft state, inactive FAQs, timestamps alone,
 * serialization, technical settings and CSS do not create notifications. */
export function publicPageProjection(page) {
  const result = pick(page, ['route', 'kind', 'heading', 'title', 'description', 'social', 'hero', 'steps', 'faq', 'image', 'sitemapLinks', 'renderedImageAssets'])
  result.settings = pick(page.settings, ['siteName', 'wordmark', 'tagline', 'titleSuffix', 'organizationName', 'defaultDescription', 'supportEmail', 'sameAs'])
  result.footerTools = page.footerTools
  if (page.editorial) result.editorial = pick(page.editorial, ['heading', 'introduction', 'sections', 'links'])
  if (page.managed) result.managed = pick(page.managed, ['title', 'label', 'introduction', 'introCta', 'sections', 'support', 'footer', 'seoTitle', 'seoDescription'])
  if (page.tool) result.tool = pick(page.tool, ['slug', 'title', 'description', 'category', 'extensions', 'maxFileSize', 'note'])
  if (page.post) result.post = pick(page.post, ['slug', 'title', 'description', 'readingTime', 'figure', 'body', 'featuredImage', 'references', 'author', 'category', 'tags'])
  for (const key of ['cards', 'relatedPosts', 'relatedTools']) if (page[key]) result[key] = page[key].map(card)
  return result
}

export function snapshotFromManifest(manifest, revision) {
  if (manifest.origin !== INDEXNOW_ORIGIN || !/^[a-f0-9]{40}$/.test(revision ?? '')) throw new Error('A verified production origin and full source revision are required.')
  const pages = new Map()
  for (const page of manifest.pages) {
    if (page.canonical || page.kind === 'alias') continue
    if (page.post && (page.post.published === false || page.post.archived === true)) throw new Error('Drafts and archives cannot enter an IndexNow snapshot.')
    if (pages.has(page.route)) throw new Error('Duplicate canonical page.')
    pages.set(page.route, page)
  }
  if (new Set(manifest.canonicalRoutes).size !== manifest.canonicalRoutes.length) throw new Error('Duplicate canonical route.')
  const urls = Object.fromEntries([...manifest.canonicalRoutes].sort().map(route => {
    if (!pages.has(route)) throw new Error('Canonical inventory contains an alias or missing page.')
    return [canonicalNotificationUrl(route), digest(publicPageProjection(pages.get(route)))]
  }))
  return { schemaVersion: 1, projectionVersion: INDEXNOW_PROJECTION_VERSION, origin: INDEXNOW_ORIGIN, revision, urls, contentDigest: digest(urls) }
}

export function validateSnapshot(snapshot) {
  if (snapshot?.schemaVersion !== 1 || snapshot.projectionVersion !== INDEXNOW_PROJECTION_VERSION || snapshot.origin !== INDEXNOW_ORIGIN || !/^[a-f0-9]{40}$/.test(snapshot.revision ?? '') || !snapshot.urls || typeof snapshot.urls !== 'object' || Array.isArray(snapshot.urls)) throw new Error('Invalid notification baseline snapshot or obsolete content projection; explicitly migrate the retained baseline before notifying.')
  if (!Object.keys(snapshot.urls).length || Object.keys(snapshot.urls).length > 10000) throw new Error('A real nonempty canonical baseline is required, never an empty historical seed.')
  for (const [url, hash] of Object.entries(snapshot.urls)) {
    if (canonicalNotificationUrl(new URL(url).pathname) !== url || !/^[a-f0-9]{64}$/.test(hash)) throw new Error('Invalid canonical notification fingerprint.')
  }
  if (snapshot.contentDigest !== digest(snapshot.urls)) throw new Error('Snapshot digest mismatch.')
  return snapshot
}

export function seedLedger(snapshot) {
  validateSnapshot(snapshot)
  return { schemaVersion: 1, origin: INDEXNOW_ORIGIN, baseline: snapshot, generations: {}, attempts: {} }
}

export function validateLedger(ledger) {
  if (ledger?.schemaVersion !== 1 || ledger.origin !== INDEXNOW_ORIGIN || !ledger.generations || !ledger.attempts || Array.isArray(ledger.generations) || Array.isArray(ledger.attempts)) throw new Error('A valid persisted ledger is required; missing state never resubmits historical URLs.')
  validateSnapshot(ledger.baseline)
  for (const [url, generation] of Object.entries(ledger.generations)) if (canonicalNotificationUrl(new URL(url).pathname) !== url || !Number.isSafeInteger(generation) || generation < 0) throw new Error('Invalid ledger generation.')
  for (const [id, attempt] of Object.entries(ledger.attempts)) if (!/^[a-f0-9]{64}$/.test(id) || !['prepared', 'accepted', 'key-validation-pending', 'rejected', 'unknown'].includes(attempt?.status)) throw new Error('Invalid notification receipt.')
  return ledger
}

export function createChangePlan(ledger, after) {
  validateLedger(ledger); validateSnapshot(after)
  if (Object.values(ledger.attempts).some(attempt => ['prepared', 'unknown'].includes(attempt.status))) throw new Error('An earlier dispatch has an unresolved prepared/unknown outcome. Review its receipt before any further notification.')
  const changes = [], suppressed = []
  for (const url of [...new Set([...Object.keys(ledger.baseline.urls), ...Object.keys(after.urls)])].sort()) {
    const previous = ledger.baseline.urls[url] ?? null, current = after.urls[url] ?? null
    if (previous === current) continue
    const type = previous === null ? 'added' : current === null ? 'deleted' : 'updated'
    const id = digest({ url, previous, current, type, generation: ledger.generations[url] ?? 0 })
    const change = { id, url, type, previous, current }
    // Any prepared/unknown request needs owner disposition, never blind retry.
    if (ledger.attempts[id]) suppressed.push({ ...change, priorStatus: ledger.attempts[id].status })
    else changes.push(change)
  }
  if (changes.length > 10000) throw new Error('IndexNow permits at most 10,000 URLs per request.')
  const baseDigest = ledger.baseline.contentDigest
  const plan = { schemaVersion: 1, origin: INDEXNOW_ORIGIN, fromRevision: ledger.baseline.revision, toRevision: after.revision, baseDigest, after, changes, suppressed }
  return { ...plan, id: digest({ baseDigest, afterDigest: after.contentDigest, changes }) }
}

export function checkpointAttempt(ledger, plan) {
  validateLedger(ledger)
  if (plan.baseDigest !== ledger.baseline.contentDigest) throw new Error('Ledger changed after the plan was prepared.')
  const expected = createChangePlan(ledger, plan.after)
  if (stableJson(expected) !== stableJson(plan)) throw new Error('Notification plan does not match the persisted baseline.')
  const next = structuredClone(ledger)
  for (const change of plan.changes) next.attempts[change.id] = { status: 'prepared', planId: plan.id, url: change.url, toRevision: plan.toRevision }
  if (!plan.changes.length && !plan.suppressed.length) next.baseline = plan.after
  return next
}

export function finishAttempt(checkpoint, plan, { status, error, retryAfter } = {}) {
  assertPreparedPlan(checkpoint, plan)
  const next = structuredClone(checkpoint)
  const accepted = status === 200 || status === 202
  for (const change of plan.changes) {
    if (next.attempts[change.id]?.status !== 'prepared' || next.attempts[change.id].planId !== plan.id) throw new Error('No durable prepared notification matches this dispatch.')
    next.attempts[change.id] = { ...next.attempts[change.id], status: status === 200 ? 'accepted' : status === 202 ? 'key-validation-pending' : status ? 'rejected' : 'unknown', httpStatus: status ?? null, ...(error ? { error } : {}), ...(retryAfter ? { retryAfter } : {}) }
    if (accepted) next.generations[change.url] = (next.generations[change.url] ?? 0) + 1
  }
  if (accepted) next.baseline = plan.after
  return next
}

export function assertPreparedPlan(checkpoint, plan) {
  validateLedger(checkpoint)
  const previous = structuredClone(checkpoint)
  for (const change of plan.changes) {
    const receipt = previous.attempts[change.id]
    if (receipt?.status !== 'prepared' || receipt.planId !== plan.id || receipt.url !== change.url || receipt.toRevision !== plan.toRevision) throw new Error('Prepared notification does not match its retained checkpoint.')
    delete previous.attempts[change.id]
  }
  if (stableJson(createChangePlan(previous, plan.after)) !== stableJson(plan)) throw new Error('Prepared plan was changed after its checkpoint.')
  return true
}

export function assertPublishedProof(proof, expectedRevision) {
  if (proof?.passed !== true || proof.identity?.passed !== true || proof.finalIdentity?.passed !== true || proof.identity.expectedCommit !== expectedRevision || proof.finalIdentity.expectedCommit !== expectedRevision || proof.identity.base !== INDEXNOW_ORIGIN || proof.finalIdentity.base !== INDEXNOW_ORIGIN || proof.content?.passed !== true || proof.content.sourceStable !== true || proof.content.manifest?.origin !== INDEXNOW_ORIGIN || !proof.content.reports?.length || proof.content.reports.some(report => report.passed !== true || report.base !== INDEXNOW_ORIGIN)) throw new Error('Exact successful production publication/content verification is required before notifying search engines.')
  if (!Array.isArray(proof.content.manifest.pages) || !proof.content.manifest.pages.length || proof.content.manifest.committedHead !== expectedRevision || proof.content.manifest.allContentMatchesCommittedHead !== true || proof.content.expectedRobots?.indexable !== true || proof.content.reports.some(report => !Array.isArray(report.pages) || report.pages.length !== proof.content.manifest.pages.length || report.pages.some(page => page.passed !== true) || report.sitemap?.passed !== true || !Array.isArray(report.drafts) || report.drafts.some(draft => draft.passed !== true))) throw new Error('Production indexing, exact committed content, every served page and sitemap must all pass before notification.')
  return true
}

export function validateProtocolKey(key) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9-]{8,128}$/.test(key)) throw new Error('Configure a real IndexNow protocol key and publish its exact root text file first.')
  return key
}

export function submissionBody(plan, key) {
  validateProtocolKey(key)
  if (!plan.changes.length || plan.changes.length > 10000) throw new Error('Only a nonempty bounded list of genuine changes can be submitted.')
  const urls = plan.changes.map(change => change.url)
  if (new Set(urls).size !== urls.length || urls.some(url => canonicalNotificationUrl(new URL(url).pathname) !== url)) throw new Error('Duplicate, noncanonical or foreign notification URL.')
  return { host: 'filecompresser.com', key, keyLocation: `${INDEXNOW_ORIGIN}/${key}.txt`, urlList: urls }
}
