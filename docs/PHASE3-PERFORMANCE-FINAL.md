# Phase 3 final performance verification

30 November 2026. Final release W `7d652a293eeae435f15bc35f4dc3e53d346320aa` is pinned by ordinary homepage/release GETs before and after one planned official PageSpeed analysis. Both profiles show No Data for real-user metrics. No score rerun or protocol/security workaround was used.

| Official homepage profile | Performance | Accessibility | Best Practices | SEO | FCP / LCP | TBT | CLS | Speed Index |
| --- | ---: | ---: | ---: | ---: | --- | --- | ---: | --- |
| Mobile | 100 | 100 | 100 | 100 | 1,004ms / 1,004ms | 4ms | 0 | 1,441ms |
| Desktop | 100 | 100 | 100 | 100 | 255ms / 255ms | 0ms | 0 | 409ms |

Metrics above come from the native calculator link; UI display values are rounded. Lighthouse 13.6.0 / HeadlessChromium 157.0.8103.38, emulated Moto G Power / Slow 4G and desktop. The two quiet pre-analysis CPU samples are 5.54% and 7.06%; no owned build, screenshot suite, processing or other audit ran concurrently.

[Official report](https://pagespeed.web.dev/analysis/https-filecompresser-com/ntts5xo7i6feic45r755us?form_factor=mobile), [full evidence](evidence/2026-11-30/final-official-pagespeed.json), [earlier official baseline](PHASE3-PAGESPEED-BASELINE.md). Baseline scores are already 100 on both profiles: these results preserve them, not a gain above 100. One lab observation does not establish site-wide scores, field Core Web Vitals, physical-device speed, complete accessibility/security or ranking gains.

![Final official mobile view](evidence/2026-11-30/pagespeed-final-mobile.jpg)

![Final official desktop view](evidence/2026-11-30/pagespeed-final-desktop.jpg)

## Five-route CLI batch — all outcomes retained

The single unchanged Lighthouse 13.6.0 batch exits **1: seven valid measurements and three failures**. No case was rerun. W/home identity, original runner and baseline bytes remain unchanged. Quiet preflight samples are 10.23% and 7.83%. The score goal is not met; failed measurements are not assigned zero or 100 scores.

| Route | Mobile P / A / BP / SEO | Desktop P / A / BP / SEO |
| --- | --- | --- |
| `/` | 96 / 100 / 100 / 100 | 100 / 100 / 100 / 92 |
| `/png-compressor` | 96 / 100 / 100 / 100 | CHROME_INTERSTITIAL_ERROR |
| `/webm-to-mp4` | 98 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/pdf-compressor` | 99 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/blog/how-browser-compression-works` | NO_NAVSTART | CHROME_INTERSTITIAL_ERROR |

Home desktop SEO 92 reports **“Fetch of robots.txt failed”**; no malformed directive or specific protocol cause is established. A subsequent single ordinary GET returns HTTP 200/text/plain, 138 bytes, exactly matching the tested valid robots file. This does not replace or upgrade the failed Lighthouse audit. PNG desktop/article desktop hit browser interstitials. Article mobile received HTTP 200/h3 but its trace lacks NAVSTART; **not all three failures are classified as transport failures**.

There are only **five valid paired before/after comparisons**, two valid final results whose original baselines failed, and three final failures whose original baselines were valid. The eight original valid/two invalid baseline reports stay retained. Deltas are single-sample comparisons, not causality or statistically established gains. [Complete scores, metrics, deltas and raw-report hashes](evidence/2026-11-30/final-cli-lighthouse.json).

Actual mobile TBT is 235/204/170/144ms across the four valid mobile routes; every valid CLI CLS is 0. Home mobile main-thread work is 1.616s, including about 590ms style/layout and 533ms scripting. Unused-JS/CSS and render-blocking estimates remain optimization opportunities, not guaranteed savings or identified application defects. Unattributed reflow is not assigned to an application handler without a source trace. No functionality was removed or audit settings altered to raise scores.

## Independent coverage of the missing page profiles

One Google-hosted PNG analysis and one article analysis complete the missing-profile coverage, with all outcomes retained. Each service call computes both profiles; these are different-platform supplements, not CLI retries/replacements. The article's valid mobile 99 result was not retaken.

| Independent supplement | Mobile P / A / BP / SEO | Desktop P / A / BP / SEO |
| --- | --- | --- |
| PNG | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| Browser-processing article | 99 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |

PNG raw calculator metrics: mobile FCP/LCP 902ms, TBT 0, CLS 0, SI 902ms; desktop FCP 241ms / LCP 461ms, TBT 10ms, CLS 0, SI 278ms. Article: mobile FCP 903ms / LCP 2,103ms, TBT 10ms, CLS 0, SI 903ms; desktop FCP 241ms / LCP 479ms, TBT 0, CLS 0, SI 293ms. All show No Data for field metrics. One ordinary W/home identity bracket passes before/after each analysis; no source changed.

All five representative routes now have at least one scored report for both profiles **across two environments**. This is not an uninterrupted 10/10 CLI run, and does not change its failed protocol/SEO 92 or its actual 96–100 performance scores. No score is selected as universally representative, and 100 in all factors everywhere is not achieved.

[PNG official report](https://pagespeed.web.dev/analysis/https-filecompresser-com-png-compressor/xf61doe3m70t3ux6fke0g6?form_factor=mobile), [PNG proof](evidence/2026-11-30/pagespeed-png-supplement.json), [article official report](https://pagespeed.web.dev/analysis/https-filecompresser-com-blog-how-browser-compression-works/1uffzjufmc2ua6bwrqyzwd?form_factor=mobile), [article proof](evidence/2026-11-30/pagespeed-article-supplement.json), [separate robots diagnostic](evidence/2026-11-30/robots-final-diagnostic.json).

The raw earlier unplanned 28 November and 30 November 10:08 reports remain retained privately, separately from these three intentionally initiated final analyses. The first homepage desktop raster still showed Mobile and was excluded; its separately refreshed Desktop screenshot was visually verified before publication.
