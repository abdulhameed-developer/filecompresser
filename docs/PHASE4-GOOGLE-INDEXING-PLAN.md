# Phase 4 Google indexing plan

30 November 2026. **The four reported exclusions are identified and have intended dispositions.** They are a public licence notice with `noindex` and three homepage redirects, rather than four missing intended canonical content pages. No working indexing directive, redirect or security rule was changed to force them into search.

## Definitive production inventory

The ordinary HTTP audit pins release `7d652a293eeae435f15bc35f4dc3e53d346320aa` before and after, builds its expectations using `buildContentManifest({ sourceRef: W })`, and compares the downloaded and freshly fetched XML sitemap. All **27 intended canonical URLs** agree. All 27 return HTTP 200, their expected titles/descriptions, self-canonicals, index/follow directives and source-matching content. The WAV alias is a separate HTTP 200 view canonicalized to `/wav-compressor`, excluded from the XML inventory.

This is the read-only indexing baseline for W. Since that baseline, the one-flag branch-switcher migration `4a87d96e72d6079aadb48112213f93c2c3613a9d` passed CI `46378642563`, Cloudflare `705d7949-8c62-43c2-bc5b-acd09870009f` and exact production checks for 28 served views; public content was unchanged. That migration does not deploy the full Phase 4 candidate or prove that Google recrawled it. The actual hosted `/compress` SEO correction is saved on review commit `b337aa59deebbac8dbc2d589a93c41519f2994d8`, with reload/reopen and exact semantic Git comparison passed; main stayed `4a87d96` and that correction is not live yet. No new Google recrawl request is claimed. The checker reads the same saved HTTP bodies for metadata and source parity; it does not run a second network pass. No crawler identity was spoofed, security/protocol setting changed, indexing request sent or failed attempt retried. Actual driver exit **0**. Raw evidence: `.qa-results/phase4/index-inventory/baseline-W-attempt-1/`; sanitized summary: `.qa-results/phase4/index-inventory/sanitized-baseline-summary.json`.

## The exact four excluded URLs

| URL | Actual native Google observation | Independent ordinary HTTP | Disposition |
| --- | --- | --- | --- |
| `https://filecompresser.com/THIRD-PARTY-NOTICES.txt` | Excluded by noindex; last crawl 23 Nov 2026 04:58:29, fetch successful, crawl allowed; noindex detected in X-Robots-Tag; no declared canonical. Root's separate live test confirms the noindex result. | HTTP 200; `X-Robots-Tag: noindex`; absent from canonical sitemap. | Keep readable for attribution and excluded from search. Do not remove its noindex to improve a count. |
| `http://www.filecompresser.com/` | Page with redirect; last crawl 24 Nov 2026 05:14:45; successful fetch/crawl allowed; Google-selected canonical agrees with declared canonical root. Root's live test succeeds. | One 301 to `https://filecompresser.com/`, then 200/self-canonical root. | Keep permanent canonicalization. Do not request indexing of the redirect source. |
| `https://www.filecompresser.com/` | Page with redirect; last crawl 30 Nov 2026 02:03:02; successful fetch/crawl allowed; selected canonical agrees with canonical root. Root's live test succeeds. | One 301 to canonical root, then 200. | Keep redirect; no duplicate www site in sitemap. |
| `http://filecompresser.com/` | Page with redirect; last crawl 30 Nov 2026 02:03:02; successful fetch/crawl allowed; selected canonical agrees with canonical root. Root's live test succeeds. | One 301 to canonical root, then 200. | Keep HTTPS redirect. |

Native report snapshots list one noindex example and three redirect examples, with report last update **27 November**. Native URL inspections can have newer crawl times; these are different report dates. Two redirect inspections show a temporary processing error in their sitemap-discovery annotation while their fetch/canonical results are successful. That annotation does not put the redirect sources into the site's canonical XML sitemap. Existing redirect validation was already started on 28 November; this audit does not invent a new validation or completion receipt.

