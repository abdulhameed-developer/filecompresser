# FileCompresser SEO and publication handbook

30 November 2026. Use this as the operating guide for truthful content, safe publication and measured search work. **The branch-switcher migration is live; the complete Phase 4 candidate, protected rendered preview and IndexNow activation remain pending.** Source implementation, local tests, production delivery, account observations and search-engine decisions remain separate evidence. Root will reconcile this temporary rollout note against the final release receipts.

## What to protect

FileCompresser's useful promise is a clear, ad-free file workflow with accurate formats, actual output sizes and selected-file processing in the browser. Do not dilute that with invented speed/quality claims, copied articles, automatic dates or irrelevant keyword pages. Preserve working engines and existing recovery evidence.

The canonical origin is `https://filecompresser.com`. The current approved inventory has **27 canonical pages**: homepage, 14 tools, five articles, About/Contact/Privacy/Terms/Disclaimer, Blog listing and Sitemap. The XML sitemap and public source inventory must agree on the actual release. A future approved article can change this count; 27 is today's verified inventory, not a permanent cap.

## Who edits and who publishes

Editors work in Tina on an owner-prepared **review branch**. The Free plan does not supply Tina's paid Editorial Workflow; use ordinary GitHub pull requests and checked previews. Draft/Ready/Approved are real process states, not invented editor buttons:

- **Draft:** an article's **Include in approved publication** is off. It remains absent from normal public routes and sitemaps.
- **Ready for review:** finish the content, set the intended inclusion choice on the review branch, inspect the preview and open a GitHub pull request.
- **Approved:** the owner reviews the exact change and approves/merges it. A green automated check does not make the editorial decision.
- **Published:** the matching main commit has a successful production deployment and the actual live route has been verified.

The source candidate adds a pre-Save guard refusing hosted main edits and checking a complete branch content snapshot; this is not in the live branch-switcher-only bootstrap yet. GitHub main protection is already applied and read back: strict Actions `check` from app 15368, one review, stale-review dismissal, latest-push approval and conversation resolution; force pushes/deletion disabled. The sole owner retains an explicit admin exception, not a second approving reviewer. A first personal-repository configuration attempt returned 422 for organization-only empty restrictions and applied nothing; the corrected supported request was verified. These controls do not replace final asset checks or editorial approval. A protected remote draft preview requires anonymous Access denial and successful owner access. Noindex is search guidance, not access control. If protection is not verified, use a local preview.

The repository is public: protected rendered previews do not make committed draft text, media or Git history confidential. Do not put private material in review branches or uploads. The first published-only preview bootstrap can verify access without rendering drafts; only verified access permits subsequent remote draft output.

Use an independent authorized GitHub reviewer where available. A sole author cannot approve their own GitHub pull request; any sole-owner administrative merge must be recorded as an explicit review exception. Do not call it independent approval or invent a second reviewer.

Follow [the editor guide](TINACMS-EDITOR-GUIDE.md) for exact collection names, lists/numbering/links, Safe HTML, media, FAQ modes and repair steps. Do not use a production save as an experiment.

## A content brief that is useful

Before writing, record the reader's task, the existing destination, the missing answer and the proof needed. Search demand alone does not establish a supported product feature. A useful brief contains:

1. The actual problem and intended audience; choose an existing page when it already serves the same intent.
2. Checked capability/limit facts from the current engine and UI, with a real generated example if explaining an output.
3. An original explanation, image/diagram or comparison that helps the reader decide; clearly label arithmetic/illustrations rather than presenting them as benchmarks.
4. Relevant primary references, useful internal links and one appropriate next action.
5. Honest title/description, meaningful alt/caption, real author/publisher and truthful dates.

The current [editorial intent map](PHASE4-EDITORIAL-QUALITY-REPORT.md) assigns all 14 tools and five guides. Keep WebM compatibility conversion separate from “always smaller”; WAV-to-MP3 separate from lossless archiving; ZIP creation separate from extraction; structural PDF optimization separate from scanned-image downsampling/OCR. Keep unsupported resizing out of content. Do not create repeated 50/100/200 KB pages or near-identical JPG/JPEG pages merely to increase the route count.

The exact prohibited terms live in [the shared vocabulary policy](../lib/editorial-vocabulary.mjs). The editor/build check actual prose including headings, metadata, image text and rendered links. Rewrite naturally; do not evade the checks. SEO fields are plain text, not a place to insert HTML or scripts. Category/tags describe an article; they are not keyword meta tags or ranking guarantees.

