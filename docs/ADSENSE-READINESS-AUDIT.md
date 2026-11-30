# AdSense readiness audit

30 November 2026. **Advertising is disabled. The site is not ready for an AdSense review request or ad activation.** The engineering and content preparation below is implemented; owner/account, legal, consent and actual provider-integration work remains separate. This is a product and technical audit, not a Google approval or legal-compliance certification.

## Current account and implementation

Root inspected the AdSense page using the signed-in account matched to the verified Search Console owner. It reports **no AdSense account**. No signup, payment declaration, terms acceptance, site-review request or ad configuration was performed. The private native receipt is `.qa-results/phase4/adsense/account-status.txt`; account-specific identity is not copied here.

**Owner decision:** prepare the application checklist and keep ads disabled. This is not authorization to create an account, accept terms, request review or activate advertising. The implementation follows that decision. The live `4a87d96` branch-switcher migration has successful CI/Cloudflare and 28 exact public views, but it does not deploy the pending advertising-boundary candidate. Advertising remains absent; the full Phase 4 build/export/live gate still applies to that source candidate. See [the handbook migration checkpoint](FILECOMPRESSER-SEO-OPERATIONS-HANDBOOK.md) and final acceptance record for separate release identities.

There is no verified publisher ID, seller snippet, registered AdSense site, approval, Policy Center result or payment setup to report. These are **blocked/not established**, rather than passed. No placeholder seller record, ad unit or publisher ID was added.

The implementation adds a small server-rendered boundary only after article content/references and before the separate tool CTA. `lib/advertising-policy.ts` explicitly keeps the provider unintegrated and advertising disabled. The boundary returns `null`: no visible placeholder, reserved blank area, script, storage, CMP or request. It is not a working ad-network integration. There is no environment/editor/URL switch that turns it on. Tool workspaces, homepage, listing pages, trust pages, drafts, archived content, aliases and errors remain excluded.

## Current official research

All nine owner-supplied Google pages were opened and researched on 30 November; separate unauthenticated HTML downloads returned HTTP 200 for all nine. Raw snapshots, hashes and research receipts are under `.qa-results/phase4/adsense/research/`. Google can change these policies; recheck before activation.

