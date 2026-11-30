import { spawnSync, execFileSync } from 'node:child_process'
import { buildReviewPreview } from './build.mjs'
import { PRODUCTION_ORIGIN, reviewBuildPolicy } from './policy.mjs'

const branch = process.env.CF_PAGES_BRANCH
if (process.env.CF_PAGES !== '1' || !branch) throw new Error('The Pages dispatcher requires actual Cloudflare branch metadata.')
const run = args => {
  const result = spawnSync(args[0], args.slice(1), { stdio: 'inherit' })
  if (result.error || result.status !== 0) throw new Error(`Build gate failed: ${args.join(' ')}`)
}
try {
  if (branch === 'main') {
    if (process.env.NEXT_PUBLIC_SITE_URL !== PRODUCTION_ORIGIN || process.env.NEXT_PUBLIC_ENABLE_INDEXING !== 'true' || process.env.FILECOMPRESSER_REVIEW_PREVIEW === 'true') throw new Error('Production must use its verified canonical origin/indexing configuration, never review settings.')
    run(['npm', 'run', 'deploy:check'])
  } else {
    const origin = process.env.CF_PAGES_URL
    const accessVerified = process.env.FILECOMPRESSER_REVIEW_ACCESS_VERIFIED === 'true'
    const publishedOnlyBootstrap = !accessVerified
    reviewBuildPolicy({ branch, origin, accessVerified, publishedOnlyBootstrap })
    if (publishedOnlyBootstrap) console.log('Published-only preview bootstrap: draft rendering is disabled until anonymous denial and owner Access login are verified. Any requested draft selection is ignored.')
    // Obtain the actual main comparison point without exposing Git credentials.
    try { execFileSync('git', ['fetch', '--no-tags', 'origin', 'main:refs/remotes/origin/main'], { stdio: 'pipe' }) }
    catch { throw new Error('Cannot read the main baseline for review. No draft artifact was produced.') }
    for (const args of [['node', 'scripts/check-codec-release.mjs'], ['node', 'scripts/check-source-secrets.mjs'], ['npm', 'run', 'audit:dependencies'], ['npm', 'run', 'lint'], ['npm', 'run', 'typecheck'], ['npm', 'test'], ['node', 'scripts/check-cms-inputs.mjs'], ['node', 'scripts/check-cms-content.mjs'], ['npm', 'run', 'check:editorial']]) run(args)
    const drafts = publishedOnlyBootstrap ? [] : process.env.FILECOMPRESSER_REVIEW_DRAFTS ? JSON.parse(process.env.FILECOMPRESSER_REVIEW_DRAFTS) : undefined
    buildReviewPreview({ branch, origin, accessVerified, publishedOnlyBootstrap, draftSlugs: drafts, outputDirectory: 'out' })
  }
} catch (error) { console.error(error instanceof Error ? error.message : 'Pages build refused.'); process.exitCode = 1 }