**Updated** reflects a substantive change or meaningful editorial review, not a daily freshness button. Keep the true original publication date internally. Do not move dates forward automatically, invent publication history or publish a future date.

## The release checklist

| Step | Evidence required |
| --- | --- |
| Edit safely | Correct review branch/record; exact intended text; no private data; supported image/alt/caption and valid links. |
| Save and reopen | Actual saved clean state and reopened values. Failed/partial branch reads stay failures. |
| Preview | Exact branch/commit; selected complete draft rendered only in isolated protected/local copy; review notice/noindex; no local-mode admin bundle uploaded. |
| Review | Owner-approved pull request, readable diff, purpose, affected routes and actual preview checks. |
| Quality checks | Complete required lint/type/tests/build/export/security checks; resolve meaningful warnings rather than ignoring them. A build does not prove all workflows. |
| Publish | Authorized main merge; GitHub and Cloudflare production identify the same source commit; previous working release retained on failure. |
| Verify live | Exact canonical route, changed text/meta/image/FAQ answer, structured-data agreement where applicable, public links and relevant desktop/mobile state. |
| Record | Commit, checks, deployment, URL, before/after, actual results and limitations in [the progress register](../PROJECT_OVERHAUL_PROGRESS.md). |

The narrow content correction is the general tool's misleading ZIP SEO summary. The real hosted Free-plan editor Saved it on `content-review` as `b337aa59deebbac8dbc2d589a93c41519f2994d8`; exact semantic Git comparison, reload and reopen passed. Main stayed at bootstrap `4a87d96`, so the description is saved for review and **not yet published**. The bootstrap itself passed 13 local gates/1,330 tests, [CI 46378642563](https://github.com/abdulhameed-developer/filecompresser/actions/runs/46378642563), Cloudflare deployment `705d7949-8c62-43c2-bc5b-acd09870009f` and 28 exact public views. These results do not cover the full pending Phase 4 candidate. See the exact before/after in [the editorial report](PHASE4-EDITORIAL-QUALITY-REPORT.md).

If content is missing, check the saved branch/commit, selected FAQ mode, approved merge and matching successful production build **before** treating it as cache trouble. A failed build intentionally leaves the previous release live. Do not push successive speculative patches or purge unrelated caches.

## Technical SEO ownership

Canonicals, indexing environment, structured metadata, sitemap and redirects are controlled by the publication system. Ordinary editors should not paste canonical/robots/JSON-LD tags into Safe HTML. Production main is distinct from the Tina branch being edited; preview builds remain noindex even if an editor/environment setting resembles production.

Use stable lowercase hyphenated article filenames. Before renaming or archiving an indexed guide, identify incoming links, choose a genuinely useful published replacement and review a direct permanent redirect. Do not redirect a still-published source, create a loop/chain, point to a draft or send users to an irrelevant page. Preview and production checks must validate the actual redirect.

An external link's safe syntax is not a freshness, quality or accessibility guarantee. Verify references and actual anchors. Image limits and path checks do not prove rights ownership; the owner must retain provenance and permissions.

## Google: current findings and next actions

The fresh native account checks individually cover **27 unique canonical URLs: all show “URL is on Google.”** Every expanded result shows Googlebot smartphone, crawl allowed, successful fetch and indexing allowed; the selected-canonical control reads **Inspected URL**. Several last-crawl dates predate the latest release, so this is indexed-state evidence, not proof that Google recrawled the newest copy. Current W HTTP/source parity was checked separately. Exact displayed crawl/discovery/referring fields are in [the Google plan](PHASE4-GOOGLE-INDEXING-PLAN.md).

The four reported exclusions have intended outcomes:

| URL | Correct treatment |
| --- | --- |
| `/THIRD-PARTY-NOTICES.txt` | Keep accessible for attribution with HTTP noindex; omit from sitemap. |
| `http://www.filecompresser.com/` | Permanent redirect to HTTPS/non-www canonical homepage. |
| `https://www.filecompresser.com/` | Same permanent canonical redirect. |
| `http://filecompresser.com/` | Same HTTPS canonical redirect. |

Do not remove working noindex/redirects to make an exclusion count zero. Admin, drafts, 404s and the WAV alias are also not separate canonical sitemap inventory. Do not request indexing of intentional redirect sources or licence resources.