Google documents [HTTP noindex for non-HTML resources](https://developers.google.com/search/docs/crawling-indexing/block-indexing) and [permanent redirects as canonicalization signals](https://developers.google.com/search/docs/crawling-indexing/301-redirects). The licence notice must remain crawlable for its noindex header to be seen. Root's raw native exports/inspection/live-test receipts are under `.qa-results/phase4/google/`; account identity is omitted from this report.

## Canonical URL inspection register

Every row below has a fresh independent ordinary HTTP/source check. The native column is a snapshot of root's actual ledger, not inferred from a successful HTTP fetch. **All 27 unique canonical URLs were individually inspected in the native Google account; all show “URL is on Google.”** Each accepted record has the exact inspected URL visible in the expanded result header. Initial selector/synchronization attempts were excluded from the accepted ledger; they are QA attempts, not website failures.

<!-- BEGIN ROOT NATIVE GOOGLE CANONICAL ROWS -->
| Canonical path | Ordinary HTTP / source parity | In XML sitemap | Native Google URL inspection |
| --- | --- | --- | --- |
| `/` | 200 / PASS | Yes | URL is on Google |
| `/compress` | 200 / PASS | Yes | URL is on Google |
| `/image-compressor` | 200 / PASS | Yes | URL is on Google |
| `/jpg-compressor` | 200 / PASS | Yes | URL is on Google |
| `/jpeg-compressor` | 200 / PASS | Yes | URL is on Google |
| `/png-compressor` | 200 / PASS | Yes | URL is on Google |
| `/webp-compressor` | 200 / PASS | Yes | URL is on Google |
| `/gif-compressor` | 200 / PASS | Yes | URL is on Google |
| `/video-compressor` | 200 / PASS | Yes | URL is on Google |
| `/webm-to-mp4` | 200 / PASS | Yes | URL is on Google |
| `/mp3-compressor` | 200 / PASS | Yes | URL is on Google |
| `/wav-compressor` | 200 / PASS | Yes | URL is on Google |
| `/pdf-compressor` | 200 / PASS | Yes | URL is on Google |
| `/zip-compressor` | 200 / PASS | Yes | URL is on Google |
| `/archive-compressor` | 200 / PASS | Yes | URL is on Google |
| `/about` | 200 / PASS | Yes | URL is on Google |
| `/contact` | 200 / PASS | Yes | URL is on Google |
| `/privacy` | 200 / PASS | Yes | URL is on Google |
| `/terms` | 200 / PASS | Yes | URL is on Google |
| `/disclaimer` | 200 / PASS | Yes | URL is on Google |
| `/blog` | 200 / PASS | Yes | URL is on Google |
| `/blog/compressing-files-for-the-web` | 200 / PASS | Yes | URL is on Google |
| `/blog/what-privacy-claim-really-means` | 200 / PASS | Yes | URL is on Google |
| `/blog/choosing-a-compression-mode` | 200 / PASS | Yes | URL is on Google |
| `/blog/honest-file-size-reporting` | 200 / PASS | Yes | URL is on Google |
| `/blog/how-browser-compression-works` | 200 / PASS | Yes | URL is on Google |
| `/sitemap` | 200 / PASS | Yes | URL is on Google |
<!-- END ROOT NATIVE GOOGLE CANONICAL ROWS -->



### Exact expanded crawl and discovery observations

For **every** row: crawler is **Googlebot smartphone**, crawl allowed **Yes**, page fetch **Successful**, indexing allowed **Yes**. Each user-declared canonical equals its inspected URL; the Google-selected canonical control literally shows **“Inspected URL”**. This label is recorded as displayed rather than inventing an undisplayed field. Crawl times below are copied as shown; no timezone conversion is inferred. A sitemap-discovery “Temporary processing error” is an account annotation, not evidence that the present sitemap fails HTTP or blocks the page.

| Path | Last crawl shown | Sitemaps shown | Referring page(s) shown |
| --- | --- | --- | --- |
| `/` | 30 Nov 2026, 02:03:02 | /sitemap.xml | None detected |
| `/compress` | 28 Nov 2026, 12:08:45 | Temporary processing error | / |
| `/image-compressor` | 28 Nov 2026, 12:08:45 | Temporary processing error | /about |
| `/jpg-compressor` | 28 Nov 2026, 20:23:52 | /sitemap.xml | / |
| `/jpeg-compressor` | 22 Nov 2026, 04:22:23 | Temporary processing error | /sitemap |
| `/png-compressor` | 28 Nov 2026, 20:21:51 | /sitemap.xml | /archive-compressor |
| `/webp-compressor` | 24 Nov 2026, 16:29:50 | Temporary processing error | / |
| `/gif-compressor` | 22 Nov 2026, 01:45:53 | Temporary processing error | /sitemap |
| `/video-compressor` | 30 Nov 2026, 09:33:01 | /sitemap.xml | / |
| `/webm-to-mp4` | 28 Nov 2026, 20:27:52 | /sitemap.xml | /blog/what-privacy-claim-really-means |
| `/mp3-compressor` | 22 Nov 2026, 06:52:21 | Temporary processing error | /jpeg-compressor |
| `/wav-compressor` | 22 Nov 2026, 01:51:32 | /sitemap.xml | /compress; / |
| `/pdf-compressor` | 21 Nov 2026, 22:16:10 | Temporary processing error | / |
| `/zip-compressor` | 22 Nov 2026, 00:36:25 | /sitemap.xml | / |
| `/archive-compressor` | 22 Nov 2026, 00:57:44 | /sitemap.xml | / |
| `/about` | 24 Nov 2026, 18:59:47 | /sitemap.xml | / |
| `/contact` | 27 Nov 2026, 17:16:26 | /sitemap.xml | /mp3-compressor |
| `/privacy` | 22 Nov 2026, 00:15:15 | Temporary processing error | / |
| `/terms` | 22 Nov 2026, 00:09:51 | Temporary processing error | / |
| `/disclaimer` | 22 Nov 2026, 00:31:06 | Temporary processing error | / |
| `/blog` | 22 Nov 2026, 02:37:11 | Temporary processing error | /sitemap |
| `/sitemap` | 24 Nov 2026, 11:29:51 | Temporary processing error | /zip-compressor |
| `/blog/how-browser-compression-works` | 22 Nov 2026, 01:08:18 | /sitemap.xml | /compress |
| `/blog/honest-file-size-reporting` | 22 Nov 2026, 01:48:53 | Temporary processing error | /sitemap; /zip-compressor |
| `/blog/choosing-a-compression-mode` | 22 Nov 2026, 01:02:58 | /sitemap.xml | / |
| `/blog/what-privacy-claim-really-means` | 27 Nov 2026, 00:09:49 | Temporary processing error | /zip-compressor |
| `/blog/compressing-files-for-the-web` | 22 Nov 2026, 01:13:36 | Temporary processing error | / |

Exact extracted fields and hashes: `.qa-results/phase4/index-inventory/google-native-expanded-fields.json`; immutable raw copies: `native-google-final27-snapshot/`. Some last-crawl dates predate W. Indexed-state evidence therefore does **not** certify that Google has recrawled the latest W copy; the separately pinned ordinary HTTP audit establishes current served-source parity.

Raw ledger: `.qa-results/phase4/google/canonical-inspections.json`. A URL Inspection “on Google” result is an indexed-state observation, not a ranking, traffic, freshness or future-availability guarantee. No extra canonical was created by counting `/wav-to-mp3` twice.

## Deliberately excluded surfaces

`/admin/` returns 200 with `noindex, nofollow`; the stored unpublished article returns 404/noindex. `/ads.txt` currently returns 404 because no AdSense account/seller ID exists; no placeholder was added. None belongs in the XML sitemap. The notices text is retained as an accessible legal resource. Other unknown routes remain errors rather than new indexable content.

## Appropriate next actions

The native seven-day performance export covers **22–28 November 2026**, Web search: **5 clicks, 204 impressions, 2.5% CTR, average position 41.9**. Its 61 query rows and 27 page rows are separate aggregations, not query-to-page attribution. The separate 29–30 November partial 24-hour observation (0 clicks/77 impressions, position 49) must not be treated as a comparable completed window. Keep these dated exports separate from the older Phase 3 4/130 snapshot. See the [editorial intent map and roadmap](PHASE4-EDITORIAL-QUALITY-REPORT.md) for evidence-led priorities; indexed status, reported position and current live source parity are different facts.

1. Preserve the completed 27-row native register and exact expanded crawl/canonical/discovery fields. Reinspect only after a meaningful content or indexing change; avoid repeated unchanged requests.
2. Preserve the four intended exclusions. They do not warrant deleting content, removing protection, or repetitive indexing requests.
3. Publish the reviewed `/compress` metadata correction through the genuine draft/review/CI/Cloudflare workflow. Verify the final production commit, HTML description/canonical and sitemap before considering a single appropriate recrawl request for that changed URL.
4. Record any real request/receipt separately from later crawl/index status. No Phase 4 request is claimed by this baseline.
5. Monitor actual report dates, important canonical exclusions and search performance. Do not interpret aggregate delayed counts or a request receipt as a new indexing gain.

## Status boundaries

**PASSED:** W's 27 canonical HTTP/meta/content checks, source/sitemap agreement, alias/resource classifications, three ordinary redirect chains and exact release identity brackets. **INVESTIGATED:** all four excluded URLs, with native inspection/live-test evidence. **PASSED NATIVE:** 27 unique canonical inspections, all on Google, with positive crawl/fetch/index permission and the inspected URL selected as canonical. **IN PROGRESS:** final Phase 4 publication verification. **NOT PERFORMED:** forced indexing of intentional exclusions, new Validate Fix action, security changes or repeated historical submissions. **EXTERNAL:** future recrawl, inclusion and ranking decisions.

The later optional article tool-link selection and shared CTA/table-caption corrections are source-only candidate work pending fresh rendered/release verification. The selected PNG article remains an excluded draft with body/dates unchanged. None of these changes establishes a new Google crawl, indexing request or indexing result.
