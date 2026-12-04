# TinaCMS Save reliability audit — Phase 6

Updated 4 December 2026. `PASSED` applies only to the named source, hosted interaction or provider result. Failed attempts stay in the historical ledger. This report does not claim complete CMS, browser, device or security certification.

## Current verification status — 4 December 2026

This section supersedes earlier candidate/pending labels retained in the historical evidence below. It is a source-bound checkpoint, not a claim of complete acceptance.

| Area | Verified status at this checkpoint |
| --- | --- |
| Confirmed production follow-up | Normal PR 15 merged exact head `c5e366f7978a4ab781e348779922a4059d774508` as `6f9817f2db250f702c6c9e6cc5928bb6dd66d280`. All five PR commits are ancestors and the final tree matches the verified head. Candidate CI `47277387842` passed 1,951 tests / 102 files; main CI `47278891969`, Cloudflare production `227c8237-ad0e-4aac-be6b-44d3d1bb0a2a` and public source identity passed. |
| Latest verified production fix | Normal PR 16 merged exact head `c63115b090741850f282a4cca6472644de82b198` as `d52971a6546f7fc80ff18b22a9b207b12e6d54e3`; ancestry and identical candidate/main tree are verified. Candidate CI `47281803282` passed 1,955 tests / 103 files and protected preview `117504c7-8895-4eb1-b4bb-a52fef00c54e` succeeded. Main CI `47282627287` passed. The actual hosted cold-preview sequence passed at 11:44 Asia/Karachi: category Save `86cce9fc00824010a021f4651a7d2a5743662b0f` with image group closed, then image-group open and immediate caption Save `7f5b1787c453095d1c2f3b0b91256b98535d8557`. Stored-draft confirmation, clean form and decoded 480×320 CDN preview passed; canonical JSON and the protected owner draft stayed unchanged. Independent provider/source readback passes: Cloudflare official App check identifies deployment `947b74dc-7298-4df9-9b9a-9ac762eeea33`; separate GitHub production receipt `8278812317` confirms exact `d52971a`; publication artifact `15816560502` passes all 29 source records / 28 served views / 27 canonicals with stable HTTP 200 public identity. Reload/reopen retains the exact caption and decoded 480×320 image. |
| Actual hosted Save | On the confirmed PR 15 release, owned category Save `16285e67741b9886a9ec3a597e45c90a7d729b65` and image-caption Save `9582b2cd7bae0caff43ae5bef287622dd0ba625f` both showed stored-draft confirmation and clean form state, with exact Git readback. The later cold-preview defect did not lose the saved fields. |
| Verified content publication | Manual check `47283856126` captured B `7f5b1787c453095d1c2f3b0b91256b98535d8557`, batch `be28d04afd0c745fa773865336809142d1e861ec1ce62e38f05b44d013ba986a`. One protected PR 17 / candidate `b6e5d15672ba6aa75f630dd7cbb3f46e47caaee0` consolidated eleven eligible public records; two unpublished QA posts and six unused uploads were excluded. After candidate CI `47284093602`, the App normally merged it as `aa664ade46a64d81bbb8b01c354e26d6e1d52f90`, with two parents and exact candidate tree. Main CI `47284707937`, Cloudflare production `68143b43-f2d8-4f01-9528-7f42ca7d92a3`, stable HTTP 200 release identity and all 28 served views / 27 canonicals passed. |
| Concurrent C and B-only acknowledgement | Hosted later Save C `18b9a74d144517f0a08b714505ad610c89b2b2a7` changes only owned QA `archived:false→true`, retaining `published:false`. Overlap run `47284298633` observes C but reuses B and PR 17. Reconciliation `47285359870` records `PUBLISHED`; state `1f51f184d36dadf0793781123ef2468ee847c127` is generation 3, pending null, with successful watermark B only. It does not acknowledge C. |
| Fresh draft-only no-op | Manual check `47285722449` sees later C and returns `NO_CHANGES`, eligible paths empty. No PR, application CI/commit, deployment or watermark advance; main/authoring/state refs are exactly unchanged, as is the official Cloudflare check. W remains B and generation remains 3. This manual result is separate from actual cron delivery. |
| Actual scheduled delivery | **NOT VERIFIED.** At the 11:40 Asia/Karachi checkpoint, zero genuine GitHub `schedule` events followed nine elapsed intended slots, despite an active workflow, active personal repository/owner and correct default branch. The next intended slot at that observation was 12:17. Manual checks and CI-completion reconciliation are separate evidence. No provider cause is established. |
| Large image upload | **PASSED RETRY, HOSTED SCOPE:** the generated 2,360,919-byte PNG is stored byte-for-byte; SHA-256 `1c60145c1515f1052bca2ef687491a6365d49b82fce59c90c6b0b0880bcbe252`, 1024×768 RGB, decoded pixels match. Completion was observed by the first follow-up at 22 seconds, an upper bound rather than exact transfer timing. Earlier timeouts remain retained and their cause is unproven. |

The application/content release `aa664ade46a64d81bbb8b01c354e26d6e1d52f90` is independently published and acknowledged. It is not the future final documentation-PR commit; that later release requires its own exact-source verification and retained manifest. Application releases do not automatically acknowledge CMS content.

## Current issue disposition