| Official source | Requirement and present disposition |
| --- | --- |
| [Eligibility](https://support.google.com/adsense/answer/9724) | Original, useful, policy-compliant content and an adult applicant are required. Age/payee eligibility needs the owner; it is not inferred from the site or account name. |
| [Site readiness](https://support.google.com/adsense/answer/7299563) | Useful original pages, understandable navigation and a good experience matter. All 27 canonical source pages were individually reviewed; original guides and working-tool explanations are retained. |
| [Site not ready](https://support.google.com/adsense/answer/12176698) | Reachability, sufficient original content, policy issues and site connection can prevent review. The default Python 403/error 1010 now has a bounded managed-Pages client-identity diagnosis, with honest descriptive-client control requests succeeding; the separate browser QUIC failure remains unresolved. Neither establishes universal reviewer/crawler access. See [the Bing plan](PHASE4-BING-INDEXING-PLAN.md) and [official Pages guidance](https://developers.cloudflare.com/pages/platform/known-issues/#browser-integrity-check-on-pages). Google also documents Search Console ownership as a connection alternative, so a verification script is not added speculatively. |
| [Program policies](https://support.google.com/adsense/answer/48182) | No fabricated traffic, deceptive placement, non-content inventory or misleading download/navigation ads. All functional pages are excluded by this product's conservative placement policy. |
| [Required privacy content](https://support.google.com/adsense/answer/1348695) | Actual Google/vendor cookie use, data practices and user choices need accurate disclosure once configured. Today's ad-free Privacy Policy stays unchanged. |
| [Site ownership](https://support.google.com/adsense/answer/91205) | Ability to edit the site's HTML supports technical ownership verification. Repository/hosting access is not proof of the legal payee, age, address or business identity. |
| [Consent/CMP requirements](https://support.google.com/adsense/answer/13554116) | Personalized advertising in the EEA/UK/Switzerland requires a Google-certified TCF CMP. No CMP is configured or loaded. The actual region, vendor and consent design must be reviewed before ad requests. |
| [Invalid traffic](https://support.google.com/adsense/answer/16737) | Both fraudulent and accidental interactions matter. Never click live ads, solicit ad clicks, buy artificial traffic, or use automated processing/QA against live ad inventory. Current QA cannot create ad impressions because no integration exists. |
| [Ads.txt issues](https://support.google.com/adsense/answer/12171244) | Use the real account's exact seller information when applicable; root delivery and account detection are separate checks. No real record is available, so no `public/ads.txt` is shipped. |

The [ads.txt guide](https://support.google.com/adsense/answer/12171612) describes ads.txt as recommended, not universally mandatory. If a domain uses it, the authorized seller information must be accurate. The absence of a speculative file is not represented as an account authorization result. Later work must use the account-provided snippet, verify root HTTP 200 and exact bytes, then observe AdSense's own detection; detection can take time.

The [placement policy](https://support.google.com/adsense/answer/1346295) specifically warns about ads near download/play/navigation controls. It permits web-based pages; its software-application examples include extensions, toolbars and desktop applications. **This audit does not claim that every web tool is categorically ineligible.** Excluding FileCompresser's tools is a deliberate risk-reducing product choice. Google retains the actual eligibility decision.

The [Publisher Policies](https://support.google.com/adsense/answer/10502938) also address low-content screens, replicated content, ads interfering with actions, accurate declarations and privacy disclosures. No minimum word count, fixed article count, traffic threshold, guaranteed approval or universal waiting period is invented here.

## Page-by-page placement decision

Every row currently has **zero ads**. “Candidate” means eligible only for a future placement review after the account, content, consent and provider gates pass; it does not mean Google approved the page.

| Canonical route | Content/placement assessment |
| --- | --- |
| `/` | Useful tool discovery and explanatory content; excluded to protect file selection and navigation. |
| `/compress` | Mixed dispatch, upload/settings/results/download workflow; excluded. ZIP-related metadata ambiguity identified separately. |
| `/image-compressor` | Mode/target explanations support the actual image workspace; excluded. |
| `/jpg-compressor` | Upload-limit and photo-quality guidance; functional surface excluded. |
| `/jpeg-compressor` | Same codec with naming/metadata guidance; functional surface excluded. |
| `/png-compressor` | Lossless/color-reduction/target and transparency guidance; functional surface excluded. |
| `/webp-compressor` | Still-image, transparency and quality guidance; functional surface excluded. |
| `/gif-compressor` | Palette/timing/looping instructions; functional surface excluded. |
| `/video-compressor` | Codec/height-cap/time/quality guidance; functional surface excluded. |
| `/webm-to-mp4` | Fixed compatible MP4 conversion and larger-output caveat; functional surface excluded. |
| `/mp3-compressor` | Bitrate and lossy-generation guidance; functional surface excluded. |
| `/wav-compressor` | WAV-to-MP3 listening-copy guidance; functional surface excluded. |
| `/pdf-compressor` | Structural-only optimization and signed/encrypted restrictions; functional surface excluded. |
| `/zip-compressor` | Packaging, byte preservation and no-encryption explanation; functional surface excluded. |
| `/archive-compressor` | Extraction, integrity/expansion bounds and malware caveat; functional surface excluded. |
| `/blog` | Guide listing/navigation; excluded. |
| `/blog/how-browser-compression-works` | Original processing pipeline, diagram, first-party implementation details and MDN references; future editorial candidate. |
| `/blog/honest-file-size-reporting` | Distinct result cases and a useful actual-byte boundary example; future editorial candidate. |
| `/blog/choosing-a-compression-mode` | Settings, protected dimensions, byte targets and quality trade-offs; future editorial candidate. |
| `/blog/what-privacy-claim-really-means` | Precise privacy scope and a practical network-check exercise; future editorial candidate. |
| `/blog/compressing-files-for-the-web` | Format decision guide, arithmetic example, technical references and tool links; future editorial candidate. |
| `/about` | Actual product/toolkit and support information; trust page excluded. Verified operator identity remains an owner fact. |
| `/contact` | Troubleshooting and support mail access; excluded. Mailbox response/SLA not tested. |
| `/privacy` | Current technical notice; excluded. Advertising changes require approved, setup-specific disclosures. |
| `/terms` | Responsibilities and limits; excluded. Existing engine-use wording needs owner/legal review. |
| `/disclaimer` | Practical output and device limits; excluded. Liability provisions need jurisdiction-specific review. |
| `/sitemap` | Navigation directory; excluded. |

The `/wav-to-mp3` alias, unpublished article, unknown/404 routes, `/admin`, assets and machine-readable endpoints are not ad inventory. The exact five-path allowlist prevents a newly written article becoming an ad candidate automatically. It does **not** prevent ordinary new articles from being published: they remain ad-free until separately reviewed.

## Consent and privacy before activation

The public policy accurately describes selected-file processing, ordinary Cloudflare requests, support email and separate editor sessions. Automatic RUM remains disabled. Preparing advertising does not authorize analytics, selected-file collection or unrelated tracking.

Before enabling any Google/vendor requests, prepare an owner-approved notice that matches the selected ad products: third-party data/cookie use, participating vendors and links, applicable personalized-ad choices, privacy rights and contact procedure. Preserve the distinction between local file contents and advertising/connection data. Do not leave an ad-free statement in place after adding a tracker, and do not publish future cookie practices as though already active. [Google's required privacy guidance](https://support.google.com/adsense/answer/1348695).

The [EU user consent policy](https://www.google.com/about/company/user-consent-policy/) requires legally valid consent where applicable, records and a way to revoke it, plus clear identification of data recipients. Non-personalized ads are not a blanket exemption from cookie/storage duties. Google's CMP certification is not a full legal-compliance certification.

**Candidate to assess after account setup:** Google's own Privacy & messaging European regulations message. Google's current [certified list](https://support.google.com/adsense/answer/13554116) includes Google LLC CMP 300 for web/app and describes those messages as certified. No solution has been selected, configured or tested here because there is no AdSense account or approved vendor/region plan. Do not substitute a hand-written banner for a certified integration. Consent, rejection, withdrawal, regional behavior and actual request ordering need browser tests on the chosen setup.

## Owner facts and release gates

Missing facts must come from the operator, not a guess based on the domain, language or timezone:

1. Legal operator/payee name, individual/business status, actual country and adult applicant eligibility; applicable public contact/address requirements.
2. Owner-created account and acceptance of the real terms/payment requirements; actual publisher ID and site state.
3. Rights to the logo, raster illustrations and published material. Original explanatory text/SVGs and code notices were inspected, but a repository cannot certify the owner's chain of title.
4. Actual hosting/mailbox retention and rights-request procedure; applicable jurisdiction and legal review of Terms/Disclaimer.
5. Intended ad products, regions/vendors and consent choices; approved privacy wording and CMP design.

Do not collect these private account/payment details in a public repository. Once verified, root may prepare the concrete site application for owner approval. **No Request Review action is authorized by this audit.**

A later advertising release must independently implement and review the real provider adapter, exact authorized seller declaration decision, clearly labelled editorial-only placement, responsive format and space reservation before loading, refusal/no-fill behavior, consent ordering and withdrawal, keyboard/contrast behavior, accidental-click separation and CLS/performance. Disabled mode has no reserved gap; no fake ad unit is used to simulate that future work.

That review must also cover navigation **from a monetized article into a file tool**. A server-rendered placement allowlist scopes markup; it does not by itself unload a third-party script previously loaded in the same document. Next's client navigation can retain that runtime. A future integration needs a reviewed document/isolation boundary and an actual article→tool network/lifecycle test before it can preserve the current no-third-party-code tool workflow. No provider is loaded today, so this is an activation requirement rather than a present privacy incident. Update affected privacy/pipeline guides as well as the legal notice when actual network behavior changes.

## Verification and limits

### Owner checklist: preparation only

The owner's decision is **prepare the checklist and keep ads disabled**. Complete these in order; do not place personal, payment or identity documents in this repository:

1. Confirm the real operator/payee, age eligibility, business/individual status, actual country, rights to published material and required public contact details.
2. Review the current useful content and genuine navigation; approve any necessary operator/legal corrections with qualified advice. No fixed article count or traffic threshold is an approval guarantee.
3. When the owner chooses to proceed, create the actual AdSense account personally, review its real terms/payment requirements, and add the verified domain. This phase creates no account and accepts no terms.
4. Record the real account/site status and exact verification method. Any provider code, seller record, regional CMP and privacy change needs a separate concrete reviewed implementation; do not paste example publisher IDs.
5. Recheck editorial placement, consent-before-request behavior where required, withdrawal, no-fill, article-to-tool isolation, downloads, mobile, keyboard access and CLS/performance. Preserve the ad-free file-processing contract.
6. Only after those gates pass, obtain the owner's specific authorization for the actual account review/activation action and retain its receipt. A submitted review is not approval, revenue or indexing.

Until then, there is no application to submit or seller ID to publish. Ordinary editorial maintenance, original guides and search monitoring do not require enabling ads.

| Area | Status |
| --- | --- |
| Nine supplied official resources | RESEARCHED; nine raw HTTP 200 captures retained |
| All 27 canonical source pages | INDIVIDUALLY REVIEWED; 14 tools and five guides included |
| Disabled policy/boundary and article-only insertion | IMPLEMENTED |
| Focused policy/SSR regressions | 48 PASSED; targeted ESLint PASSED |
| Current ad loader/units/CMP/seller file | ABSENT by design |
| Full Phase 4 build/export/live/browser verification | ROOT RELEASE GATE; not inferred from these focused tests |
| Real AdSense account/site review/approval | BLOCKED: no account; no signup or review request |
| Owner/legal/privacy/CMP/vendor details | AWAITING OWNER/LEGAL REVIEW |
| Actual ad loading, no-fill, consent and post-ad CLS | NOT IMPLEMENTED / NOT TESTED |

Evidence: `.qa-results/phase4/adsense/route-content-review.json`, `focused-checks.json`, `focused-1.log`, `focused-2.log`, and `research/official-nine-downloads.json`. The route audit is a fresh source/editorial review. Historical Phase 3 visual/tool tests retain their dates and identities; they are not relabelled as a new Phase 4 browser audit. See [editorial review](PHASE4-EDITORIAL-QUALITY-REPORT.md) and [Phase 3 handover](PHASE3-FINAL-HANDOVER.md).

The later candidate adds an optional article Related tools selection and shared heading/table-caption usability corrections; the selected PNG draft remains excluded. Fresh all-route responsive/focus acceptance and final release are still pending. These source changes do not create an AdSense account, authorize terms/review, activate ads or establish post-ad performance.
