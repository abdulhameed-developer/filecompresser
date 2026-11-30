# Phase 4 Bing indexing plan

30 November 2026. **Root individually inspected all 27 intended canonical URLs in Bing: each is discovered but not crawled and cannot currently appear in Bing.** This is a current URL-level finding, not a substitution of zero clicks for zero indexed pages. The underlying reason Bing has not scheduled these crawls is not established.

## Current evidence

The verified canonical inventory comes from production W (`7d652a293eeae435f15bc35f4dc3e53d346320aa`) and its exact sitemap: **27 unique URLs**. A separate ordinary HTTP/source audit passes all 27 with self-canonicals, index/follow and expected content; robots and sitemap bodies match the downloaded baseline. A normal fetch does not impersonate or certify Bingbot.

Root's native Bing ledger has 27 unique canonical inspections, each reporting discovered/not crawled. Separate Live URL tests for `/`, `/compress`, `/image-compressor`, `/webm-to-mp4` and `/pdf-compressor` each say the URL can be indexed, with no SEO/GEO issues and two markup types. **Those five live eligibility results are not indexing.** The other 22 canonical URLs have not received a separate Phase 4 Bing Live URL test at this checkpoint. No first-indexed time or new indexed URL is fabricated from the tests. The account/raw site identity is not copied into this sanitized report.

The retained `attempt-appended-input.txt` is a QA input mistake, not a 28th canonical inspection. Root corrected the input, verified the complete `/compress` URL and result, and then recorded its real row. The failed input is preserved rather than silently counted or deleted.

Private evidence: `.qa-results/phase4/bing/url-inspections.json`, its 27 `*-index.txt` receipts, `home-live-test.txt`, `live/summary.json`, `live/compress.txt`, `live/image-compressor.txt`, `live/webm-to-mp4.txt`, `live/pdf-compressor.txt` and the separate failed input. Ordinary source/HTTP evidence: `.qa-results/phase4/index-inventory/baseline-W-attempt-1/` and `sanitized-baseline-summary.json`.

The later one-flag branch-switcher production migration `4a87d96e72d6079aadb48112213f93c2c3613a9d` passed CI `46378642563`, matching Cloudflare deployment `705d7949-8c62-43c2-bc5b-acd09870009f` and 28 served-view publication checks. Public content stayed unchanged. It does not establish new Bing inclusion. The `/compress` description correction is separately saved for review as `b337aa59deebbac8dbc2d589a93c41519f2994d8`, not yet published to main. Retain original report/crawl times instead of treating this release as a search gain.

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

These rows describe the inspected canonical set only. Live availability and discovered URLs are not described as crawl/index gains. The fresh Site Explorer view with **Indexed URLs** selected says **No data available** and disables Download. That is an observed empty report, not a numeric site-wide total. The zero indexed result above is established by the 27 actual individual inspections. Private receipt: `.qa-results/phase4/bing/site-explorer-indexed.txt`.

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

IndexNow engineering/configuration is a separate root/release-agent task. **This report does not claim it is configured, a key is published, or notifications were sent.** Before activation, bind the reviewed publication to a deduplicated canonical change list, use the intended public verification-key file, verify its exact root HTTP delivery, and submit only the genuinely changed/deleted set. Keep the key out of private account credentials/logs while recognizing that its verification file is intentionally public under the protocol. Do not send all unchanged historical URLs repeatedly or notify preview/draft/admin routes.

The source notifier uses **projection version 3**: exact canonical rendered-content fields, resolved article tool-link output, selected local image-file fingerprints and responsive sources. Replacing a displayed image at the same path is therefore visible to change detection. The generated Open Graph image is explicitly tracked using its exact-revision renderer source with comments removed, not emitted image bytes; external image bytes and exhaustive inline SVG/runtime changes are outside that fingerprint. The retained version 2 W baseline is historical and cannot be dispatched as version 3. The new projection uses the same resolved CTA choices as actual HTML parity: a missing selection, an empty array or explicit identical legacy suggestions produces no notification-only change; an excluded draft-only edit produces none either. Source tests cover these cases, but this is not a seeded remote ledger, published-key check or external POST. A fresh local version 3 W comparison has 27 canonicals, digest `0aad2390f05cb1bdb14d05115a61e022b223dcdc83f96eaa7c24c4d0ea4232be` and zero current-working content changes/zero POSTs; all five published articles retain their resolved tool defaults and the excluded PNG draft does not enter it. Evidence: `.qa-results/phase4/publishing/baseline-projection-v3-summary.json`. This local comparison does not establish the final production-bound ledger or delivery. Old projection baselines require explicit migration, never silent reuse.

Root will record the exact implementation, key-delivery check, actual response and Bing account observation after they occur. An unconfigured notifier must stay disabled and must not be represented by a placeholder key.

## Weekly record and escalation

Record the observation date, source/deployment identity, actually submitted URL set/receipt, current native discovered/crawled/indexed states, errors and separately measured clicks/impressions/queries. Preserve delayed report dates and failed inspections. Today's baseline is 27 discovered/not-crawled canonical inspections, five separately eligible Live URL tests and Site Explorer's no-data report; unobserved search-performance metrics remain **NOT OBSERVED**.

If actual verified-crawler failures or technical errors appear, identify the exact URL, response and responsible rule, fix only that cause, then verify once. If normal delivery and live eligibility remain good while Bing has not crawled, continue truthful monitoring and legitimate content/discovery work; do not claim a guaranteed waiting period, purchase traffic, disable security or equate IndexNow receipt with inclusion.

## Status boundaries

**PASSED:** source/sitemap/ordinary HTTP baseline for all 27 and five separate Bing Live eligibility tests. **OBSERVED:** all 27 discovered/not crawled, zero indexed within this inspected set, Site Explorer no data and no matching sampled verified-crawler firewall events in the last 24 hours. **AWAITING ROOT:** final native sitemap/performance receipts and actual IndexNow implementation/activation receipts. **EXTERNAL:** Bing crawl/index scheduling. **NOT TESTED:** separate Bing Live URL tests for the other 22 canonicals. **NOT DONE BY THIS TASK:** site mutations, bot spoofing, repeated indexing requests, key installation or notifications.
