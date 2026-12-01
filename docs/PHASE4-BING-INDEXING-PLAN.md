# Phase 4 Bing indexing plan

1 December 2026 checkpoint; the 27 individual URL inspections and five Live tests retain their 30 November dates. Site Explorer’s Indexed URLs filter was reread on 1 December as recorded below. **Root individually inspected all 27 intended canonical URLs in Bing: each is discovered but not crawled and cannot currently appear in Bing.** This is that dated URL-level finding, not a substitution of zero clicks for zero indexed pages. The underlying reason Bing has not scheduled these crawls is not established.

**Final 1 December checkpoint:** Final public main is `329f13e81c2574e17b5cb2ea6452e5f14f822a4b`, exactly the final fdc candidate tree `b2d2b6014c00c922b3efb12cfda1d0fd6556cf4b`. GitHub CI `46601462438` and Cloudflare `43d2462c-afff-42b1-bc97-f303e9b3a3e9` PASSED. Publication artifact `15464491200` verifies stable exact source across 28 served views / 27 canonicals; the genuine 138-character `/compress` description is live. Four negative checks for owned post/asset/redirect and the existing excluded PNG route return 404. IndexNow run `46602072862` sent exactly one `/compress` POST with zero retries; HTTP 202 is recorded as **RECEIVED_KEY_VALIDATION_PENDING_NOT_INDEXING_PROOF**. The ledger advanced to main `329f13e` with one attempt. Repository enablement is now true and production has no override. Prepared/final/evidence artifacts are `15463479345` / `15463349929` / `15464995117`. This is a real notification receipt, not crawling, completed key validation, indexing or ranking proof; do not retry blindly. **Remote review synchronization/source cleanup is verified**; the final native Redirect/media cleanup readback also PASSED. Remote `content-review` now fast-forwards normally to exact main `329f13e`, with zero tree diff. Source readback verifies all 29 original records restored while preserving the genuine description, protected PNG hash and absence of owned post/image/FAQ/redirect. Native Tool reopen shows the exact 138-character description, six original FAQs/no owned row and clean Save; Posts shows six original rows/no owned file. Final native Redirect/media readback also PASSED: Redirect rules show “There are no items” with clean Save; the full unfiltered current-branch Media Manager lists only `pipeline.webp` and no owned test image. No image was chosen or Saved; normal reload closed the manager. Evidence: `.qa-results/phase4/finish-20261201/final-current-branch-media.*`. This verifies current-branch cleanup, not a purge of immutable history or physical CDN copies; no permanent delete was performed. Receipt: `.qa-results/phase4/publishing/pr7-inventory-20261201/FINAL-review-cleanup-PUSHED.json`. The protected original PNG draft remains unpublished and unchanged. AdSense and automatic RUM remain disabled; external search/provider outcomes retain their own limits.

## Current evidence

The verified canonical inventory comes from production W (`7d652a293eeae435f15bc35f4dc3e53d346320aa`) and its exact sitemap: **27 unique URLs**. A separate ordinary HTTP/source audit passes all 27 with self-canonicals, index/follow and expected content; robots and sitemap bodies match the downloaded baseline. A normal fetch does not impersonate or certify Bingbot.

Root's native Bing ledger has 27 unique canonical inspections, each reporting discovered/not crawled. Separate Live URL tests for `/`, `/compress`, `/image-compressor`, `/webm-to-mp4` and `/pdf-compressor` each say the URL can be indexed, with no SEO/GEO issues and two markup types. **Those five live eligibility results are not indexing.** The other 22 canonical URLs have not received a separate Phase 4 Bing Live URL test at this checkpoint. No first-indexed time or new indexed URL is fabricated from the tests. The account/raw site identity is not copied into this sanitized report.

The retained `attempt-appended-input.txt` is a QA input mistake, not a 28th canonical inspection. Root corrected the input, verified the complete `/compress` URL and result, and then recorded its real row. The failed input is preserved rather than silently counted or deleted.