| ID | Root cause and correction | Current evidence boundary |
| --- | --- | --- |
| SAVE-01 — wrong everyday branch | A production build default and persisted native branch selection could open `main`. The editor selects `content-review` through Tina's branch capability and reloads the confirmed branch before Save. Main remains viewing-only for CMS writes. | Released in PR 14; actual hosted opens show Content Review. Deliberately selecting Main shows the viewing-only branch warning and Switch to Content Review; closing the selector completes reload and natural Review migration before any Save. No Phase 6 hosted Main Save attempt was made in this retest; source/native guard coverage and the older dated Main refusal remain separate evidence. Dirty/uploading/submitting forms stay protected. No production build-branch change. |
| SAVE-02 — unclear failures | Generic/native notifications did not reliably keep the reason in view. The follow-up displays public Final Form submission errors in a persistent field-panel alert and provides backup actions. | Compiled `b38cf0a` showed an actionable stale-record refusal without a write. PR 15 released persistent success/read-only recovery text. Actual hosted Saves `16285e6` and `9582b2c` show visible draft confirmation, clean form state and exact Git fields. |
| SAVE-03 — false clean state after no-write authentication | Pinned Tina can resolve a native submit without a content mutation, then initialize the form. The lifecycle requires one identified write and exact record readback before confirmation. | Actual installed Form regressions pass; no real owner's session was deliberately invalidated. |
| SAVE-04 — image path projection | Tina editor values use same-project CDN/staging URLs while Git uses `/uploads/`. Normalize only schema-declared image leaves and exact configured-project paths. | Real Git bytes and fields are preserved. Foreign project/origin paths remain rejected. The old live editor's second image Save gave uncertainty on 4 December; the actual compiled `369635f` sequence now passes, with the old failure retained below. |
| SAVE-05 — confirmed Save remains dirty | Native initialization could leave a canonical image/group form dirty or discard newer text. Finalization waits for submission completion, establishes the confirmed baseline and preserves newer C. | Installed Form/React regressions pass; earlier compiled candidate completion passed in the recorded scope. No claim that every field combination was mutated live. |
| SAVE-06 — old form overwrites another editor | Real owned A/B test overwrote B's introduction. The follow-up compares schema-canonical initial values with a fresh read before any mutation. | Actual compiled `b38cf0a` refused A after B `7b14694ce902b4c4d652e91761f325fdaa76fcf0`; B stayed saved and A's text stayed entered. This is optimistic, not atomic CAS. |
| SAVE-07 — repeated Save skips preflight | React Final Form adopted the wrapped callback after a render. A one-use payload ticket routes unprepared calls through the pinned native preflight before verification. | Native Form/React regressions prove two preflights, two writes/readbacks and second-Save CDN normalization. Actual compiled first/second image Saves pass with exact Git readback; PR 15 hosted category and caption Saves also pass with visible draft confirmation. The separate cold-preview sequence is recorded below. |
| SAVE-08 — uncertain creation/recovery | A request may have committed despite a failed response; changing a filename cannot confirm a second creation. Recovery is read-only, tied to the earlier request, and preserves newer entered content. | Native regression coverage includes Create identity, no duplicate mutation, visible confirmation/failure and newer C. No live outage was induced. |
| MEDIA-01 — collisions/references | Existing media could be overwritten or removed while referenced. Checks cover the native library, saved drafts/archives and active forms. | Actual hosted duplicate JPG filename is rejected with the specific “nothing was uploaded” explanation; existing JPG hash, selected preview, pristine form and authoring head remain unchanged. Controlled reference guards pass, but do not atomically lock another browser or prove every native deletion control live. |
| MEDIA-02 — upload reentry/error handling | Same-tick duplicate actions and chooser/parser/drop errors were unsafe. A synchronous operation lock and scoped request timeouts preserve state and uncertain-write guidance. | Five smaller raster uploads and today's large PNG retry independently match Git bytes/pixels. Actual hosted false-JPG signature and over-10-MiB files are rejected before upload, with exact Git head unchanged, no new invalid asset, retained preview and pristine form. Original failures remain. Header checks are not complete decoded-body validation. |
| MEDIA-05 — canonical image preview after Save | The editor used a canonical `/uploads/` path against public main, where a new draft-only asset is intentionally absent. PR 15 adds display-only verified media resolution without altering stored JSON. | The original compiled `62737777` 404 / 0×0 failure and the warm `c5e366f` repair are retained. A later real hosted cold sequence exposed MEDIA-06; a successful warm case did not establish cold correctness. |
| MEDIA-06 — cold preview during media-store replacement | TinaCloudProvider replaces its media-store object on ordinary renders. A valid in-flight listing was discarded when the old resolver required store-object identity, and the cache was lost. PR 16 keys bounded lookup/cache by the same authenticated client plus verified project, active branch and path; late foreign/changed contexts remain rejected. | Actual installed-store regression fails before the fix and passes afterward. Compiled `c63115b`: Save a root field with image group closed → open image → immediately edit caption and Save renders the verified 480×320 CDN image with clean stored-draft state. Candidate CI/preview and the actual hosted production-editor cold sequence pass, including exact Git persistence and decoded preview. |
| A11Y-01 — native media overlay keyboard controls | Installed TinaCMS 3.15.2 exposes no public close/open-state/closing-event API for its native overlay; it lacks Escape handling/focus trap and uses an unnamed close control. | Confirmed upstream limitation, not silently patched through vendor/DOM mutation. An accessible replacement picker would require separate lifecycle and media-operation work. No full modal-accessibility pass is claimed. |
| PUBLISH-01 — scheduler delivery | The configured two-hour workflow has no real scheduled provider event in the inspected history. | Unresolved delivery limitation: active workflow/owner/Main verified; nine elapsed slots at the 11:40 checkpoint and zero actual schedule events. The hosted Actions schedule filter also shows no runs. Owner-approved [official Actions Community question](https://github.com/orgs/community/discussions/214729) was posted and was unanswered at creation. No support ticket/paid plan was claimed; manual success does not close timer delivery. |

## Current acceptance register

Final log review of documentation candidate CI `47286978599` found a React test-boundary warning despite all 1,955 assertions passing. The native branch-switch test reset an already mounted form outside `act`. PR 18 wraps that reset in the test boundary; the focused 30-test native suite and full local 1,955-test / 103-file suite pass without the warning. Lint and type checks also pass. No editor runtime code or console filtering changes. Fresh CI/preview checks are required for the updated head rather than reusing that older run.

Normal dependency installation succeeds, with retained upstream tooling deprecation notices for `whatwg-encoding@3.1.1`, `prebuild-install@7.1.3` and `eslint@9.39.5`. This release does not replace transitive libraries or make an unverified major tooling upgrade to remove those notices. They are not evidence of a hosted Save failure; security findings retain their separate audited disposition.

| Area | Status |
| --- | --- |
| Every baseline record opened | **PASSED HOSTED READ-ONLY:** 30/30 individually opened cleanly. This is not 30 Saves. |
| Full content source audit | **PASSED TRUSTED CAPTURE:** the earlier 31-record source audit is retained. Final B `7f5b1787c453095d1c2f3b0b91256b98535d8557` is validated under trusted Main before PR 17; all eleven candidate JSON values independently match exact captured B, including dates/flags, with unrelated Main files and the protected owner draft unchanged. Actual final production checks pass 28 views / 27 canonicals. |
| Headings, paragraph, lists, numbering, links, safe HTML, dates | Named owned cloud-backed Save/reopen and rejection cases are retained below. Invalid calendar date and unsafe HTML were refused. Every possible field combination/browser was not tested. |
| Homepage FAQ/step, published article SEO/image caption, PNG SEO | Four purposeful hosted Saves changed exactly four records, six added/six removed lines; dates, flags and original image URL stayed unchanged. Individual Cloudflare entries were skipped. Later team edits are included in validated B and the eleven-record published batch without replacing captured values. |
| New candidate runtime tests | PR 15 candidate CI passed 1,951 tests / 102 files; PR 16 candidate CI passed 1,955 / 103, with fresh protected previews and main CI. The installed media-store regression has a retained red-before/green-after control. Earlier CI `47274359076` failed its dependency gate before tests on registry-reported HIGH DOMPurify; the 3.5.1 lock repair and installed-consumer regression pass the unchanged gate. |
| Final compiled/hosted Save and recovery | **PASSED COMPILED `369635f`:** first category Save `19acd91` and second Media Manager CDN image/alt/caption Save `e329c95a9905c358175edfec043df61910397139`, clean form and visible stored-draft confirmation. Earlier compiled `b38cf0a` conflict refusal also passed. PR 15 production hosted category/caption Saves separately pass exact Git persistence and clean confirmation; final PR 16 hosted cold-preview repetition also passes at 11:44 Asia/Karachi with exact Git readback and unchanged canonical image path. |
| JPG/JPEG/PNG/WebP/transparency/large PNG | Named generated fixtures match actual Git bytes and independent decoded pixels; large PNG passed a controlled retry today. GIF/AVIF upload support is source validated, not a fresh Phase 6 hosted upload pass. |
| Saved image preview after canonical finalization | **FIXED SOURCE / COMPILED COLD SEQUENCE PASSED:** PRs 15–16 preserve canonical JSON and use verified review media for display, including actual SDK store replacement. The original blank/0×0 failures stay retained. Final PR 16 hosted cold-preview repetition passes with exact Git readback and decoded 480×320 preview. |
| No per-Save production build | **PASSED HOSTED/PROVIDER:** named 3–4 December saves are skipped in Cloudflare history. No ordinary Save is a production merge. |
| Draft-only no-op | **PASSED FRESH MANUAL:** run `47285722449` sees actual later C, reports `NO_CHANGES` with no eligible paths/PR/application commit/CI/deployment/W advance. All main/authoring/state refs and the provider check remain unchanged. Earlier run `47095226222` is retained separately. |
| New consolidated Phase 6 batch | **PUBLISHED:** one PR 17, exact candidate `b6e5d156`, normal App merge `aa664ade`, candidate CI `47284093602`, main CI `47284707937`, production `68143b43-f2d8-4f01-9528-7f42ca7d92a3` and exact public content/source pass. Eleven eligible files are preserved; drafts/unused assets are omitted. |
| Concurrent Save during batch | **PASSED HOSTED / DURABLE ACK:** C `18b9a74` persists after B capture and remains excluded. Overlap run reuses B/PR 17; actual successful reconciliation `47285359870` acknowledges B only, generation 3/pending null. |
| Hosted Main guard retest | **WARNING/MIGRATION PASSED; MAIN SAVE NOT ATTEMPTED:** actual deliberate Main selection shows the viewing-only warning and supported Review action; selector-close reload returns to Review before any Save. No new hosted Main refusal is inferred. |
| Actual two-hour provider event | **NOT VERIFIED:** zero `schedule` events. |
| Production release / final recovery | PRs 14–16 are independently live and the eleven-record PR 17 batch is independently published at `aa664ade`. The requested final documentation release and post-publication recovery remain to be recorded separately. |

## Security gate retained — 4 December

CI `47274359076` stopped before tests on a registry-reported HIGH DOMPurify advisory, [`GHSA-hrxw-jjj6-2g2j`](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j), while the lock held 3.4.18. Repair `62737777ac28e6ed7984be25617583581fdf8438` changes only the DOMPurify lock entry to 3.5.1 and adds the actual installed Tina→Mermaid sanitizer regression. CI `47275796166` and preview `8cbbe4db-cdce-4a68-b13d-522a5a7a0207` passed. The unchanged audit gate passes: raw production findings 0; raw all-dependency findings 8 high, 0 critical, 10 moderate and 2 low, with the existing verified Zod backport disposition. Do not claim the raw all-dependency audit is zero. Subsequent PR 15 and PR 16 exact-head CI and previews passed as recorded above; no audit or security assertion was weakened.

## Image preview correction — warm and cold cases kept separate

The original display defect did not lose image bytes or change the compression engine. After a confirmed Save, canonical `/uploads/phase6-20261203-editor-jpg.jpg` returned public-origin 404 / 0×0, while the selected CDN image had rendered 480×320. A draft-only asset is correctly absent from production output. PR 15 introduced a display-only resolver through verified public media listing/cache, preserving canonical JSON and draft exclusion. Its warm compiled Save/group-remount sequence passed.

The actual hosted PR 15 test then exposed a cold case: first Save a different field while the image group is closed, open the group, and Save a caption while the listing is in flight. TinaCloudProvider replaces TinaMediaStore instances during rendering; strict store-object comparison discarded a valid same-client listing and lost the store-scoped cache. Actual native Media Manager search returned the exact valid image metadata, confirming the bytes and source were present. PR 16 anchors state to the authenticated client plus verified project, branch and path, and still rejects late changed/foreign contexts. The neutral selection notice is “Image selected.”

The actual installed TinaMediaStore/MediaManager integration test failed before the fix and passes afterward. Compiled `c63115b` repeats the complete cold sequence and renders 480×320 after the immediate second Save. Candidate CI `47281803282` and protected preview pass. The actual hosted editor on the `d52971a` release repeats that cold sequence successfully at 11:44 Asia/Karachi. Category Save `86cce9fc00824010a021f4651a7d2a5743662b0f`, then caption Save `7f5b1787c453095d1c2f3b0b91256b98535d8557`, both persist exactly. The visible form is clean, stored-draft confirmation is present, the CDN image decodes to 480×320, canonical JSON remains unchanged and the protected owner draft hash still matches. This establishes the named hosted interaction, with independent exact production-provider/source readback also passing as recorded above. No guessed CDN URL, duplicate upload, stored-path change or draft asset publication was introduced.

## Verified Phase 6 batch — one production operation, frozen B, later C

Manual operation `47283856126` captures B `7f5b1787c453095d1c2f3b0b91256b98535d8557` on base main `d52971a6546f7fc80ff18b22a9b207b12e6d54e3`. Batch `be28d04afd0c745fa773865336809142d1e861ec1ce62e38f05b44d013ba986a` uses one protected PR 17 / exact candidate `b6e5d15672ba6aa75f630dd7cbb3f46e47caaee0`. Validation and candidate CI `47284093602` pass. The repository-only App uses the normal protected merge as `aa664ade46a64d81bbb8b01c354e26d6e1d52f90`, preserving two parents and the exact candidate tree; no bypass or direct Main push occurs.

| Public candidate | Verified content |
| --- | --- |
| Homepage | `content/home/home.json` |
| Published articles | `honest-file-size-reporting.json`, `how-browser-compression-works.json` |
| Eight tools | `compress.json`, `gif-compressor.json`, `jpeg-compressor.json`, `jpg-compressor.json`, `mp3-compressor.json`, `pdf-compressor.json`, `png-compressor.json`, `video-compressor.json` |
| Excluded unpublished records | Both owned QA posts stay out of public main/output. |
| Excluded unused uploads | All six generated JPG/JPEG/PNG/WebP/transparent/large QA images stay out of the public candidate. |

Independent comparisons retain the exact captured JSON values in all eleven files, unchanged dates/publication flags and every unrelated Main file. The protected existing owner draft hash remains unchanged. Actual Cloudflare dashboard entries for individual authoring sources `86cce9f`, B `7f5b178` and C `18b9a74` show skipped / no deployment available; state and batch previews are also skipped. One batch production build is identified as `68143b43-f2d8-4f01-9528-7f42ca7d92a3`.

That deployment succeeds at exact Main `aa664ade`; main CI `47284707937`, stable HTTP 200 release marker and source-bound publication artifact pass all 28 served views / 27 canonicals. The initial readback of older `d52971a` during propagation remains retained; only the later exact stable identity is counted as publication.

After B capture, hosted Save C `18b9a74d144517f0a08b714505ad610c89b2b2a7` archives only the owned Save-reliability QA article, retaining `published:false`, clean form and truthful stored-draft confirmation. Overlap run `47284298633` observes C but reuses the same B snapshot, batch and PR 17. Independent B/C public fingerprints are identical: `2c12ce237d9c6de4f753c1d740711c83e3b9494a60508ed6eaac72477bfa9a3a`.

Actual acknowledgement `47285359870` records **PUBLISHED**. Durable state head `1f51f184d36dadf0793781123ef2468ee847c127` has generation 3, pending null and successful authoring watermark **B only**, `7f5b1787c453095d1c2f3b0b91256b98535d8557`. It sees later C but does not acknowledge it. This is real manual publication plus CI-completion reconciliation, not proof of a genuine scheduled-provider event.

Fresh manual check `47285722449` then sees later C and returns **NO_CHANGES**: no eligible paths, no PR, application commit/CI/deployment or watermark update. Main/authoring/state refs match exactly before/after; the official Cloudflare check is unchanged. The only authoring delta is the unpublished QA archive flag. This verifies draft-only no-op with a real later Save rather than an unchanged branch. Physical outage/failure-injection and eligible public C remain controlled-test scopes.

## Current runtime and recovery limits

- The stale read-before-write check is optimistic: Tina exposes no revision/CAS mutation argument. A remote write after the fresh read is outside this guarantee.
- The pinned Tina SDK declares `handleSubmit` private. The existing compatibility bridge re-enters native preflight after React adopts the verified callback. Installed Form/React regressions are a required SDK-upgrade gate; do not describe this bridge as a wholly public SDK contract.
- A timeout or abort does not prove server-side cancellation. The raw token refresh may outlive a bounded wait but cannot resume the timed-out upload. Inspect Git/library before another write.
- Client media-reference scans cannot lock independent editors. A Reset that keeps an identical source value cannot reveal its separate intent to a value-based late-response guard.
- The installed native Media Manager has no Escape close/focus trap and an unnamed close icon; no public close API exists. This upstream modal-accessibility gap is retained without a vendor fork, DOM patch or reload that could discard entered text.
- IAB reload/branch-switch attempts again encountered `ERR_QUIC_PROTOCOL_ERROR` on 4 December while separate ordinary public HTTP reads succeeded. The source of that transport failure is unproven; no TLS, HTTP/3, Cloudflare security or browser-security workaround was used.
- No live expired-session/CI/deployment outage was deliberately caused; controlled regressions retain those scopes. Physical-device, assistive-technology and all-browser certification remain untested.
- Production builds, editorial vocabulary, URL/HTML, image format/size/signature, exact output verification, branch protection, draft privacy, RUM/ads and security rules were not weakened.

## Retained evidence added on 4 December

- `.qa-results/phase6/20261204/scheduler-community-posted.{txt,png}` and `scheduler-hosted-actions-zero.{txt,png}` — official owner-approved Actions Community escalation and native zero-scheduled-run view; no provider resolution is claimed.
- `.qa-results/phase6/20261204/batch-final/captured-state.json`, `concurrent-draft-C.json` and `audit/{summary,noop-summary}.json` — frozen B, normal protected PR 17, one production publication, B-only watermark, later C, overlap reuse and real no-op.
- `.qa-results/phase6/20261204/batch-final/cloudflare-save-exclusions-and-one-batch.{txt,png}` — actual dashboard Save/state/batch skip entries and the single batch production build.
- `.qa-results/phase6/20261204/hosted-upload-rejection-readback.json`, `hosted-duplicate-upload.json` and `hosted-upload-size-limit.json` — actual false-signature/duplicate/oversize refusals with no new Git write or lost selection.
- `.qa-results/phase6/20261204/pr16-production/summary.json` — independent main/PR/CI/artifact/public-source/Cloudflare official App evidence and unchanged protection readback.
- `.qa-results/phase6/20261204/hosted-final-cold-preview.{json,png}` and `hosted-final-save-git-readback.json` — actual hosted final cold sequence, rendered image, clean stored-draft state, exact canonical JSON and protected owner-draft preservation.
- `.qa-results/phase6/20261204/cold-lifecycle-compiled-result.{json,png}`, `cold-native-regression-{before,after}.{log,exit}` and `hosted-cold-library-metadata.json` — actual compiled cold preview, negative/positive native SDK controls, and same-image cloud metadata.
- `.qa-results/phase6/20261204/preview-fixed-save-and-remount.{json,png}` — earlier warm resolver case; it does not substitute for cold testing.
- `.qa-results/phase6/20261204/pr15-merge-result.json`, `app-merge-verification.json`, `pr16-merge-result.json` — normal protected merge and exact-tree ancestry evidence.
- `.qa-results/phase6/20261204/canonical-preview-reproduction.{json,png}` — after-Save canonical public-path preview became 0×0; server 404 retained separately.
- `.qa-results/phase6/20261204/security/` — original failed dependency gate, old/new sanitizer runtime proof, current raw audit/disposition and installed-consumer regression.
- `.qa-results/phase6/20261204/compiled-stale-refusal.{txt,png}` — actual compiled old-form refusal and entered text.
- `.qa-results/phase6/20261204/large-upload-verification.json` and `uploaded-large.png` — exact uploaded PNG bytes, dimensions and independent decoded-pixel comparison.
- `.qa-results/phase6/20261204/final-compiled-second-image-save.{txt,png}` — actual compiled second Media Manager image Save, exact fields and visible draft confirmation.
- `.qa-results/phase6/20261204/old-production-second-image-save-uncertain.txt` — retained old live editor uncertainty despite exact stored `4502b4f` image/alt/caption.
- `.qa-results/phase6/20261204/save-visible-confirmation-{tests,typecheck,lint}.{log,exit}` — 72 focused cases and successful static gates.
- `.qa-results/phase6/20261204/overnight/` — trusted-source validation, original captured authoring snapshot, source/batch plans, provider history and cron-actor investigation.
- Baseline recovery bundle SHA-256 `eb52633b1a7b114d417749ecac9c72b8d8d55d53aa69de8fa7006303742c13ef`: independently restored with 57 exact refs, 69 advertised objects and full fsck.
- Evening source bundle SHA-256 `68eef1e000ca164ea48295c91c230c36fe9f38e43ca1b382bc65fcde523cc877`: independently restored with all 62 refs matching and full fsck. Checkpoint `60ce32f80cbbbadcfa6f895fd5ac731c3f3d1df2` preserves the 3 December handover.

Pre-PR-15 recovery bundle SHA-256 `ea914a75d73327d7da0c326caeaf6a4c98a941b849cba2a6f81da67720a695df` was independently restored with all 62 refs matching and full fsck. Pre-PR-16 bundle SHA-256 `20d2bc785de2aad63f27c69b67434f286c435b020e8744f315b8ced6517c53ee` likewise has independently verified refs/fsck and exact candidate identity. The pre-documentation publication bundle `fffb0c23379876fc9dc8afaf0be92006ebbebd76cd39b69a40058bdc4f3a71a0` independently restores all 66 refs with full fsck; its manifest is retained under `.qa-results/phase6/20261204/pre-docs-release/`.

The ignored evidence directories are local retained artifacts, not an assurance that GitHub publishes those files. Preserve them in the final recovery archive with hashes. A final recovery point must include the eventual main, authoring/state refs and final evidence.

## Historical investigation ledger — 3 December 2026

The following entries preserve what was known at each original checkpoint. Their present-tense candidate labels, counts and pending statements are historical and are superseded by the current register above.

Audit opened 3 December 2026. This is a live verification ledger, not a completed acceptance claim. `PASSED` applies only to the stated evidence scope; source tests do not establish hosted Save, upload or publication success.

### Baseline and recovery

| Identity | Captured value |
| --- | --- |
| Protected production `main` | `b4b655655d63c21e722d9668a47824dfcf877296` |
| Authoring `content-review` | `80b8361e614283768d76cd14cdd4b366481a8be9` |
| `cms-publishing-state` | `315494e6d789c729a0046321ff3690d42100f924` |
| Successful authoring watermark | `7253f96a99a92fdff8db042dd7edb4ccf21f83aa`, generation 2 |
| Baseline pending batch / open PR | None / none |
| Phase 6 branch | `feat/phase6-cms-reliability-20261203`, initially based on the production SHA above |
| Baseline recovery bundle | `../latest/.qa-results/phase6-20261203/baseline/source.bundle`, relative to this worktree root |
| Bundle SHA-256 | `eb52633b1a7b114d417749ecac9c72b8d8d55d53aa69de8fa7006303742c13ef` |

The baseline bundle was independently cloned into a new mirror: all 57 references match, all 69 advertised objects exist, and bundle verification / `fsck --full` exit 0. Evidence: `.qa-results/phase6/baseline-restore-evidence/manifest.json`. The initial read-only audit made no rewrites; later intentional mutations are restricted to the owned unpublished fixture/media and recorded below. Prior recovery archives and protected history remain preserved.

### Read-only record inventory

| Collection | Production | Captured authoring | Scope |
| --- | ---: | ---: | --- |
| Blog posts | 6 | 7 | Five production posts published; protected PNG draft excluded; authoring also contains the previously owned archived verification draft. |
| Tool pages | 14 | 14 | Every supported canonical tool record. |
| Homepage | 1 | 1 | Fixed `home` record. |
| Information pages | 6 | 6 | About, Blog listing, Contact, Privacy, Terms, Disclaimer. |
| Site identity / SEO defaults | 1 | 1 | Fixed `site` record. |
| Redirects | 1 | 1 | Fixed `rules` record. |
| **Total** | **29** | **30** | All actual records inspected through trusted production validation callbacks. |

**PASSED, source/callback scope:** all 59 record checks preserve authored values and leave original inputs unchanged. Production graph validation passes 27 canonical routes, 66 references and filesystem media existence. No source fields are absent from their registered schemas; no blank FAQ rows were found. The installed `TinaSchema.transformPayload` accepts all 29 production records; independent schema-shape analysis retains values and date strings. This is not remote serialization or hosted Save/reopen proof. No record correction was justified by this audit.

Protected owner draft `content/posts/png-lossless-smart-maximum-measured.json` remains unpublished and unarchived, SHA-256 `ddd10bcd0b69e498d08b070e725dd71bf3f36a873e6fe2118a3d3cacd498cc93`. Do not use it as a mutation fixture.

### Actual field support

| Field family | Supported behaviour and boundary | Initial evidence |
| --- | --- | --- |
| Headings, introductions, paragraphs, SEO text | Declared plain fields with field-specific validation. | Source validation passed; hosted editing not yet tested in Phase 6. |
| Bullets / numbering | Article list blocks and eight scalar-list field families use existing accessible controls; section markup supports documented list syntax. | Actual records and installed payload transform passed. |
| Links / safe HTML | Dedicated article links, supported inline markup and explicit safe-HTML grammar; unsafe URLs and unsupported HTML remain rejected. | Source validators inspected; hosted creation/reload not yet tested. |
| FAQs | Nested homepage/tool records; `default`, `custom`, `hidden` modes govern public visibility. Fully cleared rows are intentionally tolerated. | Existing records passed, with zero blank rows. |
| Dates | Authored `YYYY-MM-DD`, real calendar/order checks and UTC future-date rules for public content; no automatic Save date rewrite. | Actual dates preserve value in callback/payload checks. |
| Draft / archive | Existing publication resolver excludes drafts and archived posts; native article deletion is intentionally disabled. | Source/preflight coverage; fresh hosted mutation not yet tested. |
| Images / alt / captions | Schema-declared media fields and normalized upload references; media safeguards audited separately below. | Real cloud-connected local-candidate PNG upload and Git image/alt/caption saves verified; false feedback/dirty-state defects found. Final hosted candidate pending. |
| Canonical URLs | Managed from stable routes/filenames; there is no independent canonical override editor. | Source/schema confirmed; no override added. |
| Authors / related content | Author attribution is nested inside posts, not a separate collection; existing related-content graph checks remain. | Actual objects/references pass; no speculative collection introduced. |

Link validation checks canonical path existence, not every arbitrary anchor target or the availability of remote URLs. Those limits are not demonstrated Save corruption. The editor uses structured blocks and documented markup, not an unrestricted HTML document editor.

### Defects and investigation ledger

| ID / priority | Finding and root cause | Initial result / correction status |
| --- | --- | --- |
| SAVE-01 / high | Public build passes `main` as Tina's branch default. Installed provider restores `tinacms-current-branch`, so a persisted `main` also survives a later default change. | **IMPLEMENTED CANDIDATE.** Supported runtime branch selection migrates a clean session to Content Review and reloads before Save; dirty/submitting/uploading forms remain protected. Actual hosted initialization pending. Public build/publisher still use trusted `main`. |
| SAVE-02 / high | Branch preflight throws into generic `alerts.error`, presenting a safe branch refusal as a red content-validation error. | **IMPLEMENTED CANDIDATE.** Plain warning plus supported field panel with Switch/backup actions; main guard retained. Review also found native warning alerts stringify components; candidate uses strings and separate real controls. Final browser additions still need the combined gates. |
| SAVE-03 / high | Installed TinaCMS 3.15.2 update/create helper returns `false` on expired authentication; RenderForm resolves without a write. Exported Form then initializes submitted values unconditionally. | **REPRODUCED / CONTROLLED FIX TESTS PASSED.** Actual installed Form now stays dirty without a mutation and clears only after exact readback. Thirty Save lifecycle regressions passed. Native helper path is source-reviewed; no hosted session was invalidated. |
| SAVE-04 / high | Real image/alt/caption Save `f7589e3` committed correctly but wrapper reported uncertainty: Tina returns its own CDN projection while Git input uses the canonical upload path. | **REPRODUCED REAL CLOUD / FOCUSED FIX PASSED.** Normalize both intent/readback only through schema-declared image leaves and exact same-project paths; foreign origins remain rejected. Fifty focused tests passed. |
| SAVE-05 / high | Retest caption Save `c85de85` stored correctly but native pre-hook initialization left the image form dirty. | **REPRODUCED REAL CLOUD / FIX IN PROGRESS.** Supported finalization is being repaired. Do not call this resolved or re-submit merely to clear the icon. |
| MEDIA-01 / high | Global store permits a filename collision to overwrite media and permits deleting/renaming an image referenced by saved content or an active form. | **IMPLEMENTED / CONTROLLED TESTS PASSED.** Collision, saved/draft/archived/native-open-form references and post-write branch safeguards added; hosted protection tests pending. |
| MEDIA-02 / medium | Image picker/parser errors can escape handling; a state-only busy flag permits same-tick duplicate upload; drop assumes `dataTransfer` exists. | **IMPLEMENTED / CONTROLLED TESTS PASSED.** Bounded error handling, synchronous operation lock and safe drop handling added. |
| MEDIA-03 / medium | Generic upload errors hide the stage/outcome; native persist can return an empty list after a successful upload absent from the first 100 media results. | **IMPLEMENTED / CONTROLLED TESTS PASSED.** Bounded readback and truthful sanitized outcomes added. Native root-folder `/` and upload-event interoperation covered. No hosted claim yet. |
| MEDIA-04 / high acceptance gap | One real local-candidate JPG upload returned a truthful unknown outcome; independent Git read found no JPG asset and the existing transparent selection remained. | **FAILED REAL CLOUD ATTEMPT / DIAGNOSIS IN PROGRESS.** Original failure retained. PNG success is not used to claim JPEG or all-format upload acceptance. |
| PUBLISH-01 / high acceptance gap | GitHub API shows no actual `schedule` events, although manual/reconciliation runs exist and workflow is active. | **NOT VERIFIED:** timer delivery. Candidate uses equivalent explicit cron hours through the normal PR. This is a diagnostic change, not a proven provider fix. |

Media focused suite: **55/55 passed** across `cms-media-policy`, `cms-accessible-image-field` and `cms-phase4-upload`; scoped ESLint and whitespace checks passed. Evidence: `.qa-results/phase6-media/focused.log`. Actual native MediaManager/EventBus integration confirms uploads do not block themselves, content Save waits, and success clears pending state. Source review corrected draft-link/native-form reference gaps. Client scans cannot atomically lock a second editor's writes; signature checks verify headers, not full corrupt-image decoding. Real-cloud PNG/JPG outcomes below have separate scopes.

Existing 10 MiB, MIME/signature, raster, URL, editorial vocabulary, main-branch and publication safeguards remain requirements. Source findings are not all reproduced in the hosted UI; future entries must distinguish source inspection, controlled reproduction, fixed source, and actual hosted verification.

### Publisher and schedule evidence

At API observation `2026-12-03T10:39:52Z`, workflow `439283620` was active and had **zero `schedule` events**; the 13 events then recorded were manual/reconciliation. Latest recheck at 16:18 Asia/Karachi still found zero real scheduled events. Prior no-op `47064209592` is manual evidence only. Manual draft-only run `47095226222` is in progress at this checkpoint. Both flags are true; ordinary configuration causes were checked; no exact provider cause was established.

The intended cron is every two hours at :17 Karachi time. Original UTC `17 1-23/2 * * *` and explicit `17 1,3,5,7,9,11,13,15,17,19,21,23 * * *` describe the same slots. GitHub may delay or drop scheduled events; a new genuine `schedule` event must be observed separately. See [GitHub's schedule documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

**PASSED, controlled source/adapter scope:** fresh publisher suite, 126 tests in eight files, covers immutable B/C snapshots, failed validation/CI/deployment, uncertain outcomes, unchanged failed watermark, protected merges, no duplicate candidates and draft-only no-op behaviour. No real outage was induced. The durable state still has no pending batch. Normal application releases remain separate from content publication.

### Candidate implementation and test checkpoint

The candidate wraps supported Form/request capabilities to permit one identified content mutation, confirm exact persisted values and preserve dirty state on unauthenticated/no-write or uncertain outcomes. A read-only **Check saved content** action confirms pending requests without resending them. A matching unchanged Save can then clear form state without another mutation; newer edits remain preserved. No success is called publication. Normal vendor/provider errors remain visible; no broad console suppression, vendor patch or production-content rewrite was added.

The full suite passed **1,866 tests / 97 files** before the final warning/browser additions; its result is retained in `.qa-results/phase6/full-tests.log`. Lint passed. The first subsequent type run identified a browser-test scheduling-return mismatch; the correction and type rerun are in progress. Local CMS/production build is also in progress. These partial results do not certify the final candidate. Earlier focused graph-test expectation failures remain in `root-focused.log`; later full-suite success does not erase that evidence.

Cloudflare includes exactly `feat/phase6-cms-reliability-20261203` as an additional protected feature preview. Production `main`/automatic deployment and the narrow `content-review` exclusion remain unchanged; no security, domain or protection change. Actual authoring writes are recorded below; no Phase 6 production release has occurred.

### Historical acceptance matrix — then-current candidate

| Area | Status and remaining proof |
| --- | --- |
| All record schemas, callbacks, graph, existing media paths | **PASSED SOURCE:** 29 production + 30 authoring checks; no rewrites. |
| Every current authoring record opened individually | **PASSED HOSTED READ-ONLY:** 30/30 opened cleanly with native Save disabled; unchanged records not rewritten. |
| Installed native no-write dirty-state defect | **REPRODUCED / CONTROLLED FIX PASSED:** actual native Form regressions; hosted auth-failure path not induced. |
| Correct default, visible branch, dirty-form-safe switching | **IMPLEMENTED CANDIDATE; NOT YET HOSTED TESTED.** |
| Ordinary Save, exact Git commit, reload/reopen, duplicate prevention | **PARTIAL REAL CLOUD:** owned text Save/readback/reload passed via local candidate; image commits correct but feedback/finalization defects found. Final hosted candidate pending. |
| Every supported field family and precise invalid-field feedback | **SOURCE CHECKED; NOT YET HOSTED TESTED.** |
| JPG/JPEG/PNG/WebP/transparent/large uploads, alt/caption persistence | **PARTIAL REAL CLOUD:** PNG bytes/alpha and Git alt/caption passed; JPG attempt failed; other upload classes/final UI pending. |
| Single/multiple Save batching and no immediate per-Save production build | **FRESH NO-BUILD PASSED:** four actual saves/uploads skipped by Cloudflare; draft-only manual check still running. |
| Draft privacy, concurrent capture, failure/retry/watermark | **CONTROLLED SOURCE PASSED; FRESH HOSTED ACCEPTANCE PENDING.** |
| Actual two-hour scheduled provider event | **NOT VERIFIED:** zero events at baseline; manual runs do not satisfy it. |
| Full tests, lint, types, CMS/production build/export/security | **PASSED FOR INITIAL HEAD ONLY:** 1,879 / 98 files and initial release gates; new corrections require fresh combined gates. |
| Hosted keyboard/mobile/console/network, final deployment identity | **NOT YET TESTED** in Phase 6. |

Hosted verification must open every captured record read-only, use owned fixtures for mutations, compare each actual authoring commit and reopen values, preserve the protected draft, and repeat a real Save after the protected release. Do not save unchanged user records merely to generate commits. Uncertain Save outcomes require readback before retry; Save success must never be called publication.

### Durable evidence locations

Ignored local evidence is under this worktree's `.qa-results/phase6/`: `content-audit.json`, `authoring-content-audit.json`, `schema-field-coverage.json`, `native-payload-audit.json`, `record-shape-audit.json`, `native-expired-session-no-write-reproduction.json`, `publisher-audit-api.json`, `publisher-audit.json`, `publisher-regressions.json` and corresponding readable reports/logs. These contain exact records/hashes and bounded execution scope; preserve them with the final recovery package.

No final hosted-candidate reliability, all-format upload, Phase 6 release or timer-delivery pass is claimed. Real-cloud successes and failures retain their exact bounded scopes below.

### Candidate verification checkpoint, 3 December 2026

- **PASSED:** final source suite, 1,879 tests in 98 files; lint, type checking, content/editorial validation, dependency security disposition and initial CMS/static production build. Export verification initially ran without the build's origin environment and failed expected canonical parity; rerunning with the matching `NEXT_PUBLIC_SITE_URL=https://filecompresser.com` and indexing=false passed all 28 served views. The original failure remains in local evidence.
- **PASSED HOSTED READ-ONLY:** all 30 current authoring records opened individually on the existing production editor, with actual field content, no unsaved changes and disabled Save. No record was rewritten by this check. Per-record accessibility evidence is retained in `.qa-results/phase6/hosted-baseline-records/`.
- **PASSED REAL CLOUD SAVE, LOCAL CANDIDATE EDITOR:** the freshly compiled cloud-connected candidate was served only on the already permitted localhost origin. An explicit noncredential offline-build placeholder satisfied CLI code generation with cloud checks skipped; it grants no API access and this local artifact is never a release artifact. Normal GitHub/Tina login authenticated the actual owner session. One description edit on the owned archived/unpublished fixture created authoring commit `dbe4d8116f4523bd0021fcf044488da00f2420a5`. Independent Git comparison shows exactly the intended single-line change, no unrelated fields. Actual Tina readback completed and the form became pristine; reload retained the edit. This is actual TinaCloud/Git-backed mutation evidence, **not hosted production-candidate verification**. The ordinary protected Cloudflare build must generate the released editor with its existing credential.
- **PASSED RECOVERY:** the baseline bundle was independently cloned into a new mirror; all 57 references match, all 69 advertised objects are present and full Git integrity checks pass. Evidence: `.qa-results/phase6/baseline-restore-evidence/manifest.json`.
- **PASSED REAL CLOUD PNG:** native upload commit `aa39584988c1955ebc0e7b9547e8b6c69e75d962` contains exactly the generated 3,565-byte PNG; independent Git download and Pillow decode agree on 320×240 RGBA, alpha range 0–255 and SHA-256 `fffe07d7ac17a311a74cb31eb96f0405d1f0a5a2b235f62160c207950f137a36`. Evidence: `.qa-results/phase6/media-upload-verification-20261203/manifest.json`.
- **FAILED FEEDBACK / CORRECT STORAGE:** image/alt/caption commit `f7589e382aedd255ac86de63df33714b3edcfd60` stored the intended data but triggered false uncertainty; the same-project schema normalization fix passed 50 focused tests. Caption retest `c85de85b3dd5a9e59441d53a4580c37059f9f491` stored correctly but left the native form dirty. Finalization is under repair; an actual JPG attempt failed with no Git file. Preserve all attempts.
- **PASSED NO PER-SAVE BUILDS:** real Cloudflare history records `dbe4d81`, `aa39584`, `f7589e3`, `c85de85` as skipped / no deployment. Production remains `b4b6556` / `fce5f015-4b14-4c94-b571-5f0e440df201`.
- **INITIAL PR ONLY:** PR 14 head `9321511823807531d9a97cf1642393caa67fcaa2`, CI `47093423472` and preview `21f42fad-8839-4266-81f9-9b083e0e40e4` passed. PR remains unmerged; new uncommitted fixes supersede those checks and require fresh CI/preview evidence.
- **REMAINING:** protected PR/CI and final Cloudflare release, hosted candidate Save/media/field matrix, production content batch, genuine provider schedule event. No public release or scheduler success is claimed at this checkpoint.

Open native finalization defect: Tina initializes its pre-hook snapshot, and a normalized image URL can leave the confirmed form dirty. The supported dirty-preservation option protects later typing; a supported finalization correction is in progress. Exact stored values already confirm the named Git saves, but native clean-state acceptance has not passed. No vendor initialization is replaced.

### Additional controlled corrections

The native original-snapshot initialization defect is now corrected using Final Form's public submitting subscription, batch, initialize and change APIs. Only a verified Save arms finalization. Canonical submitted values become the baseline after the native completion; text entered later remains dirty, including a reversion to the old initial value. A separate raw-snapshot check refuses a Save if text changed during asynchronous preflight, before Tina can apply older overrides. No native method or vendor package was replaced. Fresh native/browser regression scope: 56 tests; full-project type checking and scoped lint passed. Actual rebuilt cloud/hosted retest remains a release gate.

Manual publisher run `47095226222` completed successfully with `NO_CHANGES`, exact captured source `c85de85b3dd5a9e59441d53a4580c37059f9f491`, no eligible paths, no PR, no deployment and no successful-watermark update. The draft image was explicitly ignored as nonpublic. Independent readback retains state branch `315494e6d789c729a0046321ff3690d42100f924` and production `b4b6556`. This is manual evidence only.

New article creation through the actual compiled candidate/TinaCloud path created `content/posts/cms-save-reliability-draft-20261203.json` at authoring commit `b364bf2` with `published=false`, dates `2026-12-01` / `2026-12-03` and no unrelated record changes. An invalid `2026-02-30` entry displayed “Enter a real calendar date” and disabled Save before any commit. Native JPEG, ordinary PNG and WebP uploads also selected their exact expected staging paths. Large-image upload and the failed first JPG attempt remain under investigation; none is falsely counted as a pass.

### Nested form state and bounded media requests

Actual native Form tests reproduced hidden section edits becoming falsely pristine when leaf controls unmount. Retaining lightweight registrations for existing top-level schema fields keeps Tina's own Save state accurate; full-value comparison independently protects switching and backups. Registrations clean up when the form closes and introduce no serialized data. Fresh session/lifecycle/browser scope: 66 passing tests, full type check and lint clean.

The old installed SDK's status-loop deadline does not bound an awaited network request. A real 2,360,919-byte owned PNG remained pending and absent from Git; the test tab was closed only after its full state/screenshot were preserved, without claiming that the server-side operation was cancelled. The new adapter bounds the public authentication wait and media-specific public request hooks, including response bodies: 30-second read/auth requests and 60-second upload PUTs. It retains caller cancellation, native receivers/headers/token handling and restores hooks afterwards. Normal GraphQL requests remain unchanged. No automatic retry, global fetch replacement, vendor fork or security/protocol change was added. A timeout remains an uncertain write, requiring read-only checking before retry. Fresh media scope: 72 passing tests, including the actual installed Tina upload path with an unresponsive PUT, stale/unmounted form selection, and unrelated caption editing. Actual rebuilt hosted large-file retest is still pending.

### Hosted release and follow-up safety audit

PR 14 merged normally as `322ee007ae4a45bec6d90fc83e82653c48c21427`, preserving all three implementation commits. Exact-head CI `47099256327`, 1,912 local tests in 99 files, production CI `47100622814`, Cloudflare production `46484b1a-64ad-4ac9-9951-74298db1d047`, and the public `/release.json` agree. Production branch protections were read back unchanged. All ordinary authoring/upload commits appear as skipped hosting entries; no individual full production build was created.

Actual hosted editing and independent Git proved a further stale-form defect: owner test editor B saved an introduction at `0cc55af918ee541af135f7034178e4e35268c2ad`; an older test form A saved only SEO text at `6955ede2df7032ca86ceb3f79ffc159829638301` and also restored the older introduction. Only owned unpublished verification content was involved; both commits remain recoverable. The follow-up refuses an update when the exact schema-canonical initial values differ from the freshly read record, before overlay or mutation. Text remains dirty and a local backup is available on Content Review. The API offers no revision/CAS parameter; writes that race after the fresh read cannot be claimed atomically protected.

A real React Final Form integration test then reproduced a repeated-Save callback bypass. A one-use validated-input ticket delegates unprepared entries back through the unchanged native `handleSubmit`, retaining full preflight on later Saves and native error handling. Confirmed uncertain Create recovery now identifies the existing record; changing its filename cannot falsely confirm a different file. Focused follow-up scope: 95 tests passed, full type checking and lint clean. Hosted follow-up retest and fresh protected CI remain required.

Actual responsive inspection at 390px found the added field wrapper had intrinsic width under Tina's inherited `white-space: nowrap` flex layout: the title measured 764px inside a 358px group despite no document overflow. The wrapper now explicitly fills its parent with a zero minimum width and normal text wrapping. Actual rendered width/screenshot retest is required; a no-overflow number alone is not counted as a mobile pass.

The JPG retry succeeded: upload commit `d9ea58633bcf021f54c72b541f2985c6c10799d7`, 18,348 bytes, SHA-256 `2dad04ce91a501ac9a9878204d2e30f487e00efd844df7555acdb4bbffd4f34c`, valid 480×320 RGB, matches fixture bytes and decoded pixels. The 2,360,919-byte PNG still failed its bounded media connection at `2026-12-03T11:55:05Z` with `PROVIDER_WRITE / TIMEOUT / MEDIA_TRANSPORT_TIMEOUT`; no Git image was present at readback and the selected JPG remained intact. The provider/network root cause is not established. Its failure is retained, not marked as a successful permitted-large upload. Read-only network evidence stores only origins/status/error codes, never signed URLs, authentication headers or file contents. The follow-up timeout copy states the timeout explicitly and preserves uncertain-write guidance.
