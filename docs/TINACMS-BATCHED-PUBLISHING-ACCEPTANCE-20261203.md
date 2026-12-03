# TinaCMS batched publishing acceptance — 3 December 2026

This is an evidence ledger, not a claim that the complete hosted workflow has passed. It separates implementation/source verification, actual hosted saving, verified production deployment and successful publishing-state acknowledgement. Both B and the later App-merged C reached production and were automatically acknowledged only to their captured source. Actual draft absence and a real draft-only hosted no-op also passed. Scheduled-event delivery and the follow-up editor-copy release remain outstanding at this checkpoint.

## Release and state identities

| Item | Verified identity or result |
| --- | --- |
| Previous production / last integrated authoring baseline D | `1dd45037143eab6aebfa6691446d8fb7b725868e` |
| Infrastructure PR | [PR 10](https://github.com/abdulhameed-developer/filecompresser/pull/10), normally merged |
| Verified PR 10 head | `637fe49faafc46ceddf0aad4c8519d6b20dcc5e3` |
| Infrastructure main N | `a51be6750e07807fb7c251a5669e962bed2af748` |
| N main CI | [47055594551](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47055594551), passed |
| N Cloudflare production | `1ba83691-b2cf-472c-9df1-d7bdd0e86ea8` |
| Actual N public verification | Retained `production-N/publication-verification.json`: `passed: true`; exact public marker, source/content, draft/export, robots and final identity checks passed |
| Explicit seed run | [47056568401](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47056568401), passed |
| Seed state branch head | `2ffa6cead7a4fe9cacd6345b3e47b68a41725cd4` |
| Successful authoring watermark after seed | D; seed did not prematurely acknowledge B |
| Successful authoring watermark after first batch | B `cee0b013bbfbcd3562967e1f840e57f50ccca3b2`; generation 1, `pending: null` |
| Current successful authoring watermark after C | C `7253f96a99a92fdff8db042dd7edb4ccf21f83aa`; generation 2, `pending: null`; later draft-only S2 remains unacknowledged |
| Captured four-Save source B | `cee0b013bbfbcd3562967e1f840e57f50ccca3b2` |
| First batch ID | `d085c516ddee742c550544aec6197dcd9c07fc710e2eeb7c7cafa05084364e6e` |
| First batch branch | `cms-publish/d085c516ddee742c550544ae` |
| First batch PR | [PR 11](https://github.com/abdulhameed-developer/filecompresser/pull/11), closed and normally merged at `2026-12-03T07:25:42Z` |
| First batch candidate | `fbf121959a4b65d22fff0d0e5f75c6974b387fba` |
| First batch candidate tree | `20dd77b287c77876a74027e5615701c2a3482d1e` |
| First batch required candidate CI | [47057103867](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47057103867), passed for exact candidate `fbf12195` |
| First batch normal merge / production main | `6bd9be5ee55b6d184540a5db638863ffae777866` |
| First batch main CI | [47057846994](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47057846994), passed for exact main `6bd9be5` |
| First batch Cloudflare production | `19dd8b1e-4f81-4575-816f-276a389aafd7`, successful production source `6bd9be5` |
| Actual first batch live readback | Public `release.json` confirms `6bd9be5`; native homepage shows `Start with the defaults` / `Adjust settings only when you need to.` All four changed public records were separately rechecked with TLS HTTP after C; `B-four-live-records.json` records the exact expected text and response hashes. |
| Automatic B acknowledgement | [47058552954](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47058552954), passed; `PUBLISHED` recorded at `2026-12-03T07:32:02.283Z` |
| First-batch supervised controls | `CMS_BATCH_ENABLED=true`; `CMS_BATCH_AUTOMERGE_ENABLED` was unset through first-batch owner merge and acknowledgement |
| Current controls for later C acceptance | Both flags `true`; urgent C check created one protected PR and the repository App normally merged it after exact candidate CI passed |
| Later captured source C | `7253f96a99a92fdff8db042dd7edb4ccf21f83aa` |
| Later batch PR / batch ID | [PR 12](https://github.com/abdulhameed-developer/filecompresser/pull/12); `3e81c80ad53c6316bae3317e8192cfc34e4df613f832bc4f3d75bc77e363937f` |
| C candidate / required CI | `61982b706d904d79852aad6f257144026999b615`; [47059079563](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47059079563), passed |
| C normal App merge / actual production main | `f6d1e0b292313a816fc9356ef6f53235017a2f72` |
| C main CI | [47059889374](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47059889374), passed |
| C Cloudflare production | `6a052470-1b9b-43e1-8459-6659f9ee5295`, passed; actual public marker identifies `f6d1e0b` |
| C automatic acknowledgement | [47060488246](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47060488246), passed; actual `PUBLISHED` record at `2026-12-03T07:46:22.384Z` |
| Later draft-only Save S2 | `2e35193affaf3604126a5f68a96ee3b7b9e03df1`, read from retained provider state; outside immutable C |
| Actual hosted no-op | [47060873294](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47060873294), passed; `NO_CHANGES` at `2026-12-03T07:49:06.238Z` |
| State head before/after no-op | `315494e6d789c729a0046321ff3690d42100f924`, unchanged |

The seed run's `PUBLISHED: EXPLICIT_VERIFIED_INITIAL_BASELINE` result acknowledges the already published D baseline using N's independently verified production receipt. It was not evidence of B publication. PR 11's subsequent normal merge, exact main CI, production identity and completed automatic reconciliation now establish B publication and B-only successful acknowledgement. The retained record observes authoring C `7253f96` while acknowledging source B `cee0b013`; it does not mark C published.

## Hosted acceptance matrix

| Test | Status at this checkpoint | Actual evidence and boundary |
| --- | --- | --- |
| A — immediate single Save | **PASSED** | Native Tina Save/reload, successful-save confirmation, immutable Git commit and detector readback. The captured change is included in PR 11's verified production release and successful B watermark. |
| B — multiple Saves form one operation | **PASSED** | Two articles, one homepage step and PNG SEO metadata saved as four commits. One protected PR 11 contains exactly four eligible records, produced one successful consolidated production deployment and was automatically acknowledged as B. |
| C — no public change | **PASSED IN ACTUAL HOSTED WORKFLOW** | Run `47060873294` returned `NO_CHANGES`, validation `PASSED`, eligible paths empty and the owned fixture draft-only. All three refs, successful C watermark, empty PR inventory and exact production deployment remained unchanged. No dummy commit, new PR, production build or state write occurred. |
| D — draft isolation | **PASSED FOR ACTUAL HOSTED SAVE, SOURCE AND PUBLIC ABSENCE** | Owned draft stayed on authoring, was excluded from B/C candidates, and its public route returns 404. TLS-verified public article/blog/sitemap responses contain none of its text. Native browser also shows not found. The owner's existing PNG draft bytes remain unchanged. |
| E — Save C while B is pending | **PASSED FOR B/C CAPTURE AND ACKNOWLEDGEMENT** | Later public and draft Saves stayed outside B. Reconciliation acknowledged B only. Separate C produced PR 12 and its App-merged production release, then was acknowledged as C only, generation 2 and `pending: null`. The still-later draft-only S2 was observed but not acknowledged by C. |
| F — failed validation/publication | **REAL STALE-CHECKOUT REFUSAL AND AUTOMATIC RECOVERY PASSED** | Actual runtime run `47057699707` refused an outdated trusted checkout before any state write. The normal main-CI completion event subsequently ran trusted reconciliation `47058552954`, verified production and acknowledged B. No reseed, duplicate merge or protection change was needed. A failed production deployment has not been deliberately induced. |
| G — overlapping checks | **PASSED for real serialization/reuse** | Two dispatches two seconds apart ran serially and returned the same PR, batch ID and captured source; no duplicate batch PR was created. |
| H — ordinary application release | **PASSED for infrastructure release** | PR 10 used the normal protected PR/main CI/Cloudflare production path independently of the CMS timer. A later application release while a content batch is pending, if tested, requires its own evidence. |
| Actual scheduled event | **NOT YET OBSERVED** | Active committed UTC cron `17 1-23/2 * * *` corresponds to even local hours at :17 in Asia/Karachi. At the 07:50 UTC check the API returned zero scheduled runs. Manual dispatch and CI-event acceptance passed; neither proves actual scheduled-event delivery. |
| Automatic protected merge | **PASSED LIVE** | Repository App normally merged PR 12 as `f6d1e0b` after exact candidate `61982b70` passed strict CI `47059079563`. Actual main CI, Cloudflare production, public source marker and captured-C-only successful acknowledgement also passed. Branch-protection readback remained byte-identical. |
| Actual first batch `PUBLISHED` | **PASSED** | Genuine normal PR merge, exact candidate/main CI, Cloudflare production identity, actual custom-domain/homepage readback and automatic B-only successful watermark all passed. |
| Hosted main-branch Save guard | **PASSED** | Actual native Save attempt on `main` returned `Before Save` error and stated no live edit was submitted. Original field value was manually restored without a commit. Reset behavior is not certified by this test. |

## Four actual Saves captured by B

| Authoring commit | Saved record | Observed result |
| --- | --- | --- |
| `f6b1927415c21b3044f5f44179c0c7cd383fe9cf` | `content/posts/how-browser-compression-works.json` | Native successful Save and reload/readback; updated article description/date retained. |
| `6253fb21553ce747332e01a790110f3d7e75539d` | `content/posts/honest-file-size-reporting.json` | Successful Save and independent source readback; article description/date retained. |
| `2ae480f3fd01baadae28edaaf87e19bcc35f1a5e` | `content/home/home.json` | Saved step title `Start with the defaults` and description `Adjust settings only when you need to.` |
| `cee0b013bbfbcd3562967e1f840e57f50ccca3b2` | `content/tools/png-compressor.json` | Saved PNG SEO description; native successful Save and source readback. |

The actual source detector passed 29 content records, five published posts and 66 references, and selected exactly those four paths. Authoring JavaScript or workflows were not imported. The B report SHA-256 is `b3e4867b02bafc7dbd5e4e266f1f44144c4e2d7b01df312d115b753fa392044c`.

Cloudflare retained one **skipped** record per Save; each showed no deployment available. These are provider records, **not full builds**:

- Article A: `6dc40537-0b0b-4338-88b2-5cc98eb5d8a2`.
- Article B: `e0615cbb-94eb-4468-9c21-82206f18ac7c`.
- Homepage: `bcf79a80-424f-44cb-82d8-a5f4d14c9ebf`.
- PNG SEO: `443535e2-2333-4574-bd81-70afd2379133`.

Each authoring Save had no GitHub Actions run and no check-run build in the corresponding readback. Main remained D during the four-Save test. The later infrastructure merge deliberately produced the separate N production deployment.

## Overlapping checks and later Saves

[Check 47056855036](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47056855036) was created at 07:18:28 UTC and ran from 07:18:32 to 07:20:23. [Check 47056860080](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47056860080) was created at 07:18:30 but its job started at 07:20:26, after the first completed, and finished at 07:21:33. Both passed and reported `AWAITING_CHECKS` for PR 11 and the same batch/source. The second recovered the existing pending operation rather than creating another branch/PR.

After B had been durably captured:

- Hosted Tina saved owned unpublished fixture `content/posts/cms-batch-verification-draft-20261203.json` at `23c2732cbfca2ebfadf2be9cd366b0e30fa1f5f8`, explicitly `published: false` and `archived: false`.
- Hosted Tina saved the public article SEO/date update in `content/posts/choosing-a-compression-mode.json` at `7253f96a99a92fdff8db042dd7edb4ccf21f83aa`.
- The B state readback still retains source `cee0b013`, candidate `fbf12195`, the same four expected paths and generation-zero watermark D. Neither later record entered the frozen B inventory.

The later public Save's Cloudflare record `132d9e5f-3222-46dd-a157-fe1eb32eba52` and the owned draft's record `ac3e8728-392e-46da-bb01-6fe42036c175` were also skipped, rather than starting full preview or production builds. The independent captured B→C detector report against actual main `6bd9be5` found exactly one eligible public record, `content/posts/choosing-a-compression-mode.json`, and classified the owned test draft as draft-only. Existing semantic validation again passed 29 records, five published posts and 66 references. This detector report establishes eligibility/source separation; the subsequent actual C deployment is established by PR 12 and its own provider evidence below.

The existing owner PNG draft `content/posts/png-lossless-smart-maximum-measured.json` was not used as a test fixture. Its bytes remain unchanged and independently identified by SHA-256 `ddd10bcd0b69e498d08b070e725dd71bf3f36a873e6fe2118a3d3cacd498cc93` (6,402 bytes), with production verification classifying it `DRAFT_OR_ARCHIVED`. Private draft content was not introduced into the first batch's public source. The owned test draft and its source history must be retained or cleaned up through the same authoring/publication rules; never overwrite the owner's draft to finish a test.

## Actual first publication and stale-run recovery

PR 11 was merged through the normal protected owner PR operation after its exact candidate checks passed. GitHub readback reports `merged: true`, closed state, unchanged candidate head `fbf12195` and merge `6bd9be5`. Main CI `47057846994` and Cloudflare production `19dd8b1e-4f81-4575-816f-276a389aafd7` passed for that merge. Actual custom-domain `release.json` confirms the same source; native homepage evidence `B-live-home.txt` / `B-live-home.png` shows the saved step.

An earlier reconciliation run, [47057699707](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47057699707), began with trusted checkout N before the owner merge advanced main. Its actual retained runtime result at `2026-12-03T07:25:52.910Z` is:

```text
RETRY_PENDING
Main changed after this trusted workflow began. Retry from the latest main;
do not evaluate new content with an outdated mapper.
```

The run stopped before a state write; it did not import C, replace B, advance the watermark or attempt a second production merge. The failed run/artifact remains preserved. The normal main-CI completion event automatically started trusted-main reconciliation [47058552954](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47058552954) against `6bd9be5`. That run succeeded and wrote `PUBLISHED` at `2026-12-03T07:32:02.283Z`, with exact main CI `47057846994`, Cloudflare production `19dd8b1e-4f81-4575-816f-276a389aafd7`, PR 11 merge `6bd9be5`, watermark B `cee0b013`, generation 1 and no pending batch. Its observed authoring revision was later C `7253f96`. This establishes real automatic recovery from the stale-run refusal and captured-B-only acknowledgement without claiming C was included.

Hosted main-branch Save blocking was also exercised using the native editor. The error explicitly identified main as live and reported that no live edit was submitted. The test's original field value was restored manually without creating a commit. The test establishes Save protection; it does not establish that the editor Reset action restored the original value.

## Actual C App merge and production deployment

After B's successful supervised acceptance, the owner-authorized automatic merge flag was enabled. The urgent check retained exact C `7253f96` and prepared [PR 12](https://github.com/abdulhameed-developer/filecompresser/pull/12), candidate `61982b706d904d79852aad6f257144026999b615`. Exact candidate CI [47059079563](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47059079563) passed, and the repository App performed a normal protected merge resulting in `f6d1e0b292313a816fc9356ef6f53235017a2f72`. Native evidence is retained as `C-App-merged-PR12.txt` and `C-App-merged-PR12.png`.

The resulting main CI [47059889374](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47059889374) passed. Cloudflare production `6a052470-1b9b-43e1-8459-6659f9ee5295` succeeded and the actual custom-domain marker confirms `f6d1e0b`. This establishes an actual automatic protected merge and deployed C source, not merely an enabled setting or source-level test.

The acknowledgement run [47060488246](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47060488246) passed and recorded `PUBLISHED` at `2026-12-03T07:46:22.384Z`. Retained `C-current-watermark.json` binds exact C `7253f96` to PR 12, main `f6d1e0b`, CI `47059889374` and Cloudflare `6a052470-1b9b-43e1-8459-6659f9ee5295`; the durable state is generation 2 with `pending: null`. The same record observes later owned draft-only Save S2 `2e35193affaf3604126a5f68a96ee3b7b9e03df1`, yet acknowledges only C. S2 remains unacknowledged and unpublished; its subsequent real draft-only no-op passed as recorded below.

Main-protection JSON immediately before and after the App merge has identical SHA-256 `54877d22aa7b374abce65f3e31e57fe37c0c90acc516d338518dd23a8d9c36c5`. The files `protection-after-PR10.json` and `protection-after-App-merge.json` are byte-identical. No approval rule, administrator enforcement, required CI, conversation requirement or force-push/deletion restriction was relaxed to permit this merge.

## Actual published content and draft absence

Retained `C-live-and-draft-absence.json` records ordinary **curl with TLS verification** requests against the production custom domain:

| Route | Actual status | Result |
| --- | --- | --- |
| `/blog/choosing-a-compression-mode` | 200 | Published C article; owned private draft text absent. |
| `/blog` | 200 | Public blog listing; owned private draft text absent. |
| `/sitemap.xml` | 200 | Public sitemap; owned private draft text absent. |
| `/blog/cms-batch-verification-draft-20261203` | 404 | Owned unpublished fixture is not publicly exposed; private text absent. |

Native browser readback `C-native-draft-not-found.txt` independently shows the owned draft route is not found. An earlier Python urllib request returned 403 and is preserved as `BLOCKED_NOT_ACCEPTED_AS_PUBLICATION_PROOF`; it was not used to establish publication or draft isolation. The accepted curl requests retained normal TLS verification and passed. The client-specific failure remains a documented limitation rather than being hidden or counted as successful evidence.

## Actual hosted draft-only no-op

Manual check [47060873294](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47060873294) passed and returned `NO_CHANGES` at `2026-12-03T07:49:06.238Z` (12:49:06 Asia/Karachi). It observed source S2 against the successful C watermark, validated the saved content, and identified `content/posts/cms-batch-verification-draft-20261203.json` as the sole changed path and a draft-only record. `eligiblePaths` was empty; `batchId`, `prNumber` and `newSuccessfulWatermark` were null; CI and deployment were `NOT_REQUESTED`.

Actual provider/state snapshots were retained before the check at `2026-12-03T07:47:37.921610+00:00` and after it at `2026-12-03T07:49:44.367429+00:00`:

| Identity | Before | After |
| --- | --- | --- |
| `main` | `f6d1e0b292313a816fc9356ef6f53235017a2f72` | Identical |
| `content-review` | `2e35193affaf3604126a5f68a96ee3b7b9e03df1` | Identical |
| `cms-publishing-state` | `315494e6d789c729a0046321ff3690d42100f924` | Identical |
| Open PR numbers | `[]` | `[]` |
| Cloudflare production | `6a052470-1b9b-43e1-8459-6659f9ee5295` | Identical |
| Successful authoring watermark | C `7253f96` | Identical; S2 was not marked published |

The retained after-snapshot assertions `sameAllRefs`, `noPublishingPR`, `sameProductionDeployment`, `draftOnlyNewSource` and `watermarkNotAdvanced` are all true. This actual run demonstrates no dummy commit, publishing PR, production deployment or successful-watermark write for a draft-only Save. Its operational Actions artifact records the decision without modifying durable Git state merely to log a no-op.

## Source, build and security gates

PR 10's final head `637fe49` passed **1,801 tests in 95 files**, lint, types, CMS/editorial/content graph validation, actionlint, the production/static build and export checks. Exact-head GitHub CI [47054459453](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47054459453) passed. Protected Cloudflare preview `f4761430-f047-49eb-8f0f-38ea4b732b84` succeeded; anonymous access redirected to the existing Access protection and owner readback identified the exact review source. N then passed its independent main CI and actual production verification.

The follow-up editor-copy working tree also passed all 1,801 source tests, lint and type checks. Its exact committed head, fresh remote CI, protected preview, normal main merge and production readback are not yet certified by this ledger. Do not reuse PR 10/11/12 checks as proof for a different follow-up commit.

Production dependency audit reported zero vulnerabilities. Existing development dependency findings and the verified Zod-backport disposition remain documented in the retained audit reports; no new dependency was added for batching.

Earlier failed attempts remain evidence, not erased history:

- A temporary dependency-directory symlink was correctly rejected by the codec-cache security guard. A real dependency install replaced it; the guard was preserved.
- An export check invoked with an inconsistent canonical-origin environment failed. The check was rerun with the correct explicit canonical URL and passed.
- One new timing-dependent test failed before the bounded single-attempt live-identity option was introduced and tested. The final full suite passed; the original failed report remains available.
- A combined local build shell ended with signal exit 143 after intermediate output. Isolated supervised exact-source builds subsequently returned exit 0, as did export verification. The original log is retained.

These historical failures do not invalidate the later exact-head passes, and the later passes do not imply that no failed attempts occurred.

Main protection was read back unchanged after PR 10: required PRs, strict required `check` from GitHub Actions App 15368, zero required approvals under the approved single-owner policy, stale voluntary approval dismissal, resolved conversations, administrator enforcement and force-push/deletion restrictions. The repository-only publishing App cannot change these settings. Cloudflare's narrowly scoped `content-review` exclusion preserves production `main`, existing feature-preview includes, Access and domain/security settings.

## Recovery and evidence locations

Repository-relative evidence labels below refer to local retained QA directories, not public downloads. Provider run/PR links above remain independently inspectable.

- `latest/.qa-results/cms-batch-20261203/production-N/publication-verification.json`: actual N public acceptance.
- `latest/.qa-results/cms-batch-20261203/seed-run/`, `seed-state-ref.json`, `seed-state.json`: verified initial state and D watermark.
- `latest/.qa-results/cms-batch-20261203/B-first-check/check.json` and `B-overlap-check/check.json`: real one-PR overlap reports.
- `latest/.qa-results/cms-batch-20261203/B-pending-after-C-save.json`: B-only pending state after later Saves.
- `latest/.qa-results/cms-batch-20261203/B-current-watermark.json`: actual completed `PUBLISHED` record, observed C, successful B watermark and empty pending slot.
- `latest/.qa-results/cms-batch-20261203/C-independent-detection.json`: one eligible public C record and one draft-only fixture; no C publication claim.
- `latest/.qa-results/cms-batch-20261203/C-App-merged-PR12.png` / `C-App-merged-PR12.txt`: native normal repository-App merge readback.
- `latest/.qa-results/cms-batch-20261203/C-current-watermark.json`: actual C `PUBLISHED` record, observed later S2, successful C-only watermark and empty pending slot.
- `latest/.qa-results/cms-batch-20261203/C-live-and-draft-absence.json` / `C-native-draft-not-found.txt`: accepted public content/draft absence evidence and retained client-specific 403 limitation.
- `latest/.qa-results/cms-batch-20261203/NOOP-before.json` / `NOOP-after.json` / `NOOP-run/check.json`: actual successful no-op with unchanged refs, PR inventory, production deployment and successful watermark.
- `latest/.qa-results/cms-batch-20261203/protection-after-PR10.json` / `protection-after-App-merge.json`: byte-identical retained main protection before/after App merge.
- `latest/.qa-results/cms-batch-20261203/B-live-home.png` / `B-live-home.txt`: actual B homepage rendering.
- `latest/.qa-results/cms-batch-20261203/failed-stale-checkout-run/check.json`: actual stale trusted-checkout refusal before any state write.
- `latest/.qa-results/cms-batch-20261203/hosted-main-save-blocked.png` / `hosted-main-save-blocked.txt`: actual main Save guard error.
- `latest/.qa-results/cms-batch-20261203/hosted-*.txt` and screenshots: native hosted Save/reload and provider-control readbacks.
- `tina-batched-publishing-20261202/.qa-results/cms-batch-local/`: full source/build/export/audit results and original failed attempts.
- `tina-batched-publishing-20261202/.qa-results/cms-batch-local/implementation-recovery/implementation-637fe49.bundle`: independently restored/fsck-verified all-ref recovery; SHA-256 `8917d87274f7ef7dde10da5b2b6bcd53eb1705ae3df8ebebf7b16d6b2f426035`.
- Previous working production D remains identifiable as Cloudflare deployment `9e2b2f2e-79eb-489a-953e-19f1e8c995f0`; no recovery archive was deleted.

The pre-merge bundle does not contain later N, publisher-state or C commits. A final independently verified bundle must capture those new identities before final handover.

## Remaining verification

1. Record real schedule delivery, without presenting manual dispatch as a cron event.
2. Preserve the passed first-batch normal merge/CI/production records and all four independently passed public-record readbacks.
3. Preserve the passed B-only and C-only automatic acknowledgements, later S2 isolation and real stale-run recovery records.
4. Preserve C's passed App merge/main CI/Cloudflare/public-source and actual article/blog/sitemap/draft-absence evidence.
5. Preserve the passed real no-change run and its unchanged state/main/source/PR/deployment before/after evidence; no dummy commit or successful-watermark movement occurred.
6. Preserve the passed normal App merge and unchanged-protection evidence, retaining the separate earlier supervised owner-merge history.
7. Record the real failure-path evidence available. Deliberate production outages are not required to manufacture a passing fault test; untested live failure modes must remain explicit.
8. Complete current editor copy/guide readback, final source/protection/production evidence and independently restored recovery.

Operational limitations remain: GitHub can delay or omit a scheduled event; no-op workflow artifacts expire after 90 days; production CI receipts have their own retention period; an unknown/crashed branch-update send may need explicit owner recovery; and failed frozen-source CI/provider operations require inspection or repair rather than an automatic replacement batch. None permits reseeding over pending history, bypassing protection or claiming an unverified release.

## Follow-up source and final release binding

The operating-guidance PR changes editor descriptions, the matching generated Tina lock and documentation only. It does not change processing engines, publication flags, validation, the scheduler or the publisher. Its three original preview includes remain intact; both implementation and operating-guidance branches are explicitly allowed behind existing Access protection, while authoring remains excluded.

Local follow-up verification passed all 1,801 tests, lint, type checking, CMS input/security checks and editorial validation. The interrupted local admin build is not relabeled as passing. Exact remote CI, protected-preview source identity, final normal merge/production, hosted copy/Save readback and final independently restored recovery must be verified after this source commit. Their immutable identities belong in the annotated recovery/verification record `verification/2026-12-03-tina-batched-publishing` and its linked run artifacts; this document does not predict its own later merge SHA or claim those future checks passed.