Private evidence: `.qa-results/phase4/bing/url-inspections.json`, its 27 `*-index.txt` receipts, `home-live-test.txt`, `live/summary.json`, `live/compress.txt`, `live/image-compressor.txt`, `live/webm-to-mp4.txt`, `live/pdf-compressor.txt` and the separate failed input. Ordinary source/HTTP evidence: `.qa-results/phase4/index-inventory/baseline-W-attempt-1/` and `sanitized-baseline-summary.json`.

Final public main is `329f13e81c2574e17b5cb2ea6452e5f14f822a4b`, exactly the final fdc candidate tree `b2d2b6014c00c922b3efb12cfda1d0fd6556cf4b`. GitHub CI `46601462438` and Cloudflare `43d2462c-afff-42b1-bc97-f303e9b3a3e9` PASSED. Publication artifact `15464491200` verifies stable exact source across 28 served views / 27 canonicals; the genuine 138-character `/compress` description is live. Four negative checks for owned post/asset/redirect and the existing excluded PNG route return 404. Public delivery and the real HTTP 202 IndexNow receipt do not establish new Bing inclusion. The genuine `/compress` description is public; the 27 URL inspections/five Live tests remain 30 November observations and the 1 December empty Indexed URLs filter is separate.

## Every intended canonical

| Canonical path | Actual Bing URL inspection | Ordinary HTTP / W source parity |
| --- | --- | --- |
| `/` | Discovered, not crawled | 200 / PASS |
| `/compress` | Discovered, not crawled | 200 / PASS |
| `/image-compressor` | Discovered, not crawled | 200 / PASS |
| `/jpg-compressor` | Discovered, not crawled | 200 / PASS |
| `/jpeg-compressor` | Discovered, not crawled | 200 / PASS |
| `/png-compressor` | Discovered, not crawled | 200 / PASS |
| `/webp-compressor` | Discovered, not crawled | 200 / PASS |
| `/gif-compressor` | Discovered, not crawled | 200 / PASS |
| `/video-compressor` | Discovered, not crawled | 200 / PASS |
| `/webm-to-mp4` | Discovered, not crawled | 200 / PASS |
| `/mp3-compressor` | Discovered, not crawled | 200 / PASS |
| `/wav-compressor` | Discovered, not crawled | 200 / PASS |
| `/pdf-compressor` | Discovered, not crawled | 200 / PASS |
| `/zip-compressor` | Discovered, not crawled | 200 / PASS |
| `/archive-compressor` | Discovered, not crawled | 200 / PASS |
| `/about` | Discovered, not crawled | 200 / PASS |
| `/contact` | Discovered, not crawled | 200 / PASS |
| `/privacy` | Discovered, not crawled | 200 / PASS |
| `/terms` | Discovered, not crawled | 200 / PASS |
| `/disclaimer` | Discovered, not crawled | 200 / PASS |
| `/blog` | Discovered, not crawled | 200 / PASS |
| `/blog/compressing-files-for-the-web` | Discovered, not crawled | 200 / PASS |
| `/blog/what-privacy-claim-really-means` | Discovered, not crawled | 200 / PASS |
| `/blog/choosing-a-compression-mode` | Discovered, not crawled | 200 / PASS |
| `/blog/honest-file-size-reporting` | Discovered, not crawled | 200 / PASS |
| `/blog/how-browser-compression-works` | Discovered, not crawled | 200 / PASS |
| `/sitemap` | Discovered, not crawled | 200 / PASS |

These rows describe the inspected canonical set only. Live availability and discovered URLs are not described as crawl/index gains. A fresh settled 1 December Site Explorer read with **Indexed URLs** selected still says **No data available**. The prior view also disabled Download. That is an observed empty report, not a numeric site-wide total. The zero indexed result above is established by the 27 actual individual inspections. Private receipts: historical `.qa-results/phase4/bing/site-explorer-indexed.txt` and the settled 1 December `bing-indexed-filter-settled.txt`. This new empty report does not re-run the 27 URL inspections or supply a numeric global indexed total.

