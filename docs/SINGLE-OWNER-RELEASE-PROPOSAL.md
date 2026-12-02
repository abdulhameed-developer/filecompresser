# Single-owner release procedure — original proposal

**Later updates:** the owner approved the three-setting minimum policy and it was applied with exact and independent readbacks. That approval was policy-only. The owner subsequently authorized normal protected PR merges, safe reconciliation and existing automatic production deployment after fresh exact-head gates. [Current applied status and release boundary](SINGLE-OWNER-RELEASE-STATUS.md), [final reconciliation](FINAL-GITHUB-MAIN-RECONCILIATION.md). The original proposal below is retained as a historical decision record; statements about unavailable release authorization describe its preparation time. Optional policy/hosting changes remain unapplied.

2 December 2026, Asia/Karachi. Repository: `abdulhameed-developer/filecompresser`.

At proposal preparation, PR 8 was open at `8ef03ffddfb855445886ed490ceab4f73e154b29`, main and production were `329f13e`, and no setting had changed. The later approved policy update is recorded separately above. This original proposal was prepared on a separate local documentation branch with the then-verified compression candidate unchanged. The later authorized WebP correction, fresh checks and actual release are tracked separately.

The owner has no independent reviewer available. Do not request another username, invite arbitrary people, create another account, fabricate approval or use a merge bypass.

## Historical recommended policy

Keep normal pull requests and automated quality gates, but replace the unavailable independent-review requirement with an explicit owner release decision. GitHub documents that a required pull request need not require approval, and its classic protection API accepts zero required approving reviews. Keep the existing review-protection object; do not delete it. [Required pull requests](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-a-pull-request-before-merging), [classic review protection API](https://docs.github.com/en/rest/branches/branch-protection?apiVersion=2026-03-10#update-pull-request-review-protection).

| Control on main | Before approval | Proposed minimum |
|---|---|---|
| Require a pull request | On | Keep on |
| Required approving reviews | 1 | **0** |
| Require another person to approve the latest push | On | **Off** |
| Apply the retained rules to administrators/owner | Off | **On** |
| Dismiss stale voluntary approvals | On | Keep on |
| Require Code Owner review | Off | Keep off |
| Require CI `check`, GitHub Actions App 15368 | On | Keep on, same source pin |
| Require branch to be up to date | On | Keep on |
| Resolve review conversations | On | Keep on |
| Allow force pushes / branch deletion | Off / off | Keep off / off |
| Automatic GitHub PR merge | Off | Keep off |
| Other rule fields | Existing values | Preserve exactly |

Only three policy values change. Admin enforcement strengthens the controls retained for the owner. It does not prevent an administrator from deliberately editing repository settings later. [Administrator enforcement and strict checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).

This removes independent peer-review assurance. Automation and the owner's release decision replace that process; they are not described as independent review. A compromised owner account or deliberately weakened CI remains a risk because that owner controls the repository and its settings.

## Exact application scope, after explicit approval

The complete before snapshot and proposed requests are in [the local proposal package](release-proposals/2026-12-02/owner-policy-proposal.json). The recommended requests are:

1. Enable admin enforcement using the existing rule's `enforce_admins` subresource. Read back that it is enabled.
2. PATCH the existing `required_pull_request_reviews` subresource with only:

`` `json
{
  "required_approving_review_count": 0,
  "require_last_push_approval": false
}
`` `

3. Read back the entire rule. Confirm the PR requirement still exists, the strict check retains App 15368, conversation resolution and stale dismissal remain enabled, force pushes/deletions remain disabled, and no other setting changed.

Before any write, recheck the saved rule against the live rule. Stop if it drifted. Do not delete the protection object, use a bypass allowance or merge as part of this change. A rollback snapshot is prepared; restoring it would require explicit authorization rather than silently relaxing protections to finish.

Approval of this policy would authorize only these settings changes. It would **not** authorize merging PR 8, publishing production, changing Cloudflare settings, adding users, adding credentials or changing the compression implementation.

## Owner-controlled release procedure

1. Work on a review branch and open a PR. Preserve CMS edits and recovery checkpoints; do not force-push main.
2. Wait for CI on the exact latest candidate, with the branch up to date. Failed, cancelled or missing required CI blocks the normal merge.
3. Obtain a real successful protected Cloudflare preview. Use an allowed preview branch; a skipped or absent preview does not satisfy this procedure.
4. Inspect the preview's exact source marker, no selected private drafts and noindex/access protection. Exercise the changed tools with real controlled inputs, download actual outputs and compare their hashes/format/dimensions/quality.
5. Read the exact diff and current limitations, verify the recovery bundle, and record the candidate SHA. A new push requires fresh CI/preview verification. Confirm that the owner release authorization covers that exact candidate or the expressly authorized, verified correction; otherwise obtain a new release decision.
6. The owner explicitly authorizes the **normal** merge for that exact SHA. This is a release decision, not a self-approving GitHub review. No bypass checkbox is used.
7. Cloudflare currently publishes main automatically. After an authorized merge, verify main CI, the production build/deployment, public release identity, CMS content and real output downloads. A merged or built commit alone is not a successful publication. [Cloudflare Git publishing](https://developers.cloudflare.com/pages/configuration/git-integration/).

Current CI already runs workflow validation, source/dependency checks, lint, types, tests, CMS/static build, export checks and packaging. Its token defaults to read-only; it cannot publish or approve PRs. Cloudflare separately runs its build gates. No CI or credential change is proposed.

## Options considered

**Require Cloudflare's check as an additional branch gate:** the current `Cloudflare Pages` check is verified against App 85455 (`cloudflare-workers-and-pages`). An exact optional status-check patch is included in the package but is **outside the recommended minimum and outside its approval scope**. A new branch not included in Cloudflare's preview allowlist can have no such check and remain blocked. GitHub also accepts neutral/skipped required conclusions, so this name alone would not prove a real successful deployment. The owner must still verify the actual preview. No allowlist expansion is proposed.

**A separate owner-approved deployment job:** GitHub environment protection can request the owner's approval with self-review prevention left off. That would be an owner authorization gate, not independent review. However, the existing `production` environment has no protection rules and the Cloudflare Git integration publishes outside such a job. Adding a reviewer there alone would not gate publication. A real separate deploy button would require a separately approved publishing redesign: disable automatic production publishing, build an exact approved commit, wire the real publisher to the environment and scope its credentials. That is unnecessary for the recommended normal-merge workflow. [GitHub environment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

**Keep one approval, create a second account or invite a stranger:** rejected. There is no available trusted reviewer; another identity controlled by the same author is not independent review.

## Verification and limits

Existing exact-candidate CI 46833334398 and protected deployment `3d8e60cf-4473-4cb5-b5a0-5c3874db38ef` pass. The original 1,659-test result and browser/output evidence remain bound to the unchanged source; they are not relabeled as newly rerun tests. A fresh dependency audit passes with zero production/critical findings and the documented development/backport disposition.

The 33-fixture corpus, eight JPEG photo variants from two source scenes, missing exact owner sample, limited physical-device/browser coverage and retained preview transport failures keep their existing limits. Smaller WebP outputs do not establish equivalent-quality superiority over every competitor; the accompanying readiness audit records that distinction. These limitations are not removed by changing GitHub policy. Production verification remains pending because no merge/publication is authorized.
