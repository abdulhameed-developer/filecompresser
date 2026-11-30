# Bing indexing and IndexNow audit

## 30 November follow-up — read only

The existing sitemap now displays **Success / 27 discovered URLs**, Last submit **11/28/2026** and Last crawl **11/27/2026**. The crawl date precedes the displayed resubmission date; this is not attributed to that action. The aggregate shows two known sitemaps, 54 discovered URLs and zero errors/warnings, while only one row is visible. It is not treated as 54 distinct canonical pages. No new submission was made. Discovery does not establish indexing or traffic. [Dated observation](evidence/2026-11-30/bing-sitemap-observation.json).


28 November 2026 (Asia/Karachi). Native Bing URL status, public technical eligibility, a submission receipt and actual index inclusion are recorded as separate events. A later post-code addendum records one accepted 23-URL native submission. No public verification key or IndexNow integration was created.

## Existing XML sitemap resubmitted — Processing

The existing [XML sitemap](https://filecompresser.com/sitemap.xml) was resubmitted once through the native **More → Re-submit** action. The saved row changes Last submit **11/21/2026→11/28/2026** and Status **Success→Processing**. Last crawl remains **11/25/2026**; one known sitemap, **26 discovered URLs, zero errors and zero warnings** remain unchanged. The after screenshot was actually inspected, and its saved capture time is 28 November 2026 at 16:08:41 UTC.

This records resubmission and pending processing, not a fresh crawl, additional discovery or index/ranking gain. The earlier Success snapshot and Google 3/Bing 23 action proof remain unchanged historical evidence. [Separate sanitized sitemap proof](evidence/2026-11-28/bing-sitemap-resubmission.json) pins the three private before/after files without account identifiers.

## Post-code action: exact 23-URL native batch accepted

The native Bing URL Submission interface accepted the reviewed changed-content batch after the published `f5a8cd7d80c0accf204d1b3cad3bebfce7695d08` code checkpoint. The complete post-action AX tree lists **23 unique URLs**, each **Today at 20:29**, and pagination **1 — 23 of 23**. Submitted today rises **0→23** and quota falls **100→77**, matching the same 23 URLs in the reviewed preparation record. The full before/after screenshots were actually inspected. The after capture was saved 28 November 2026 at 15:30:19 UTC; displayed engine time is retained as shown rather than assigned an unseen processing timestamp.

The final batch comprises Home, About, Blog, Contact, five published guides and fourteen tools. The earlier 22-URL proposal below excluded Contact; the final source-diff review includes its substantive revision. Legal pages, HTML sitemap, draft, aliases and assets remain excluded. This is a **native URL Submission receipt, not IndexNow**. The preparation JSON deliberately keeps `submitted:false`; a new [sanitized post-action record](evidence/2026-11-28/post-code-indexing-actions.json) records the actual acceptance with all 23 URLs and hashes of the unchanged private evidence.

Acceptance does not establish a later crawl or index inclusion. The earlier 26 discovered/not-crawled and one not-discovered inspections retain their exact original times. No ranking/traffic gain or fresh all-URL index inspection is inferred from the quota change.

## Fresh property observations

The owner property's Home chart and confirmed Search Performance report, observed 28 November, show **0 clicks / 0 impressions for 28 August–27 November 2026**. The confirmed Search Performance filter is All, with a keyword table reporting No data available / 0 rows. These are first-party FileCompresser results. They are not Bing Keyword Research demand, a competitor's traffic estimate, or evidence of a worldwide lack of interest in compression tools. The earlier 27 November window was 27 August–26 November and is kept distinct in the keyword plan.

Most inspected URLs in the present register report Discovered but not crawled. Disclaimer instead reports Not discovered: Bing says that inspected address is unknown to it. Each distinction is retained per URL; no crawl/index inclusion is inferred for either state. The generic recommendation to follow the webmaster guidelines does not identify a concrete technical cause. SEO/markup panels described as available for indexed pages are not proof that an inspected URL is indexed.

The pre-release public audit independently returned HTTP 200, index/follow, self-canonical and exact sitemap membership for all 27 canonical URLs. Those checks rule out specific delivery/configuration errors at that timestamp; they do not override Bing's crawl state. The historical Phase 2 WebM Live URL test was eligible with no reported issues. A fresh 28 November live test of the honest-file-size article returned HTTP 200, eligible for indexing and no reported SEO/GEO issues. Its captured Live URL panel is separated from the Bing Index status: eligibility does not establish that it has been crawled or indexed. No live test of every URL or index guarantee is claimed.

All 27 canonical URLs now have an actual Bing Index capture: **26 Discovered but not crawled**, and **Disclaimer Not discovered**. The earlier honest-file-size Live URL capture is preserved separately and was followed by a real index-tab inspection. No indexed status is inferred from eligibility.

## Individual canonical URL register

<!-- BEGIN:phase3-bing-url-register -->
Current native index-status coverage: **27/27 URLs inspected**. Additional live-only captures: 0. States: Discovered, not crawled 26, Not discovered 1. Uninspected rows remain explicit. Technical HTML checks are the dated pre-release observation; native engine status has its own timestamp.

| Canonical URL | HTTP / robots / canonical / XML | Engine status | Last crawl / discovered | Checked UTC | Next action |
|---|---|---|---|---|---|
| [/](https://filecompresser.com/) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T08:47:11.261Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/about](https://filecompresser.com/about) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T08:49:51.884Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/blog](https://filecompresser.com/blog) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T08:50:49.385Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/privacy](https://filecompresser.com/privacy) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T08:51:39.238Z | Keep useful/indexable as intended; no forced indexing to increase totals. |
| [/terms](https://filecompresser.com/terms) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T08:53:28.008Z | Keep useful/indexable as intended; no forced indexing to increase totals. |
| [/disclaimer](https://filecompresser.com/disclaimer) | 200; index; self; XML | Not discovered | Not supplied / not crawled | 2026-11-28T08:55:44.562Z | Keep useful/indexable as intended; no forced indexing to increase totals. |
| [/contact](https://filecompresser.com/contact) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T08:59:13.572Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/sitemap](https://filecompresser.com/sitemap) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:00:48.816Z | Keep useful/indexable as intended; no forced indexing to increase totals. |
| [/blog/compressing-files-for-the-web](https://filecompresser.com/blog/compressing-files-for-the-web) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:01:20.543Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/blog/what-privacy-claim-really-means](https://filecompresser.com/blog/what-privacy-claim-really-means) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:03:53.741Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/blog/choosing-a-compression-mode](https://filecompresser.com/blog/choosing-a-compression-mode) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:06:50.426Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/blog/honest-file-size-reporting](https://filecompresser.com/blog/honest-file-size-reporting) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:36:53.769Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/blog/how-browser-compression-works](https://filecompresser.com/blog/how-browser-compression-works) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:14:57.039Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/compress](https://filecompresser.com/compress) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:16:59.074Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/image-compressor](https://filecompresser.com/image-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:21:42.051Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/jpg-compressor](https://filecompresser.com/jpg-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:25:13.335Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/jpeg-compressor](https://filecompresser.com/jpeg-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:34:10.303Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/png-compressor](https://filecompresser.com/png-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:34:32.302Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/webp-compressor](https://filecompresser.com/webp-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:34:46.940Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/gif-compressor](https://filecompresser.com/gif-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:35:00.878Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/video-compressor](https://filecompresser.com/video-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:35:20.718Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/webm-to-mp4](https://filecompresser.com/webm-to-mp4) | 200; index; self; XML | Discovered, not crawled | Discovered 26 Nov 2026 | 2026-11-28T08:45:51.428Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/mp3-compressor](https://filecompresser.com/mp3-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:35:35.152Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/wav-compressor](https://filecompresser.com/wav-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:35:44.682Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/pdf-compressor](https://filecompresser.com/pdf-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:36:18.746Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/zip-compressor](https://filecompresser.com/zip-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:36:34.457Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
| [/archive-compressor](https://filecompresser.com/archive-compressor) | 200; index; self; XML | Discovered, not crawled | Discovered 21 Nov 2026 | 2026-11-28T09:36:43.008Z | Native submission receipt recorded 28 Nov; await later crawl/index observation. |
<!-- END:phase3-bing-url-register -->

## Other Bing panels and scope

| Panel | Current evidence boundary |
|---|---|
| Home / property performance | Fresh first-party 0 clicks / 0 impressions, 28 August–27 November. Confirmed Search Performance filter All; keyword table No data available / 0 rows. |
| URL Inspection | All 27 exact native index captures: 26 discovered/not crawled, Disclaimer not discovered. No pending row is filled from XML. |
| Live URL tests | Fresh honest-file-size article test recorded separately as eligible/HTTP 200; other tests remain untested or historical until captured. |
| Site Explorer | Fresh Indexed URLs filter: No data available. This is the selected panel's response, not a universal link/URL total. |
| Sitemaps | Fresh panel observation: one known sitemap, Success, 0 errors / 0 warnings, 26 discovered URLs; submitted 21 November, last crawled 25 November. Public XML's 27 URLs and engine discovery/indexing are different states. |
| Keyword Research | Dated Phase 2 three-month research estimates remain historical in the keyword plan; not our traffic or monthly searches. |
| Backlinks / recommendations | Fresh native panels both say No data available. This does not prove zero existing backlinks or zero possible issues. |
| Site Scan history | Freshly viewed existing scan: Bing fixes verification – 23 Nov 2026, 28 pages / 0 errors / 0 warnings. The other Az history row has 29 pages / 1 error / 28 warnings; both display completed 5 days ago. No new scan or detailed root-cause claim for that other history row. |
| IndexNow activity | Fresh displayed last-9-hours window shows a dash and No data available; not a lifetime zero or proof no previous event ever occurred. |
| URL Submission | Post-code native batch accepted: 23 exact rows / Today at 20:29; daily count0→23 and quota100→77. This is separate from later crawl/index status. |

The [sanitized health record](evidence/2026-11-28/search-console-health.json) retains exact panel scope, dates, both historical scan rows and private capture hashes. Fresh observations do not replace or rename historical scan results. A non-crawled state alone does not prove a robots error, and fixing content does not make an engine crawl immediately.

## IndexNow evaluation

IndexNow was evaluated against its [protocol documentation](https://www.indexnow.org/documentation) and [FAQ](https://www.indexnow.org/faq). It can notify participating engines about added, changed or deleted URLs. Host ownership is demonstrated by a publicly fetchable key text file. An HTTP acceptance receipt is not proof of crawling or indexing; engines retain their own schedules and inclusion decisions. Unchanged/repeated notifications are unnecessary, and rate-limit/error responses must be handled explicitly.

**Implementation status: evaluated, not implemented.** No key was generated, public asset added, configuration changed or automated notifier installed. This 27-canonical-URL site has a small, reviewed change batch and an existing authenticated Bing submission interface. One appropriate native submission after public-release verification is adequate for the present work; adding a second mechanism now would not resolve an engine's independent indexing decision.

If future publishing volume warrants automation, release verification must first establish the exact deployed commit and public content parity. The queue should deduplicate genuinely changed canonical content and distinguish additions, changes and deletions. Record receipts and failures, honor service retry guidance, and exclude unchanged pages, draft/utility assets and aliases. A public host-proof file would be an intentional protocol artifact, not an account login credential. This future design is documented only; it is not an implemented feature or evidence of a submission.

## Earlier proposed genuine-change queue — retained planning history

This is the **earlier proposed queue, not a submission receipt**. Its 22 destinations are retained as planning history. The final reviewed batch above has 23 because Contact also has substantive changes; the actual accepted URL set is in the post-action evidence.

- Homepage: [FileCompresser](https://filecompresser.com/).
- Fourteen existing tools: [general files](https://filecompresser.com/compress), [images](https://filecompresser.com/image-compressor), [JPG](https://filecompresser.com/jpg-compressor), [JPEG](https://filecompresser.com/jpeg-compressor), [PNG](https://filecompresser.com/png-compressor), [WebP](https://filecompresser.com/webp-compressor), [GIF](https://filecompresser.com/gif-compressor), [video](https://filecompresser.com/video-compressor), [WebM to MP4](https://filecompresser.com/webm-to-mp4), [MP3](https://filecompresser.com/mp3-compressor), [WAV to MP3](https://filecompresser.com/wav-compressor), [PDF](https://filecompresser.com/pdf-compressor), [ZIP creation](https://filecompresser.com/zip-compressor) and [ZIP extraction](https://filecompresser.com/archive-compressor).
- [Blog listing](https://filecompresser.com/blog) and the five existing guides: [format choice](https://filecompresser.com/blog/compressing-files-for-the-web), [privacy](https://filecompresser.com/blog/what-privacy-claim-really-means), [compression modes](https://filecompresser.com/blog/choosing-a-compression-mode), [honest file sizes](https://filecompresser.com/blog/honest-file-size-reporting) and [browser processing](https://filecompresser.com/blog/how-browser-compression-works).
- [About](https://filecompresser.com/about), after confirming its substantive revision is public.

Privacy, Terms, Disclaimer, Contact and the HTML sitemap remain useful/indexable as intended, but are excluded from this growth submission batch. Admin, notices, assets, aliases and the unpublished article are excluded. No legal or utility URL is forced into the index to improve a count. This was the earlier planning decision. The later reviewed Contact change and accepted 23-URL receipt are explicitly recorded above; the old draft is not silently relabelled as that receipt.

## Evidence and remaining limitation

The [dated JSON evidence](evidence/2026-11-28/search-indexing-audit.json) contains all canonical rows, capture timestamps, extracted discovery dates and private snapshot hashes. The [CMS/public content audit](CMS-LIVE-CONTENT-AUDIT.md) records source-to-render checks separately. Remaining unknown panel data and native inspections stay explicit. Bing's later crawl/index decisions and real audience growth require future observations; neither can be promised by a request or a local test.
