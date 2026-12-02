# Single-owner workflow — retained policy and authorized release process

2 December 2026, Asia/Karachi. Repository: `abdulhameed-developer/filecompresser`.

The owner explicitly answered **“Approve policy change only.”** The following three changes were applied to the existing main-branch rule and independently read back:

| Setting | Before | Applied |
|---|---|---|
| Required approving reviews | 1 | 0 |
| Require another person to approve the most recent push | On | Off |
| Enforce retained protections for administrators/owner | Off | On |

The complete rule differs in exactly those three leaves. Required pull requests remain enabled through the existing non-null review-protection object. Strict CI `check` from GitHub Actions App 15368, up-to-date branches, resolved conversations, stale voluntary-approval dismissal and disabled force pushes/deletions remain unchanged. No bypass allowance was added or used. The optional Cloudflare-required-check proposal was not applied.

## Current release authorization and verification boundary

The earlier policy-only approval did not authorize a merge. The owner has since separately authorized the complete repository reconciliation, **normal protected merge-commit release of PR 8**, and existing automatic Cloudflare production publishing after all exact-head verification gates pass. That release authorization also permits a material quality correction with fresh tests, benchmarks, CI and protected preview. It does not authorize bypass, force push, security-policy changes, arbitrary access invitations or local-editor deployment.

The original observed PR 8 head was `8ef03ffddfb855445886ed490ceab4f73e154b29` (11 original commits). The authorized WebP texture correction is `50b8756b15f89b60b2b9fedcd027860f239cb4b9`; the evidence checkpoint is `98a6081026d6beaf4d530fd32bcaf08a96f84449`. Historical 8ef check/preview results do not satisfy a new head's gates. The normal merge must use an expected-head safeguard and preserve all 11 original commits plus authorized follow-ups.

**Current release outcome:** PR 8 merged normally on expected head `98a6081026d6beaf4d530fd32bcaf08a96f84449`, producing `dab8efa0eceff8b3fc19ad096a3dfcb9c04ce3d0` at 2026-12-02T11:36:31Z. Two parents, all 11 original commits plus two follow-ups, checkpoint ancestry and approved-tree equality pass independent Git readback. Its exact candidate CI 46871861065 and protected preview/native WebP output passed before merge. Main CI 46872894068 and Cloudflare production deployment `f31296dd-4c76-44f0-bbf3-6308833df2d7` pass on exact M. Public HTTP 200 release identity and all 28 served views/27 canonicals pass source-bound publication verification, artifact 15597389616. Actual production 33-file ZIP+five individual downloads and 9/9 Target cases pass; a separate native five-file ZIP and owned Tina unpublished Save→Git→reload/reopen also pass, with original 29 records unchanged. Seven original stale branches and the owned QA branch are safely retired with recovery/head/deletion readbacks; four original branches are retained, including active TinaCMS and both unique experiments. The final verification tag records the later reconciliation-main publication, exact SHA and safe active-branch synchronization after those checks actually pass; this document is authored before its own merge. A non-required IndexNow workflow failed closed before dispatch(requestCount 0); the identified artifact-ordering defect is handled by the separate tested reconciliation PR, preserving trusted-run and durable-receipt safeguards. No manual replay or indexing-success claim is made. [Final reconciliation record](FINAL-GITHUB-MAIN-RECONCILIATION.md) distinguishes the application merge from the later documentation merge.

## How the owner can release without another person