For a meaningful approved content change: verify its production URL first, then record any appropriate inspection/recrawl action and receipt separately. Do not repeatedly request unchanged URLs. A request receipt, delayed aggregate count, current indexed state and rankings are different signals. Google controls recrawl and inclusion; there is no guaranteed waiting period or ranking result.

## Bing: discovered, eligible and indexed are different

The current native URL inspections cover **27 unique canonical URLs**, all **discovered but not crawled / cannot currently appear in Bing**. Separate Live URL tests for `/`, `/compress`, `/image-compressor`, `/webm-to-mp4` and `/pdf-compressor` permit indexing and report no SEO/GEO issue; that is eligibility, not inclusion. The other 22 canonical URLs have not received a separate Bing Live test at this checkpoint. Site Explorer with Indexed URLs selected says No data available; do not turn that report into a numeric total. The sampled Cloudflare last-24-hour verified Search Engine Crawler event filter has no matching firewall events, which does not certify all crawler traffic or explain Bing’s scheduling. See [the Bing plan](PHASE4-BING-INDEXING-PLAN.md) for the final actual scope.

The source/sitemap/ordinary HTTP baseline passes all 27, with expected canonicals and index/follow. This does not identify why Bing has not crawled, prove verified-bot treatment, or establish a content-quality rejection. Review actual crawler/security events if available; do not spoof Bingbot or weaken site security to make a test green.

### Distinguish client blocking from search indexing