Historical sitemap success, 27 discovered URLs and earlier URL submissions remain their own dated observations; current sitemap/search-performance details require their actual account receipts rather than copied historical values.

## Diagnosis and actions

| Question | Established | Remaining work |
| --- | --- | --- |
| Wrong canonical inventory? | Source W, downloaded XML and live XML agree on 27 unique HTTPS/non-www canonical URLs. WAV alias/admin/draft/resources are excluded. | Verify again on the final Phase 4 release. |
| Public noindex/broken content? | All 27 normal HTTP responses pass metadata/canonical/content parity and are index/follow. | Does not certify every crawler/network path. |
| Current Bing inclusion? | All 27 native URL inspections say discovered/not crawled. | Await Bing crawling and indexing; no cause or schedule is invented. |
| Live crawl eligibility? | Five Bing Live tests (`/`, `/compress`, `/image-compressor`, `/webm-to-mp4`, `/pdf-compressor`) permit indexing and report no SEO/GEO issues. | The other 22 URLs' live/crawler views are not inferred from those tests. |
| Cloudflare blocking verified Bingbot? | The sampled security-events view, filtered to **Verified Bot Category equals Search Engine Crawler**, shows no matching firewall events in the last 24 hours. Ordinary 27-route fetches also succeed. | This sample does not establish all-time/global Bingbot access or explain Bing's crawl scheduling. No fake Bingbot User-Agent or blanket security disable. |
| Quality rejection? | The current status says not crawled; source content is useful and individually reviewed. | No unsupported claim that Bing evaluated/rejected article quality. |
| Sitemaps, submission dates and metrics? | Existing historical records are retained. | Root will attach current native sitemap/aggregate/performance receipts before final status. |

No technical content/robots/canonical defect was established in this W baseline that justifies speculative public changes. Keep the intentional redirects and noindex resources. Publish only reviewed actual improvements and inspect their delivery before asking search engines to revisit them.

The Cloudflare receipt is `.qa-results/phase4/security/verified-search-events-24h.txt`. Four Browser Integrity Check events in the unfiltered view concern unverified clients; no relation to Bing or another verified crawler was established. No security rule was weakened. Raw visitor/network identifiers stay in private evidence.

## Bounded diagnosis of our automated 403

The default Python `urllib` client received HTTP 403 with the exact body `error code: 1010`. Cloudflare documents a Pages-managed Browser Integrity Check, including custom domains, which rejects some library-default client identities and cannot be disabled through the site's own zone. Its recommended solution is an honest application User-Agent, without impersonating a browser. [Pages known issues](https://developers.cloudflare.com/pages/platform/known-issues/#browser-integrity-check-on-pages).

Using the same library and ordinary TLS with `FileCompresser-ReleaseVerification/1.0 (+https://github.com/abdulhameed-developer/filecompresser)` returned HTTP 200 for release/robots/sitemap. The release identifies `4a87d96`; robots/sitemap bytes match W. No security or transport settings changed. Raw receipts: `.qa-results/phase4/resume-2/http-diagnostic/` and `descriptive-client/result.json`.

This explains **our default-client 403**, not Bing's crawl scheduling or the separate browser QUIC failure. Cloudflare says these managed-zone blocks are absent from the site's own Security Events, so the earlier empty sampled event filter cannot rule them out. [Error 1010 guidance](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/). No verified Bingbot block was established, and no security weakening or site migration was performed.

## Controlled IndexNow workflow