Use the normal PR → strict CI → actual protected preview → exact-source/output review → explicit owner release decision → normal merge sequence in [the prepared procedure](SINGLE-OWNER-RELEASE-PROPOSAL.md#owner-controlled-release-procedure). The owner must follow the retained PR/check rules too. Do not use a bypass, create another account, pretend to approve one's own PR as an independent reviewer, or request another reviewer username.

The original policy-only change authorized none of the release actions. The subsequent explicit release authorization above governs the current reconciliation. Automatic Cloudflare production publishing follows an authorized main merge, so each normal merge is treated as a release operation and verified on the public custom domain. No additional protection change is part of this release.

This is an owner-controlled workflow with automated checks, not independent peer review. Administrators can still deliberately edit repository settings and CI definitions. The normal process provides protection against accidental direct pushes or skipped failing checks, not a guarantee against a compromised or malicious repository owner. [GitHub protection semantics](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).

## Historical 8ef verification — preserved with its original source

- Fresh dependency audit: PASS, production findings 0, critical 0. Existing development/backport findings retain their explicit disposition; no new exception is introduced.
- Hosted ordinary JPEG: actual download **159,240 bytes**, decoded JPEG **1280×1599**, SHA-256 `2cbf74ac695210626ab280b462f4d3b66290f5dec79acab8679c51e9ef880cc3`. Matches the accepted lab output.
- Historical hosted ordinary WebP (quality 75, superseded by the texture correction): actual download **93,892 bytes**, decoded WebP **1280×575**, SHA-256 `7974bd3b020f08f396caad000fe28b8a358eef6c102f696f664bf073c3e65884`. Matches the accepted lab output.
- Neither hosted run opened Settings. These are two additional scoped file/output checks, not newly rerun full cross-browser suites; console logs for those two added runs were not separately collected.
- Independent runtime/hash/corpus readback: 14 scoped checks pass. The 108 provider records still cover 89 unique original/output hash pairs. The original full test/browser results remain bound to their exact source and are not relabeled as new runs.
- Historical exact 8ef/de 11 timing: **48/48 saved outputs** match expected hashes; cold/warm pairs reuse one worker. Three alternating baseline/final trials are source-bound to 329f13e and 8ef03ff/de11b43 before and after. Earlier candidate receipts remain unchanged. Initialization/decoding/encoding/verification are included together; page navigation and input/output serialization are excluded. No reliable p95 from three samples or peak-memory/field improvement is claimed. [Timing receipt](release-proposals/2026-12-02/final-source-timing-summary.json).

| Fixture | Baseline cold / warm median ms | Final cold / warm median ms |
|---|---:|---:|
| Portrait JPEG | 691 / 601 | 673 / 507 |
| Photographic PNG | 1,591 / 1,326 | 3,913 / 3,176 |
| Transparent PNG | 1,299 / 680 | 1,924 / 1,428 |
| Photographic WebP | 280 / 209 | 249 / 211 |

PNG's stronger reduction still costs more processing time. These four cases do not establish a universal speed promise.

Historical `8ef03ff`/`de11b43` local PNG Lighthouse 13.6.0 audits complete without runtime errors: mobile **98 performance / 100 accessibility / 100 best practices**, desktop **100 / 100 / 100**. Mobile FCP/LCP are 1.826 s, TBT 73.5 ms, CLS 0; desktop FCP/LCP 0.430 s, TBT 6 ms, CLS 0. The mobile CPU-calibration warning and unused-CSS/JS, cache and render-blocking opportunities remain in the raw evidence; no score-selected rerun or tuning occurred. SEO is excluded because this review export is deliberately noindex. Source and served assets stay unchanged. These are local shared-host lab results, not live or field scores. [Local audit receipt](release-proposals/2026-12-02/local-png-lighthouse-summary.json).

## Historical quality issue and the authorized correction

Native crops of the original 8ef continuous-tone WebP 75 cases showed softer fine texture than the larger competitor outputs: RGB SSIM .909970 versus.933954 and.949218 versus.980304; luma MS-SSIM.988204 versus.992092 and.991798 versus.996596. This material quality issue prompted the authorized narrow correction rather than acceptance of smaller bytes alone. Commit 50b raises only Recommended continuous-tone WebP to 80. Actual new outputs yield 120,666 bytes/SSIM .933718/MS .992002 and 76,936/.980083/.996528 versus competitor 120,470/.933954/.992092 and 76,558/.980304/.996596. Root inspected both actual native comparison crops and judged the material texture issue addressed, subject to fresh release gates. Ordinary lossy differences remain. [Source-bound 33-output replay, metrics and comparison images](evidence/2026-12-02/phase5-webp80/README.md).

The two-scene photographic corpus, unidentified exact owner sample, physical-device/full alternate-browser gaps, other fresh Lighthouse routes/production/field gaps and earlier preview transport failures remain qualified. These are not cured by a repository policy change. Application M now has actual bounded production verification across all 14 tools, defaults, Target Size and hosted CMS Save/readback. This does not certify universal market superiority, every setting or physical-device/browser coverage. The later reconciliation source D requires its own exact-source checks recorded through the final verification tag.

The owner has authorized the normal release after exact-head gates pass, with these limitations preserved. After each authorized merge, verify the exact public source and actual downloaded outputs. Pending items may become passed only when their independent release receipts exist.

## Recovery and evidence

The before snapshot, original proposal and static dry run remain preserved in `docs/release-proposals/2026-12-02/`. The applied record adds the exact after snapshot and independent three-field comparison. Restoring the former rule would need explicit authorization; it is not an automatic reason to relax safeguards.

Raw API/readback, native browser screenshots, new output downloads and metric comparisons are retained locally under the candidate workspace's `.qa-results/phase5/owner-workflow/`. The original source/benchmark recovery archives remain unchanged. The companion documentation checkpoint af67b7776c87c6fb504696006428dc1de1fe42e8 is recovered through curated documents and immutable evidence, without replacing evolving Phase 5 progress. The separate original af 67 bundle independently clones/fsck-verifies and preserves all 12 original changed files; its SHA-256 is 30b616ceea919f51992dedd7d405a057e5074a8ba7bf7ddb12e9de2a73dbfe92. Final integration and publication identities belong in the reconciliation record.

## Reconciliation indexing-helper regression

The independently discovered M notification failure is repaired on the reconciliation PR without changing protections or image behavior. The fix uses trusted run chronology and authoritative final receipt within that run, preserving repository/branch/source checks and unknown/newer unresolved blocking. Six added regressions pass, focused 34/34 and full 1,673/87 with lint/types; the actual prior metadata/ledger offline proof makes 0 requests. Build/CI/preview and final-main publication are verified separately through the final immutable completion tag; none is inferred from this local result. [Root cause](evidence/2026-12-02/final-reconciliation/indexnow-ordering-root-cause.json), [real receipt proof](evidence/2026-12-02/final-reconciliation/indexnow-real-receipt-fix-proof.json).