Our default Python client received HTTP 403/error 1010. Repeating ordinary TLS with an honest descriptive application identity returned release/robots/sitemap 200, exact bootstrap `4a87d96` and unchanged robots/sitemap bytes. This matches [Cloudflare's Pages guidance](https://developers.cloudflare.com/pages/platform/known-issues/#browser-integrity-check-on-pages); it is not browser/crawler impersonation or a security-rule change. Managed Pages checks do not appear in the site's own Security Events. [Error 1010 guidance](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/).

Treat this as the cause of that specific automated 403 only. It does not explain Bing's not-crawled state or the later ordinary hosted-editor reload failing with `ERR_QUIC_PROTOCOL_ERROR` before the application loaded. Preserve that failure alongside the earlier genuine hosted Save/reload/reopen passes; do not erase either result. Exact receipts and scope are in [the Bing plan](PHASE4-BING-INDEXING-PLAN.md).

### Controlled IndexNow notifications

The prepared workflow is **disabled until an owner enables it after review**. It requires verified production publication and exact public key delivery, computes genuine canonical content changes, retains a checkpoint/receipt and avoids duplicate or uncertain-outcome resubmission. Drafts, previews, admin, unchanged historic pages and CSS/date-only/documentation edits are not a reason to notify the entire site.

Projection version 3 includes the resolved article tool-link output, selected local image-file bytes and responsive variants, so replacing a displayed image at the same path can be a substantive change. The generated Open Graph image is explicitly fingerprinted from its exact-revision renderer source with comments removed, not claimed emitted image bytes. No external image fetch, exhaustive inline-SVG/runtime coverage or automatic notification from every code change is claimed. The resolved tool links match actual HTML parity: missing/empty selections and an explicit unchanged legacy fallback do not trigger notifications; excluded draft-only edits do not either. Retained older projection baselines cannot silently be reused. The fresh local version 3 W comparison has 27 canonicals and zero changes/POSTs (`baseline-projection-v3-summary.json`); final production-bound plan/ledger and external receipts remain pending.

The protocol verification key is intentionally public when published; it is different from private hosting/account tokens. Never invent a placeholder record or expose unrelated credentials. A first baseline can be seeded without notifying unchanged URLs. Root will record actual key publication, enablement and any real response; this handbook currently claims no new submission. **IndexNow acceptance does not mean crawled, indexed or ranked.** Preserve uncertain outcomes and investigate before any retry.

## Measure search work without inventing attribution

The latest complete seven-day native export is **22–28 November 2026**, Web search: **5 clicks, 204 impressions, 2.5% CTR, average position 41.9**. The 61 query rows and 27 page rows are separately aggregated. The general tool has 75 impressions/no clicks; the unchanged-size guide has 39/no clicks. Those are useful review candidates, not proof of which query landed on them. Obtain an actual query/page filter or join before making that attribution.

Keep the date range, filters, timezone/report-delay limitations and raw export. The separate 29–30 November 24-hour observation is partial; the older Phase 3 4/130 snapshot has a different window. Do not turn their differences into a causal improvement claim. Country/device totals do not provide query/page/country joins. Sampled competitor search results do not supply reliable search volume, Google rank positions or measured conversion speed.

Use complete equal windows and sufficient observations for later comparisons. Keep indexing coverage, reported average position, useful engagement/support feedback and tool reliability separate. If analytics is needed, ask for an explicit privacy-compatible design; automatic RUM remains disabled under the current privacy decision.

## Legitimate discovery and backlinks

Use the existing [opportunity research](30-FREE-BACKLINK-OPPORTUNITIES.md) and [acquisition log](BACKLINK-ACQUISITION-LOG.md). Check each destination's present submission rules and fit. Prepare accurate product listings or an original technical contribution; the owner approves account/terms and actual outreach where required. A drafted pitch, submitted listing, approved listing, observed live link and traffic benefit are separate statuses.

Do not buy deceptive links/traffic, post repetitive comments, create fabricated reviews or promise a backlink. Preserve honest `nofollow`/sponsored treatment where applicable. No message or external submission is authorized merely by this checklist. Verify a real acquired link once and record its URL/date; do not label a list of opportunities as acquired backlinks.

## Advertising stays disabled

The owner chose **prepare the checklist and keep ads disabled**. The matched signed-in account has no AdSense account. There is no provider, publisher ID, ad unit, active CMP, ads.txt seller placeholder or reserved empty ad space. The prepared article-only boundary emits nothing; tools remain excluded. It is preparation, not a working ad-network integration or Google approval.

Read [the AdSense audit and owner checklist](ADSENSE-READINESS-AUDIT.md) before later account/application work. Real operator/payee/country/age/rights facts, owner-approved legal/privacy changes, the actual account, consent design and separately tested provider/placement isolation are prerequisites. Never invent these details or activate a script to simulate readiness. A future article script must not persist into the file workspace through client navigation. No live-ad clicks or automated ad-impression tests.

## Daily, weekly and monthly work

| Cadence | Work to do | What to retain |
| --- | --- | --- |
| Each release | Exact branch/PR/approval, checks, deployment and affected-page verification; update the progress register. | Commit/deployment IDs, actual before/after, saved/live agreement, failed attempts and limitations. |
| Daily during active changes | Check real failed builds, important availability problems, processing failures and received support issues. | Exact URL/action/input type, actual error and recovery. Avoid storing private user files. No routine repeated indexing requests. |
| Weekly | Review current Google/Bing report dates and canonical exclusions, complete comparable performance windows, important joined query/page observations, CMS publishing feedback and actual broken references. | Dated native reports/exports, filters, corrections and who approved them. Keep eligibility separate from indexing. |
| Monthly | Review intent overlap and unserved tasks, references/rights/owner facts, legal/privacy accuracy, dependencies/security, representative accessibility/performance and backup/recovery readiness. | Concrete findings and purposeful changes. Keep useful unchanged copy and original dates. |

Use actual browsers at suitable widths for changed UI and real files for changed tools. Lighthouse scores are dated synthetic samples, not field Core Web Vitals or proof that every tool works. Passing lint/tests/build is necessary release evidence, not a substitute for output inspection, live identity and real failure/recovery checks.

## Final status record

Every handover should distinguish **implemented**, **tested and passed**, **tested and failed**, **not tested**, and **blocked externally**. Include the actual route/workflow scope, checks, source/deployment identity, local preview, production proof and remaining owner/external facts. Preserve the previous working release and historical evidence. Do not use “100%” as a substitute for those records.

Root's final Phase 4 evidence will replace the temporary rollout statuses here. The hosted Free-plan review-branch text/SEO Save has passed its named scenario; hosted media upload has not passed (three chooser-wait timeouts, no file selected or backend write). Preview settings show indexing false, branches None and no preview Tina token, with owner-restricted Access; no actual remote preview has passed. Compiled local attempt 6 passed 25 named scalar-list/media/current-branch Save checks with no unexpected console/page exceptions. Later attempt 7 separately passed five new optional article Related tools scenarios, but its aggregate run failed on a harness expectation/fixture index-sync timeout; it is not a fresh complete passing suite. The new field is independent of the illustration; empty/missing selections preserve legacy suggestions. The source-only PNG draft correction selects PNG without changing its excluded state, body or dates. Shared heading CTAs now wrap as whole actions, and table captions stay outside horizontal data scrollers. Fresh all-route responsive, keyboard/focus and rendered acceptance, final publication and IndexNow activation/submission remain pending rather than inheriting earlier source or bootstrap results.
