# Phase 4 acceptance and release record

30 November 2026. **IN PROGRESS — the migration prerequisite is live; the larger Phase 4 safeguards are not released.** This record separates implemented safeguards, local tests, authenticated service observations and publication receipts. Historical processing, visual and performance results retain the environments and dates in the [Phase 3 handover](PHASE3-FINAL-HANDOVER.md).

## Starting identity and recovery

The clean starting ledger was `cd5e029ca10951b63377218f0d1bf4d0e27af09c`; the independently observed public release was `7d652a293eeae435f15bc35f4dc3e53d346320aa`, Cloudflare deployment `095f696f-eb8d-4a92-b791-8fa5a329e0b9`, CI `46361925063`. The local checkpoint `checkpoint/2026-11-30-phase4-start-cd5e029` and earlier independent Phase 3 recovery artifacts are preserved. Remote main subsequently advances to the separately verified migration prerequisite `4a87d96`, recorded below.

Raw private evidence is under `.qa-results/phase4/`. Account captures can contain private identifiers; they must not be published indiscriminately. A default Python-client HTTPS request to `/release.json` received HTTP 403 with exact Cloudflare error 1010. Current [Cloudflare Pages documentation](https://developers.cloudflare.com/pages/platform/known-issues/#browser-integrity-check-on-pages) identifies default-library client signatures as a Pages-managed Browser Integrity Check case. A later ordinary-TLS control using an honest FileCompresser application identity returns HTTP 200 for release/robots/sitemap, exact live `4a87d96` and unchanged robots/sitemap bytes. No browser/crawler impersonation or security change occurred. This explains that automated-client 403 only, not Bing scheduling or the separate browser QUIC failure.

## Current quality gates

| Area | Actual result | Remaining gate |
| --- | --- | --- |
| CMS schema and semantic validation | IMPLEMENTED; reproduced Save/preflight escapes have focused regression coverage. All 29 source records, 27 canonical routes and 66 references pass the current semantic inventory. | Fresh complete final-source suite/build and hosted acceptance. Compiled native attempt 6 passes 25 workflows; earlier failed attempts remain retained. |
| Image fields and media | IMPLEMENTED: named controls, shared 10 MiB raster checks and branch-aware write guard; vendor lifecycle retained. | Compiled custom chooser/processing and compatible global HTML chooser pass; default native system-picker invocation is observed but its OS file choice is untested. Hosted upload and media Git branch isolation remain pending. |
| Review and approval | IMPLEMENTED in source: basic Tina branch switching, main Save guard, isolated real renderer, noindex and explicit published-only bootstrap. | Free-plan document branch writes/reload/reopen are now proven by the migration receipt below. Real protected rendered preview, owner login, final PR/CI/public trace and final hosted safeguards remain pending. |
| Repository protection | APPLIED AND READ BACK: strict `check` from GitHub Actions app 15368, one approval, stale-review dismissal, last-push approval and conversation resolution; force push/deletion disabled. | Existing sole owner retains the explicit admin exception; this is not an independent approving review. Reassess before adding another administrator. |
| Google | TESTED AND PASSED: all 27 intended canonical URLs report indexed; all four exclusions individually inspected and live-tested. | Search-engine recrawl/traffic outcomes remain external; no unnecessary indexing request. |
| Bing | TESTED: all 27 inspected canonicals are discovered but not crawled. Five Live URL tests report eligibility. | Indexing awaits Bing; other 22 URLs have not separately received Live URL tests. |
| Crawler security | Sampled last-24-hour Cloudflare view has no matching verified Search Engine Crawler firewall events. | This does not establish all-time/global Bingbot accessibility or explain every connection failure. |
| IndexNow | IMPLEMENTED: canonical content projection, exact-publication proof, persistent deduplication/prepared receipt and no blind retry. | Public key delivery, real release baseline seed, controlled activation and actual notification receipt. No Phase 4 POST yet. |
| AdSense | IMPLEMENTED: inert article-only policy/boundary; 48 focused tests. All 27 canonical source pages and current official requirements reviewed. | Owner chose checklist only; no account, ads, CMP, seller file, review request or approval. |
| Full source/release checks | PENDING for the final frozen candidate. | Lint, types, complete tests, dependencies, CMS/static build, export and actual deployment/public parity. |

## Findings repaired in source

The CMS audit reproduced acceptance of missing internal destinations, unsafe inline links in list/callout content, invalid/future published dates, excessive SEO metadata and missing image assets. Shared validators now cover editor submissions, complete current-branch inventories and the pre-indexing source gate. Incomplete drafts remain possible, while unsafe content is rejected. Optional metadata fallbacks remain supported.

The media audit found that protecting only the custom upload field left the vendor library upload path outside the new size check. A shared guard now protects store writes and preserves the manager's normal failure feedback. Source tests are separate from browser acceptance.

Archived-content publication verification previously required HTTP 404 even for an intentionally archived route with a declared permanent redirect. It now allows only an exact declared 301 to a current canonical destination. Missing, wrong, external, query-bearing and temporary redirects still fail. Final focused verification passed 96 tests across four files, including the independently found relative-Location case; the earlier failed attempts remain retained.

Review-build safeguards prevent production indexing from depending on an editor branch variable, prevent draft output before Access verification, and leave public source records and the production export unchanged. The first remote preview can contain published content only, allowing real Access verification before draft rendering is enabled.

## Search and content decisions

The four Google exclusions are `THIRD-PARTY-NOTICES.txt` (intentional noindex), HTTP root, HTTP www root and HTTPS www root (canonical HTTPS redirects). There is no established indexing defect to “fix” by removing these protections. The [Google plan](PHASE4-GOOGLE-INDEXING-PLAN.md) preserves per-URL evidence.

Bing discovery, eligibility, notifications and indexing are recorded separately in the [Bing plan](PHASE4-BING-INDEXING-PLAN.md). Existing sitemap success and historical URL submissions are not new indexing results. No security rule was disabled.

The all-page content review found a concrete `/compress` metadata ambiguity: it groups ZIP inputs with compression although this workspace extracts them. A genuine native CMS Save, reload and reopen now retain the useful correction on `content-review` as `b337aa59`; it is not public yet. Existing useful articles, legal statements and truthful update dates are preserved.

## Owner decision and external boundaries

The owner requested **prepare the AdSense checklist and keep ads disabled**. The correct signed-in Google account has no AdSense account. No signup, legal declaration, payment information, publisher ID, placeholder `ads.txt`, CMP or advertising request is introduced. [Readiness audit and owner checklist](ADSENSE-READINESS-AUDIT.md).

Tina is on Free with both seats occupied. The paid Editorial Workflow is not enabled. Basic branch switching and a GitHub review process are being verified; no paid capability is assumed. Protected rendered previews do not make drafts or media in this public Git repository confidential.

An additional pre-transition checkpoint preserves all 698 current tracked/untracked source files, verifies the archive bytes and source stability, and excludes private QA, dependencies and credentials. Its manifest is `.qa-results/phase4/pre-transition-source-20261130/manifest.json`; this is an uncommitted-source recovery checkpoint, not a released Git identity.

## Verified migration prerequisite

The one-line supported branch-switcher change is committed as `4a87d96e72d6079aadb48112213f93c2c3613a9d`. All 13 local gates pass, including 1,330 tests, CMS/Next build, export and packaging; all 650 tested files match that commit. GitHub CI `46378642563` passes every step and its downloaded publication artifact independently verifies 28 served views against the exact commit. Cloudflare deployment `705d7949-8c62-43c2-bc5b-acd09870009f` is successful. This is a migration prerequisite, not release of the larger Phase 4 changes.

The hosted Free-plan editor creates and selects `content-review` from that verified main source. One genuine native Save corrects `/compress` SEO description to distinguish ZIP extraction from compression, producing `b337aa59deebbac8dbc2d589a93c41519f2994d8` on the review branch. Exact semantic comparison permits only that intended description change. Native reload and navigation away/reopen retain the value, a clean form and disabled Save. Main remains `4a87d96`; this content correction is not published. Private receipts: `.qa-results/phase4/bootstrap-live-4a87d96/`.

Main branch protection is now applied/read back. The first request was rejected with HTTP 422 because a personal repository rejects organization-only empty bypass-restriction fields; the failed request made no protection change. The corrected personal-repository request preserves the intended controls. Both failures/readbacks are retained under `.qa-results/phase4/publishing/`.

A hosted media upload is **NOT PASSED**: three supported file-chooser attempts (including visible browser) returned no chooser; no file was selected or uploaded. The installed global uploader uses the File System Access API where supported, which does not emit the HTML file-chooser event. A separate compiled test proves the actual native picker invocation, the custom field's trusted HTML chooser, and the HTML compatibility fallback. Default OS file selection remains unobserved; no universal broken-button claim is made. Hosted upload/Git isolation still requires the new custom field. Local direct-file-input processing alone does not substitute for this workflow.

Final Phase 4 publication identities, hosted CMS receipts, performance/regression scope, exact source binding and a new recovery manifest will be appended only after actual completion. A successful focused test or build is not a hosted acceptance result.

## First compiled editor candidate (before visual refinement)

The supported scalar-list replacement repairs a reproduced native metadata/render loop when an empty or unsafe row opens, without Save. Manual comparison changes safe/unsafe/empty row warning counts from 0/29/29 to 0/0/0. The immutable compiled candidate passes 25 native workflows, including all six collection types, real complete-snapshot requests, useful Save/reopen, invalid rejection/recovery, list add/edit/reorder/remove and small-screen checks. Custom trusted file selection and a separately labelled HTML-compatible global chooser persist exact bytes of an owned disposable copy of an existing public image. Default native system-picker invocation is observed; choosing a file in that OS dialog is not verified. These remain local candidate results, not hosted acceptance.

The actual CLI-generated Tina lock is promoted after its 129 field entries are compared to the current registered schema; 26 intended metadata changes match. No fixture origin, credential or local API override is copied into it. A full final-source build and public deployment remain separate gates.

## Candidate 2 visual refinement — in progress

The first 701-file candidate passes all 13 local gates and 1,573 tests across 82 files. Its real isolated renderer checks 31 noindex HTML pages, exact HTTP delivery, admin exclusion and 12 fully decoded responsive views across three routes/four widths. Full model visual review nevertheless finds three meaningful issues: a squeezed homepage action, a clipped wide-table caption on phones, and illustration-coupled tool suggestions in the unpublished PNG draft. These are being corrected. Those earlier passes are retained for their exact source and do not certify the revised candidate.

Candidate 2 implementation is frozen for fresh verification: shared actions wrap as whole controls; visible table captions sit outside a named keyboard scroller; articles have optional tool choices independent of the illustration. Only the unpublished PNG record gains its intended PNG tool selection; all prior values and dates remain identical. The actual CLI schema lock has 130 matching entries and one new optional field. Five compiled related-tool cases pass. The aggregate native retake remains failed/qualified by fixture synchronization and assertion issues; it is not presented as a new complete 25-case pass. The unchanged scalar/media components retain their exact earlier source-bound evidence. Fresh all-route rendering, keyboard table checks, accessibility and complete local release gates remain pending.


## Candidate 2 rendered acceptance and failed full-suite checkpoint

The real isolated candidate 2 renderer passes scoped acceptance with all 705 source files and 298 export files unchanged at closure. It captures 90 default route views and runs the unexcluded default axe rules on 29 phone-width views with zero violations. Six contrast-incomplete views are retained: targeted fully visible homepage checks resolve its offscreen-card uncertainty, and the new table has a conservative computed contrast of 8.06:1. Four existing SVG article diagrams retain automated contrast limitations and separate human review. Keyboard table scrolling, stationary captions, visible focus, fitting-table controls and a fresh native touch-event swipe pass. An earlier experimental gesture helper failure remains retained. A physical phone is not tested.

The full-page views receive independent human visual review, including all 44 exact desktop tool/alias pixel windows. Review finds another concrete phone-width defect: blog date and reading-time units fragment within card/header metadata. A scoped wrapping correction is implemented and awaits a fresh affected-page render. Full local gate attempt 2 stops at the suite: 1,596 tests pass and one fails because its schema inventory incorrectly treats the new bounded `post.relatedTools` choices as prose. The inventory is corrected while retaining every free-text policy check; focused verification passes 161 tests across four files, with lint and types passing. No complete build or release pass is inferred from that focused run. Failed and superseding receipts remain under `.qa-results/phase4/`.
