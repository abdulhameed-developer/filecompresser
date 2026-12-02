# Single-owner workflow — approved policy applied, release pending

2 December 2026, Asia/Karachi. Repository: `abdulhameed-developer/filecompresser`.

The owner explicitly answered **“Approve policy change only.”** The following three changes were applied to the existing main-branch rule and independently read back:

| Setting | Before | Applied |
|---|---|---|
| Required approving reviews | 1 | 0 |
| Require another person to approve the most recent push | On | Off |
| Enforce retained protections for administrators/owner | Off | On |

The complete rule differs in exactly those three leaves. Required pull requests remain enabled through the existing non-null review-protection object. Strict CI `check` from GitHub Actions App 15368, up-to-date branches, resolved conversations, stale voluntary-approval dismissal and disabled force pushes/deletions remain unchanged. No bypass allowance was added or used. The optional Cloudflare-required-check proposal was not applied.

PR 8 is still **open and unmerged** at `8ef03ffddfb855445886ed490ceab4f73e154b29`. Its required CI and Cloudflare preview checks pass. GitHub reports the branch mergeable with a clean merge state. Main and production remain `329f13e`. There is no remaining independent-review prerequisite under the approved rule; a separate owner decision to release is still required.

## How the owner can release without another person

Use the normal PR → strict CI → actual protected preview → exact-source/output review → explicit owner release decision → normal merge sequence in [the prepared procedure](SINGLE-OWNER-RELEASE-PROPOSAL.md#owner-controlled-release-procedure). The owner must follow the retained PR/check rules too. Do not use a bypass, create another account, pretend to approve one's own PR as an independent reviewer, or request another reviewer username.

The policy change did **not** authorize a merge, production deployment, access invitation, credential change, Cloudflare setting change, CI change or compression-code change. Those actions have not been performed. Automatic production publishing still follows a later main merge; consequently merge authorization must be treated as a release decision.

This is an owner-controlled workflow with automated checks, not independent peer review. Administrators can still deliberately edit repository settings and CI definitions. The normal process provides protection against accidental direct pushes or skipped failing checks, not a guarantee against a compromised or malicious repository owner. [GitHub protection semantics](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).

## Additional independent verification

- Fresh dependency audit: PASS, production findings 0, critical 0. Existing development/backport findings retain their explicit disposition; no new exception is introduced.
- Hosted ordinary JPEG: actual download **159,240 bytes**, decoded JPEG **1280×1599**, SHA-256 `2cbf74ac695210626ab280b462f4d3b66290f5dec79acab8679c51e9ef880cc3`. Matches the accepted lab output.
- Hosted ordinary WebP: actual download **93,892 bytes**, decoded WebP **1280×575**, SHA-256 `7974bd3b020f08f396caad000fe28b8a358eef6c102f696f664bf073c3e65884`. Matches the accepted lab output.
- Neither hosted run opened Settings. These are two additional scoped file/output checks, not newly rerun full cross-browser suites; console logs for those two added runs were not separately collected.
- Independent runtime/hash/corpus readback: 14 scoped checks pass. The 108 provider records still cover 89 unique original/output hash pairs. The original full test/browser results remain bound to their exact source and are not relabeled as new runs.
- Fresh exact-final-source timing: **48/48 saved outputs** match expected hashes; cold/warm pairs reuse one worker. Three alternating baseline/final trials are source-bound to 329f13e and 8ef03ff/de11b43 before and after. Earlier candidate receipts remain unchanged. Initialization/decoding/encoding/verification are included together; page navigation and input/output serialization are excluded. No reliable p95 from three samples or peak-memory/field improvement is claimed. [Timing receipt](release-proposals/2026-12-02/final-source-timing-summary.json).

| Fixture | Baseline cold / warm median ms | Final cold / warm median ms |
|---|---:|---:|
| Portrait JPEG | 691 / 601 | 673 / 507 |
| Photographic PNG | 1,591 / 1,326 | 3,913 / 3,176 |
| Transparent PNG | 1,299 / 680 | 1,924 / 1,428 |
| Photographic WebP | 280 / 209 | 249 / 211 |

PNG's stronger reduction still costs more processing time. These four cases do not establish a universal speed promise.

Fresh local PNG Lighthouse 13.6.0 audits complete without runtime errors: mobile **98 performance / 100 accessibility / 100 best practices**, desktop **100 / 100 / 100**. Mobile FCP/LCP are 1.826 s, TBT 73.5 ms, CLS 0; desktop FCP/LCP 0.430 s, TBT 6 ms, CLS 0. The mobile CPU-calibration warning and unused-CSS/JS, cache and render-blocking opportunities remain in the raw evidence; no score-selected rerun or tuning occurred. SEO is excluded because this review export is deliberately noindex. Source and served assets stay unchanged. These are local shared-host lab results, not live or field scores. [Local audit receipt](release-proposals/2026-12-02/local-png-lighthouse-summary.json).

## Quality and release limitations remain

Native crops of two landscape WebP cases show softer fine texture than the larger competitor outputs. Their RGB SSIM is .909970 versus .933954 and .949218 versus .980304; corresponding luma MS-SSIM is .988204 versus .992092 and .991798 versus .996596. Smaller files do not establish equivalent-quality superiority. No encoder change was made while preserving this candidate.

The two-scene photographic corpus, unidentified exact owner sample, physical-device/full alternate-browser gaps, other fresh Lighthouse routes/production/field gaps and earlier preview transport failures remain qualified. These are not cured by a repository policy change. The candidate must not be described as universally superior or fully production-verified.

Before any future approved publication, make a separate release decision using these limitations and the exact current candidate. After publication, verify the exact public release and real downloaded outputs. No production verification of Phase 5 is claimed yet.

## Recovery and evidence

The before snapshot, original proposal and static dry run remain preserved in `docs/release-proposals/2026-12-02/`. The applied record adds the exact after snapshot and independent three-field comparison. Restoring the former rule would need explicit authorization; it is not an automatic reason to relax safeguards.

Raw API/readback, native browser screenshots, new output downloads and metric comparisons are retained locally under the candidate workspace's `.qa-results/phase5/owner-workflow/`. The verified candidate and its source/benchmark recovery archives remain unchanged. This documentation checkpoint is on a separate local branch and has not been pushed or deployed.
