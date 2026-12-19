import { createHash } from 'node:crypto'
import { stableJson } from '../indexnow/core.mjs'

export const CMS_REPOSITORY = 'abdulhameed-developer/filecompresser'
const PREFIX = `/repos/${CMS_REPOSITORY}`
const SHA = /^[a-f0-9]{40}$/
const DIGEST = /^[a-f0-9]{64}$/
const sha = value => { if (!SHA.test(value ?? '')) throw new Error('GitHub must return an exact immutable Git identity.'); return value }
const number = value => { if (!Number.isSafeInteger(value) || value < 1) throw new Error('A positive GitHub identity is required.'); return value }
const blobHash = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
const branchFor = batchId => `cms-publish/${batchId.slice(0, 24)}`
const messageFor = pending => `Publish CMS batch ${pending.batchId}\n\nAuthoring source: ${pending.sourceRevision}\nPublic digest: ${pending.publicDigest}\nCaptured main: ${pending.baseMain}`
const serviceIdentity = 'FileCompresser CMS Publisher'
const serviceEmail = 'cms-publisher@users.noreply.github.com'
const candidatePath = relative => typeof relative === 'string' && !/[\\\u0000-\u001f\u007f]/.test(relative) && relative.split('/').every(part => part && !part.startsWith('.')) && (/^content\/(?:home|tools|pages|posts|settings|redirects)\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(relative) || /^public\/uploads\/.+\.(?:avif|gif|jpe?g|png|webp)$/i.test(relative))

function validatePending(pending, { candidate = false } = {}) {
  if (!DIGEST.test(pending?.batchId ?? '') || !DIGEST.test(pending.publicDigest ?? '') || pending.branch !== branchFor(pending.batchId)) throw new Error('A retained repository-scoped CMS batch is required.')
  for (const identity of [pending.sourceRevision, pending.baseMain, pending.candidateTree]) sha(identity)
  if (candidate || pending.candidateRevision !== null) sha(pending.candidateRevision)
  if (!Array.isArray(pending.expectedPaths) || pending.expectedPaths.length < 1 || pending.expectedPaths.length > 10000) throw new Error('A bounded nonempty candidate inventory is required.')
  const names = new Set()
  for (const entry of pending.expectedPaths) {
    if (!candidatePath(entry.path) || names.has(entry.path)) throw new Error('Unexpected or duplicate CMS candidate path.')
    if (entry.oid !== null) sha(entry.oid)
    names.add(entry.path)
  }
  if (pending.prNumber !== null) number(pending.prNumber)
  if (pending.mergeRevision !== null) sha(pending.mergeRevision)
}

function commitIdentity(commit, expectedSha) {
  if (sha(commit?.sha) !== expectedSha || !commit.tree || !Array.isArray(commit.parents)) throw new Error('GitHub returned a different commit object.')
  sha(commit.tree.sha); for (const parent of commit.parents) sha(parent.sha)
  return commit
}
function candidateCommit(commit, pending) {
  commitIdentity(commit, sha(commit.sha))
  if (commit.tree.sha !== pending.candidateTree || commit.parents.length !== 1 || commit.parents[0].sha !== pending.baseMain || commit.message !== messageFor(pending)) throw new Error('Existing CMS candidate has an unexpected tree, parent or batch identity; never overwrite it.')
  return commit.sha
}
function assertPr(pr, pending) {
  number(pr?.number)
  if (pr.number !== pending.prNumber || pr.head?.repo?.full_name !== CMS_REPOSITORY || pr.base?.repo?.full_name !== CMS_REPOSITORY || pr.base.ref !== 'main' || pr.head.ref !== pending.branch || sha(pr.head.sha) !== pending.candidateRevision || pr.draft !== false || !['open', 'closed'].includes(pr.state)) throw new Error('Pull request does not match the exact captured CMS candidate in this repository.')
  sha(pr.base.sha)
  return pr
}

/** All requests are injected authenticated REST calls. No token is persisted,
 * no protection settings are edited and no ref is ever overwritten or forced.
 * A caller must checkpoint pending intent before invoking any write method. */