The [official protocol](https://www.indexnow.org/documentation) accepts notification of genuinely added, changed or deleted URLs. A 200 response acknowledges receipt; 202 means key validation is pending. Neither proves indexing.

The original M seed dispatch failed HTTP 422 before a run: no seed/ledger/POST occurred. Corrected e9 parser control `46420192451` succeeded with notify skipped off main. The actual N1 seed `46585152769` then passed with zero POSTs/URLs and unchanged 27-canonical W version 3 digest `0aad2390f05cb1bdb14d05115a61e022b223dcdc83f96eaa7c24c4d0ea4232be`. Final exact production and pure one-URL change-plan gates passed before activation. IndexNow run `46602072862` sent exactly one `/compress` POST with zero retries; HTTP 202 is recorded as **RECEIVED_KEY_VALIDATION_PENDING_NOT_INDEXING_PROOF**. The ledger advanced to main `329f13e` with one attempt. Repository enablement is now true and production has no override. Prepared/final/evidence artifacts are `15463479345` / `15463349929` / `15464995117`. This is a real notification receipt, not crawling, completed key validation, indexing or ranking proof; do not retry blindly.

The source notifier uses **projection version 3**: exact canonical rendered-content fields, resolved article tool-link output, selected local image-file fingerprints and responsive sources. Replacing a displayed image at the same path is therefore visible to change detection. The generated Open Graph image is explicitly tracked using its exact-revision renderer source with comments removed, not emitted image bytes; external image bytes and exhaustive inline SVG/runtime changes are outside that fingerprint. The retained version 2 W baseline is historical and cannot be dispatched as version 3. The new projection uses the same resolved CTA choices as actual HTML parity: a missing selection, an empty array or explicit identical legacy suggestions produces no notification-only change; an excluded draft-only edit produces none either. Source tests cover these cases, but this is not a seeded remote ledger, published-key check or external POST. A fresh local version 3 W comparison has 27 canonicals, digest `0aad2390f05cb1bdb14d05115a61e022b223dcdc83f96eaa7c24c4d0ea4232be` and zero current-working content changes/zero POSTs; all five published articles retain their resolved tool defaults and the excluded PNG draft does not enter it. Evidence: `.qa-results/phase4/publishing/baseline-projection-v3-summary.json`. This local comparison does not establish the final production-bound ledger or delivery. Old projection baselines require explicit migration, never silent reuse.

Retain `.qa-results/phase4/publishing/indexnow-seed-M-aab3530-attempt-1/failed-dispatch-closure.json`, the skipped parser control, successful zero-request seed and final single-attempt HTTP 202 receipt as distinct evidence. Do not infer that 202 completes key validation or retry without investigating the recorded outcome.

## Weekly record and escalation

Record the observation date, source/deployment identity, actually submitted URL set/receipt, current native discovered/crawled/indexed states, errors and separately measured clicks/impressions/queries. Preserve delayed report dates and failed inspections. The 30 November baseline is 27 discovered/not-crawled canonical inspections, five separately eligible Live URL tests and Site Explorer's no-data report; unobserved search-performance metrics remain **NOT OBSERVED**.

If actual verified-crawler failures or technical errors appear, identify the exact URL, response and responsible rule, fix only that cause, then verify once. If normal delivery and live eligibility remain good while Bing has not crawled, continue truthful monitoring and legitimate content/discovery work; do not claim a guaranteed waiting period, purchase traffic, disable security or equate IndexNow receipt with inclusion.

## Status boundaries

**PASSED:** source/sitemap/ordinary HTTP baseline for all 27 and five separate Bing Live eligibility tests. **OBSERVED:** all 27 discovered/not crawled, zero indexed within this inspected set, Site Explorer no data and no matching sampled verified-crawler firewall events in the last 24 hours. **PASSED SEED:** run `46585152769`, zero POSTs/URLs. **PASSED FINAL PUBLICATION/NOTIFICATION:** main `329f13e` and exactly one `/compress` HTTP 202/zero-retry attempt. **PASSED FINAL CLEANUP:** native Redirect/media readback passed; remote review/source and all named cleanup readbacks are complete. Further Bing crawl/index/performance observations are external/future evidence. **EXTERNAL:** Bing crawl/index scheduling. **NOT TESTED:** separate Bing Live URL tests for the other 22 canonicals. **NOT DONE:** bot spoofing or repeated historical requests. A single real final `/compress` notification is recorded above. The five Live eligibility passes and 27 discovered/not-crawled observations are retained from 30 November.
