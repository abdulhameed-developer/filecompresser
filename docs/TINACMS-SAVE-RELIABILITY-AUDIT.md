# TinaCMS Save reliability audit — Phase 6

Audit opened 3 December 2026. This is a live verification ledger, not a completed acceptance claim. `PASSED` applies only to the stated evidence scope; source tests do not establish hosted Save, upload or publication success.

## Baseline and recovery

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

## Read-only record inventory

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

## Actual field support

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

## Defects and investigation ledger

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

## Publisher and schedule evidence

At API observation `2026-12-03T10:39:52Z`, workflow `439283620` was active and had **zero `schedule` events**; the 13 events then recorded were manual/reconciliation. Latest recheck at 16:18 Asia/Karachi still found zero real scheduled events. Prior no-op `47064209592` is manual evidence only. Manual draft-only run `47095226222` is in progress at this checkpoint. Both flags are true; ordinary configuration causes were checked; no exact provider cause was established.

The intended cron is every two hours at :17 Karachi time. Original UTC `17 1-23/2 * * *` and explicit `17 1,3,5,7,9,11,13,15,17,19,21,23 * * *` describe the same slots. GitHub may delay or drop scheduled events; a new genuine `schedule` event must be observed separately. See [GitHub's schedule documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

**PASSED, controlled source/adapter scope:** fresh publisher suite, 126 tests in eight files, covers immutable B/C snapshots, failed validation/CI/deployment, uncertain outcomes, unchanged failed watermark, protected merges, no duplicate candidates and draft-only no-op behaviour. No real outage was induced. The durable state still has no pending batch. Normal application releases remain separate from content publication.

## Candidate implementation and test checkpoint

The candidate wraps supported Form/request capabilities to permit one identified content mutation, confirm exact persisted values and preserve dirty state on unauthenticated/no-write or uncertain outcomes. A read-only **Check saved content** action confirms pending requests without resending them. A matching unchanged Save can then clear form state without another mutation; newer edits remain preserved. No success is called publication. Normal vendor/provider errors remain visible; no broad console suppression, vendor patch or production-content rewrite was added.

The full suite passed **1,866 tests / 97 files** before the final warning/browser additions; its result is retained in `.qa-results/phase6/full-tests.log`. Lint passed. The first subsequent type run identified a browser-test scheduling-return mismatch; the correction and type rerun are in progress. Local CMS/production build is also in progress. These partial results do not certify the final candidate. Earlier focused graph-test expectation failures remain in `root-focused.log`; later full-suite success does not erase that evidence.

Cloudflare includes exactly `feat/phase6-cms-reliability-20261203` as an additional protected feature preview. Production `main`/automatic deployment and the narrow `content-review` exclusion remain unchanged; no security, domain or protection change. Actual authoring writes are recorded below; no Phase 6 production release has occurred.

## Acceptance matrix — current candidate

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

## Durable evidence locations

Ignored local evidence is under this worktree's `.qa-results/phase6/`: `content-audit.json`, `authoring-content-audit.json`, `schema-field-coverage.json`, `native-payload-audit.json`, `record-shape-audit.json`, `native-expired-session-no-write-reproduction.json`, `publisher-audit-api.json`, `publisher-audit.json`, `publisher-regressions.json` and corresponding readable reports/logs. These contain exact records/hashes and bounded execution scope; preserve them with the final recovery package.

No final hosted-candidate reliability, all-format upload, Phase 6 release or timer-delivery pass is claimed. Real-cloud successes and failures retain their exact bounded scopes below.

## Candidate verification checkpoint, 3 December 2026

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

## Hosted release and follow-up safety audit

PR 14 merged normally as `322ee007ae4a45bec6d90fc83e82653c48c21427`, preserving all three implementation commits. Exact-head CI `47099256327`, 1,912 local tests in 99 files, production CI `47100622814`, Cloudflare production `46484b1a-64ad-4ac9-9951-74298db1d047`, and the public `/release.json` agree. Production branch protections were read back unchanged. All ordinary authoring/upload commits appear as skipped hosting entries; no individual full production build was created.

Actual hosted editing and independent Git proved a further stale-form defect: owner test editor B saved an introduction at `0cc55af918ee541af135f7034178e4e35268c2ad`; an older test form A saved only SEO text at `6955ede2df7032ca86ceb3f79ffc159829638301` and also restored the older introduction. Only owned unpublished verification content was involved; both commits remain recoverable. The follow-up refuses an update when the exact schema-canonical initial values differ from the freshly read record, before overlay or mutation. Text remains dirty and a local backup is available on Content Review. The API offers no revision/CAS parameter; writes that race after the fresh read cannot be claimed atomically protected.

A real React Final Form integration test then reproduced a repeated-Save callback bypass. A one-use validated-input ticket delegates unprepared entries back through the unchanged native `handleSubmit`, retaining full preflight on later Saves and native error handling. Confirmed uncertain Create recovery now identifies the existing record; changing its filename cannot falsely confirm a different file. Focused follow-up scope: 95 tests passed, full type checking and lint clean. Hosted follow-up retest and fresh protected CI remain required.

Actual responsive inspection at 390px found the added field wrapper had intrinsic width under Tina's inherited `white-space: nowrap` flex layout: the title measured 764px inside a 358px group despite no document overflow. The wrapper now explicitly fills its parent with a zero minimum width and normal text wrapping. Actual rendered width/screenshot retest is required; a no-overflow number alone is not counted as a mobile pass.

The JPG retry succeeded: upload commit `d9ea58633bcf021f54c72b541f2985c6c10799d7`, 18,348 bytes, SHA-256 `2dad04ce91a501ac9a9878204d2e30f487e00efd844df7555acdb4bbffd4f34c`, valid 480×320 RGB, matches fixture bytes and decoded pixels. The 2,360,919-byte PNG still failed its bounded media connection at `2026-12-03T11:55:05Z` with `PROVIDER_WRITE / TIMEOUT / MEDIA_TRANSPORT_TIMEOUT`; no Git image was present at readback and the selected JPG remained intact. The provider/network root cause is not established. Its failure is retained, not marked as a successful permitted-large upload. Read-only network evidence stores only origins/status/error codes, never signed URLs, authentication headers or file contents. The follow-up timeout copy states the timeout explicitly and preserves uncertain-write guidance.