export function createPublishingGitHub({ request, repository = CMS_REPOSITORY }) {
  if (typeof request !== 'function' || repository !== CMS_REPOSITORY) throw new Error('The publisher is restricted to the FileCompresser repository.')
  const getCommit = async identity => commitIdentity(await request('GET', `${PREFIX}/git/commits/${sha(identity)}`), identity)
  const reference = async branch => {
    try {
      const ref = await request('GET', `${PREFIX}/git/ref/heads/${branch}`)
      if (ref.ref !== `refs/heads/${branch}` || ref.object?.type !== 'commit') throw new Error('Unexpected CMS candidate reference.')
      return sha(ref.object.sha)
    } catch (error) { if (error.status === 404) return null; throw error }
  }

  async function ensureCandidate(pending, prepared) {
    validatePending(pending)
    if (!prepared || prepared.publicChanged !== true || prepared.sourceRevision !== pending.sourceRevision || prepared.mainRevision !== pending.baseMain || prepared.candidateTree !== pending.candidateTree || prepared.candidateCapture?.publicDigest !== pending.publicDigest || !Array.isArray(prepared.changes)) throw new Error('Prepared source differs from the retained batch; no candidate may be published.')
    let total = 0
    const changes = prepared.changes.map(change => {
      if (!candidatePath(change.path) || change.mode !== '100644') throw new Error('Candidate contains a non-editorial path or executable mode.')
      if (change.content === null) return { path: change.path, oid: null, bytes: null }
      if (typeof change.content !== 'string') throw new Error('Candidate content must use explicit base64 bytes.')
      const bytes = Buffer.from(change.content, 'base64')
      const limit = change.path.startsWith('content/') ? 2 * 1024 * 1024 : 10 * 1024 * 1024
      if (bytes.toString('base64') !== change.content || bytes.length < 1 || bytes.length > limit || (total += bytes.length) > 64 * 1024 * 1024) throw new Error('Candidate content exceeds the bounded editorial inventory.')
      const oid = blobHash(bytes)
      if (change.oid !== undefined && change.oid !== oid) throw new Error('Candidate bytes do not match their recorded Git blob.')
      return { path: change.path, oid, bytes }
    })
    const expected = changes.map(({ path, oid }) => ({ path, oid })).sort((a, b) => a.path.localeCompare(b.path))
    if (stableJson(expected) !== stableJson([...pending.expectedPaths].sort((a, b) => a.path.localeCompare(b.path)))) throw new Error('Prepared paths or bytes differ from the checkpointed candidate inventory.')
    const base = await getCommit(pending.baseMain)
    if (base.tree.sha === pending.candidateTree) throw new Error('The candidate tree is unchanged; no publishing branch or PR is necessary.')
    const existing = await reference(pending.branch)
    if (existing) {
      if (pending.candidateRevision && pending.candidateRevision !== existing) throw new Error('CMS candidate branch moved unexpectedly; preserve it for investigation.')
      candidateCommit(await getCommit(existing), pending)
      return { ...pending, candidateRevision: existing }
    }
    if (pending.candidateRevision) throw new Error('The retained CMS candidate reference disappeared; do not recreate it blindly.')
    const source = await getCommit(pending.sourceRevision)
    const date = source.committer?.date ?? source.author?.date
    if (typeof date !== 'string' || !Number.isFinite(Date.parse(date))) throw new Error('Captured source has no valid deterministic commit timestamp.')
    const identity = { name: serviceIdentity, email: serviceEmail, date: new Date(date).toISOString() }
    const treeEntries = []
    for (const change of changes) {
      if (change.bytes) {
        const response = await request('POST', `${PREFIX}/git/blobs`, { content: change.bytes.toString('base64'), encoding: 'base64' })
        if (sha(response.sha) !== change.oid) throw new Error('GitHub blob hash differs from the exact validated bytes.')
      }
      treeEntries.push({ path: change.path, mode: '100644', type: 'blob', sha: change.oid })
    }
    const tree = await request('POST', `${PREFIX}/git/trees`, { base_tree: base.tree.sha, tree: treeEntries })
    if (sha(tree.sha) !== pending.candidateTree) throw new Error('GitHub candidate tree differs from the locally validated exact source tree.')
    const created = await request('POST', `${PREFIX}/git/commits`, { message: messageFor(pending), tree: tree.sha, parents: [pending.baseMain], author: identity, committer: identity })
    const candidate = sha(created.sha)
    candidateCommit(await getCommit(candidate), pending)
    try {
      const ref = await request('POST', `${PREFIX}/git/refs`, { ref: `refs/heads/${pending.branch}`, sha: candidate })
      if (ref.ref !== `refs/heads/${pending.branch}` || sha(ref.object?.sha) !== candidate) throw new Error('GitHub did not acknowledge the captured candidate branch.')
    } catch (error) {
      // A concurrent create or unknown transport result is recovered by readback.
      // There is deliberately no PATCH ref operation anywhere in this adapter.
      const recovered = await reference(pending.branch)
      if (recovered !== candidate) throw error
      candidateCommit(await getCommit(recovered), pending)
    }
    return { ...pending, candidateRevision: candidate }
  }

  async function ensurePr(pending) {
    validatePending(pending, { candidate: true })
    const rows = []
    for (let page = 1; page <= 10; page++) {
      const query = new URLSearchParams({ state: 'all', head: `abdulhameed-developer:${pending.branch}`, base: 'main', per_page: '100', page: String(page) })
      const result = await request('GET', `${PREFIX}/pulls?${query}`)
      if (!Array.isArray(result)) throw new Error('Cannot verify the full existing CMS pull-request inventory.')
      rows.push(...result)
      if (result.length < 100) break
      if (page === 10) throw new Error('CMS pull-request inventory is unexpectedly large; do not create a duplicate.')
    }
    if (rows.length > 1) throw new Error('Multiple CMS batch pull requests exist; reconcile them before publishing.')
    if (rows.length === 1) {
      const numberFound = number(rows[0].number)
      if (pending.prNumber && pending.prNumber !== numberFound) throw new Error('Retained CMS pull-request identity changed.')
      const next = { ...pending, prNumber: numberFound }
      const pr = assertPr(await request('GET', `${PREFIX}/pulls/${numberFound}`), next)
      if (pr.state === 'closed' && pr.merged !== true) throw new Error('The CMS batch pull request was closed without merging; retain it for owner review.')
      return next
    }
    if (pending.prNumber) throw new Error('Retained CMS pull request is missing; do not create a replacement blindly.')
    const pr = await request('POST', `${PREFIX}/pulls`, {
      title: `Publish CMS content batch ${pending.batchId.slice(0, 12)}`,
      head: pending.branch, base: 'main', draft: false, maintainer_can_modify: false,
      body: `Consolidated validated CMS publication.\n\n- Batch: \`${pending.batchId}\`\n- Captured authoring source: \`${pending.sourceRevision}\`\n- Captured main: \`${pending.baseMain}\`\n- Public digest: \`${pending.publicDigest}\`\n\nOnly the captured source is included. Later saves remain pending. Existing strict CI and protected normal merge remain required.`,
    })
    const next = { ...pending, prNumber: number(pr.number) }
    assertPr(pr, next)
    return next
  }

  async function inspectPr(pending) {
    validatePending(pending, { candidate: true }); number(pending.prNumber)
    const pr = assertPr(await request('GET', `${PREFIX}/pulls/${pending.prNumber}`), pending)
    const result = { prNumber: pr.number, state: pr.state, merged: pr.merged === true, headRevision: pr.head.sha, baseRevision: pr.base.sha, mergeRevision: null, mergeBase: null, checksPassed: false, checksFailed: false, mergeable: pr.mergeable === true, mergeableState: pr.mergeable_state ?? 'unknown', draft: pr.draft, url: `https://github.com/${CMS_REPOSITORY}/pull/${pr.number}`, ciRunId: null }
    if (pr.merged === true) {
      const merge = await getCommit(sha(pr.merge_commit_sha))
      if (merge.parents.length !== 2 || merge.parents[0].sha !== pending.baseMain || merge.parents[1].sha !== pending.candidateRevision || merge.tree.sha !== pending.candidateTree || pending.mergeRevision && pending.mergeRevision !== merge.sha) throw new Error('Merged batch differs from the expected normal merge ancestry or content.')
      result.mergeRevision = merge.sha; result.mergeBase = merge.parents[0].sha
    }
    const checks = []
    for (let page = 1; page <= 10; page++) {
      const response = await request('GET', `${PREFIX}/commits/${pending.candidateRevision}/check-runs?filter=latest&per_page=100&page=${page}`)
      if (!Array.isArray(response?.check_runs)) throw new Error('Cannot verify the required CI check inventory.')
      checks.push(...response.check_runs)
      if (response.check_runs.length < 100) break
      if (page === 10) throw new Error('Required check inventory is unexpectedly large.')
    }
    const eligible = checks.filter(check => check.name === 'check' && check.app?.id === 15368 && check.head_sha === pending.candidateRevision)
    // Equal-timestamp ambiguity is not resolved using opaque numeric IDs.
    eligible.sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
    if (!eligible.length || !Number.isFinite(Date.parse(eligible[0].started_at)) || eligible.length > 1 && Date.parse(eligible[0].started_at) === Date.parse(eligible[1].started_at)) return result
    const check = eligible[0]
    const match = /^https:\/\/github\.com\/abdulhameed-developer\/filecompresser\/actions\/runs\/([1-9][0-9]*)(?:\/job\/[1-9][0-9]*)?$/.exec(check.details_url ?? '')
    if (!match) return result
    const run = await request('GET', `${PREFIX}/actions/runs/${match[1]}`)
    if (String(run.id) !== match[1] || run.repository?.full_name !== CMS_REPOSITORY || run.head_repository?.full_name !== CMS_REPOSITORY || run.head_sha !== pending.candidateRevision || run.head_branch !== pending.branch || run.event !== 'pull_request' || run.path !== '.github/workflows/ci.yml' || run.check_suite_id !== check.check_suite?.id || !Array.isArray(run.pull_requests) || run.pull_requests.length > 0 && !run.pull_requests.some(item => item.number === pending.prNumber)) return result
    result.ciRunId = run.id
    result.checksPassed = check.status === 'completed' && check.conclusion === 'success' && run.status === 'completed' && run.conclusion === 'success'
    result.checksFailed = check.status === 'completed' && check.conclusion !== 'success' || run.status === 'completed' && run.conclusion !== 'success'
    return result
  }

  const descendant = async (base, head) => {
    if (base === head) return true
    const comparison = await request('GET', `${PREFIX}/compare/${sha(base)}...${sha(head)}`)
    return comparison.status === 'ahead' && comparison.base_commit?.sha === base && comparison.merge_base_commit?.sha === base
  }
  const leafTree = async identity => {
    const response = await request('GET', `${PREFIX}/git/trees/${sha(identity)}?recursive=1`)
    if (response.sha !== identity || response.truncated !== false || !Array.isArray(response.tree) || response.tree.length > 100000) throw new Error('Cannot authenticate the complete branch-update source tree.')
    const output = new Map()
    for (const item of response.tree) {
      sha(item.sha)
      if (item.type === 'tree') continue
      if (typeof item.path !== 'string' || output.has(item.path)) throw new Error('Unexpected duplicate branch-update tree path.')
      output.set(item.path, { oid: item.sha, type: item.type, mode: item.mode })
    }
    return output
  }

  /** Read-only plan. Runtime MUST durably retain this exact intent before the
   * single normal update-branch attempt; another content snapshot is not read. */
  async function planCandidateUpdate(pending) {
    validatePending(pending, { candidate: true }); number(pending.prNumber)
    if (pending.updateIntent) throw new Error('An earlier base-update intent must be reconciled first.')
    const pr = assertPr(await request('GET', `${PREFIX}/pulls/${pending.prNumber}`), pending)
    if (pr.state !== 'open' || pr.merged === true || pr.mergeable_state !== 'behind') throw new Error('Only an open strictly-behind captured PR may plan a normal base update.')
    const currentMain = await reference('main')
    // GitHub can retain the PR's captured base SHA until its head is updated.
    // Accept only that exact retained base or the independently read live ref;
    // the live ref still must be a verified descendant before planning a write.
    if (!currentMain || ![pending.baseMain, currentMain].includes(pr.base.sha) || currentMain === pending.baseMain || !await descendant(pending.baseMain, currentMain)) throw new Error('Current main is not a verified descendant of the captured base.')
    const base = await getCommit(currentMain)
    return { ...pending, preparedMain: pending.preparedMain ?? pending.baseMain, updateIntent: { oldHead: pending.candidateRevision, oldTree: pending.candidateTree, oldBase: pending.baseMain, newBase: currentMain, newBaseTree: base.tree.sha } }
  }

  /** Default is recovery/read-only. The caller may submit=true exactly once,
   * immediately after saving a new intent. A crashed/unknown asynchronous send
   * never becomes an automatic second send. Its eventual head is verified by
   * immutable ancestry AND every leaf, not a successful API response alone. */
  async function updateCandidateBase(pending, { submit = false } = {}) {
    validatePending(pending, { candidate: true }); number(pending.prNumber)
    const intent = pending.updateIntent
    if (!intent || intent.oldHead !== pending.candidateRevision || intent.oldTree !== pending.candidateTree || intent.oldBase !== pending.baseMain) throw new Error('A durable exact base-update intent is required.')
    for (const identity of [intent.oldHead, intent.oldTree, intent.oldBase, intent.newBase, intent.newBaseTree]) sha(identity)
    let pr = await request('GET', `${PREFIX}/pulls/${pending.prNumber}`)
    assertPr(pr, { ...pending, candidateRevision: sha(pr.head?.sha) })
    if (pr.state !== 'open' || pr.merged === true) throw new Error('Cannot update a closed or already merged batch.')
    if (pr.head.sha === intent.oldHead && submit) {
      if (await reference('main') !== intent.newBase || ![intent.oldBase, intent.newBase].includes(pr.base.sha)) throw Object.assign(new Error('Main moved before the normal update request; retain the unsent intent for safe replanning.'), { code: 'BASE_UPDATE_NOT_SENT' })
      try {
        await request('PUT', `${PREFIX}/pulls/${pending.prNumber}/update-branch`, { expected_head_sha: intent.oldHead })
      } catch (error) {
        // Even an unknown response can have committed. Readback below is the
        // only success signal; the intent remains pending if no new head exists.
        if (error.status && error.status < 500 && error.status !== 429) throw error
      }
      pr = await request('GET', `${PREFIX}/pulls/${pending.prNumber}`)
      assertPr(pr, { ...pending, candidateRevision: sha(pr.head?.sha) })
    }
    if (pr.head.sha === intent.oldHead) return { ...pending, stage: 'AWAITING_BASE_UPDATE' }
    const nextHead = sha(pr.head.sha), updated = await getCommit(nextHead)
    if (updated.parents.length !== 2 || updated.parents[0].sha !== intent.oldHead) throw new Error('The updated branch does not preserve the exact previous candidate ancestry.')
    const actualBase = updated.parents[1].sha, currentMain = await reference('main')
    if (!currentMain || !await descendant(intent.newBase, actualBase) || !await descendant(actualBase, currentMain)) throw new Error('The branch update incorporated a source outside protected main history.')
    const base = await getCommit(actualBase)
    if (actualBase === intent.newBase && base.tree.sha !== intent.newBaseTree) throw new Error('The planned main source tree changed unexpectedly.')
    const [mainFiles, candidateFiles] = await Promise.all([leafTree(base.tree.sha), leafTree(updated.tree.sha)])
    const expected = new Map(pending.expectedPaths.map(item => [item.path, item.oid]))
    for (const name of new Set([...mainFiles.keys(), ...candidateFiles.keys(), ...expected.keys()])) {
      const actual = candidateFiles.get(name)
      if (expected.has(name)) {
        const oid = expected.get(name)
        if (oid === null ? actual !== undefined : !actual || actual.type !== 'blob' || actual.mode !== '100644' || actual.oid !== oid) throw new Error('The normal branch update changed a captured B editorial blob.')
      } else if (stableJson(actual) !== stableJson(mainFiles.get(name))) throw new Error('The normal branch update introduced changes outside captured B and protected main.')
    }
    return { ...pending, preparedMain: pending.preparedMain ?? intent.oldBase, baseMain: actualBase, candidateRevision: nextHead, candidateTree: updated.tree.sha, mergeBase: null, updateIntent: null, stage: 'AWAITING_CHECKS' }
  }

  async function merge(pending) {
    const current = await inspectPr(pending)
    if (current.merged) return { ...pending, mergeRevision: current.mergeRevision, mergeBase: current.mergeBase }
    if (current.state !== 'open' || !current.checksPassed || !current.mergeable || current.mergeableState !== 'clean' || current.baseRevision !== pending.baseMain) throw new Error('Normal protected merge is not ready; preserve the pending batch and its required checks.')
    const response = await request('PUT', `${PREFIX}/pulls/${pending.prNumber}/merge`, { sha: pending.candidateRevision, merge_method: 'merge' })
    if (response.merged !== true) throw new Error('GitHub did not confirm a normal protected merge; keep the batch pending.')
    const verified = await inspectPr(pending)
    if (!verified.merged || verified.mergeRevision !== sha(response.sha)) throw new Error('Normal merge readback differs from the acknowledged production source.')
    return { ...pending, mergeRevision: verified.mergeRevision, mergeBase: verified.mergeBase }
  }

  return { ensureCandidate, ensurePr, inspectPr, planCandidateUpdate, updateCandidateBase, merge }
}
