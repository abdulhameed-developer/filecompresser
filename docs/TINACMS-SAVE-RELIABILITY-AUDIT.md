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

The bundle hash and Git bundle verification passed. A new independent restore is not asserted here. Existing recovery archives, content, protected branches and publication state remain preserved. This ledger's initial audit made no content rewrites or remote writes.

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
| Images / alt / captions | Schema-declared media fields and normalized upload references; media safeguards audited separately below. | Existing paths pass graph/filesystem checks; new hosted uploads not yet tested. |
| Canonical URLs | Managed from stable routes/filenames; there is no independent canonical override editor. | Source/schema confirmed; no override added. |
| Authors / related content | Author attribution is nested inside posts, not a separate collection; existing related-content graph checks remain. | Actual objects/references pass; no speculative collection introduced. |

Link validation checks canonical path existence, not every arbitrary anchor target or the availability of remote URLs. Those limits are not demonstrated Save corruption. The editor uses structured blocks and documented markup, not an unrestricted HTML document editor.

## Defects and investigation ledger

| ID / priority | Finding and root cause | Initial result / correction status |
| --- | --- | --- |
| SAVE-01 / high | Public build passes `main` as Tina's branch default. Installed provider restores `tinacms-current-branch`, so a persisted `main` also survives a later default change. | **IMPLEMENTED CANDIDATE.** Supported runtime branch selection migrates a clean session to Content Review and reloads before Save; dirty/submitting/uploading forms remain protected. Actual hosted initialization pending. Public build/publisher still use trusted `main`. |
| SAVE-02 / high | Branch preflight throws into generic `alerts.error`, presenting a safe branch refusal as a red content-validation error. | **IMPLEMENTED CANDIDATE.** Plain warning plus supported field panel with Switch/backup actions; main guard retained. Review also found native warning alerts stringify components; candidate uses strings and separate real controls. Final browser additions still need the combined gates. |
| SAVE-03 / high | Installed TinaCMS 3.15.2 update/create helper returns `false` on expired authentication; RenderForm resolves without a write. Exported Form then initializes submitted values unconditionally. | **REPRODUCED / CONTROLLED FIX TESTS PASSED.** Actual installed Form now stays dirty without a mutation and clears only after exact readback. Thirty Save lifecycle regressions passed. Native helper path is source-reviewed; no hosted session was invalidated. |
| MEDIA-01 / high | Global store permits a filename collision to overwrite media and permits deleting/renaming an image referenced by saved content or an active form. | **IMPLEMENTED / CONTROLLED TESTS PASSED.** Collision, saved/draft/archived/native-open-form references and post-write branch safeguards added; hosted protection tests pending. |
| MEDIA-02 / medium | Image picker/parser errors can escape handling; a state-only busy flag permits same-tick duplicate upload; drop assumes `dataTransfer` exists. | **IMPLEMENTED / CONTROLLED TESTS PASSED.** Bounded error handling, synchronous operation lock and safe drop handling added. |
| MEDIA-03 / medium | Generic upload errors hide the stage/outcome; native persist can return an empty list after a successful upload absent from the first 100 media results. | **IMPLEMENTED / CONTROLLED TESTS PASSED.** Bounded readback and truthful sanitized outcomes added. Native root-folder `/` and upload-event interoperation covered. No hosted claim yet. |
| PUBLISH-01 / high acceptance gap | GitHub API shows no actual `schedule` events, although manual/reconciliation runs exist and workflow is active. | **NOT VERIFIED:** timer delivery. Candidate uses equivalent explicit cron hours through the normal PR. This is a diagnostic change, not a proven provider fix. |

Media focused suite: **55/55 passed** across `cms-media-policy`, `cms-accessible-image-field` and `cms-phase4-upload`; scoped ESLint and whitespace checks passed. Evidence: `.qa-results/phase6-media/focused.log`. Actual installed native MediaManager/EventBus integration confirms an upload does not block itself, content Save is blocked while it runs, and success clears pending state. Independent source review found no further material regression after correcting draft-link and native-form reference gaps. Client scans cannot atomically lock a second editor's remote writes. Existing signature checks verify headers, not full corrupt-image decoding. No new hosted upload is claimed.

Existing 10 MiB, MIME/signature, raster, URL, editorial vocabulary, main-branch and publication safeguards remain requirements. Source findings are not all reproduced in the hosted UI; future entries must distinguish source inspection, controlled reproduction, fixed source, and actual hosted verification.

## Publisher and schedule evidence

At API observation `2026-12-03T10:39:52Z`, workflow `439283620` was active and had **zero `schedule` events**; the 13 recorded events were manual `workflow_dispatch` or `workflow_run` reconciliation. Latest hosted no-op `47064209592` is manual evidence only. Both CMS flags are true; default-branch, repository activity, Actions availability and ordinary permission/configuration causes were checked. No exact provider cause was established.

The intended cron is every two hours at :17 Karachi time. Original UTC `17 1-23/2 * * *` and explicit `17 1,3,5,7,9,11,13,15,17,19,21,23 * * *` describe the same slots. GitHub may delay or drop scheduled events; a new genuine `schedule` event must be observed separately. See [GitHub's schedule documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

**PASSED, controlled source/adapter scope:** fresh publisher suite, 126 tests in eight files, covers immutable B/C snapshots, failed validation/CI/deployment, uncertain outcomes, unchanged failed watermark, protected merges, no duplicate candidates and draft-only no-op behaviour. No real outage was induced. The durable state still has no pending batch. Normal application releases remain separate from content publication.

## Candidate implementation and test checkpoint

The candidate wraps supported Form/request capabilities to permit one identified content mutation, confirm exact persisted values and preserve dirty state on unauthenticated/no-write or uncertain outcomes. A read-only **Check saved content** action confirms pending requests without resending them. A matching unchanged Save can then clear form state without another mutation; newer edits remain preserved. No success is called publication. Normal vendor/provider errors remain visible; no broad console suppression, vendor patch or production-content rewrite was added.

The full suite passed **1,866 tests / 97 files** before the final warning/browser additions; its result is retained in `.qa-results/phase6/full-tests.log`. Lint passed. The first subsequent type run identified a browser-test scheduling-return mismatch; the correction and type rerun are in progress. Local CMS/production build is also in progress. These partial results do not certify the final candidate. Earlier focused graph-test expectation failures remain in `root-focused.log`; later full-suite success does not erase that evidence.

Cloudflare now includes exactly `feat/phase6-cms-reliability-20261203` as an additional protected feature preview. Production `main`/automatic deployment and the narrow `content-review` exclusion remain unchanged; no security, domain or production-policy change is part of the candidate. No fresh hosted content write or final Phase 6 release has occurred at this checkpoint.

## Acceptance matrix — current candidate

| Area | Status and remaining proof |
| --- | --- |
| All record schemas, callbacks, graph, existing media paths | **PASSED SOURCE:** 29 production + 30 authoring checks; no rewrites. |
| Installed native no-write dirty-state defect | **REPRODUCED / CONTROLLED FIX PASSED:** actual native Form regressions; hosted auth-failure path not induced. |
| Correct default, visible branch, dirty-form-safe switching | **IMPLEMENTED CANDIDATE; NOT YET HOSTED TESTED.** |
| Ordinary Save, exact Git commit, reload/reopen, duplicate prevention | **NOT YET HOSTED TESTED** in Phase 6. |
| Every supported field family and precise invalid-field feedback | **SOURCE CHECKED; NOT YET HOSTED TESTED.** |
| JPG/JPEG/PNG/WebP/transparent/large uploads, alt/caption persistence | **NOT YET HOSTED TESTED.** |
| Single/multiple Save batching and no immediate per-Save production build | **PRIOR HOSTED EVIDENCE EXISTS; FRESH PHASE 6 TEST PENDING.** |
| Draft privacy, concurrent capture, failure/retry/watermark | **CONTROLLED SOURCE PASSED; FRESH HOSTED ACCEPTANCE PENDING.** |
| Actual two-hour scheduled provider event | **NOT VERIFIED:** zero events at baseline; manual runs do not satisfy it. |
| Full tests, lint, types, CMS/production build/export/security | **PARTIAL:** 1,866 tests / 97 files and lint passed before final additions; final types/build/combined gates pending. |
| Hosted keyboard/mobile/console/network, final deployment identity | **NOT YET TESTED** in Phase 6. |

Hosted verification must open every captured record read-only, use owned fixtures for mutations, compare each actual authoring commit and reopen values, preserve the protected draft, and repeat a real Save after the protected release. Do not save unchanged user records merely to generate commits. Uncertain Save outcomes require readback before retry; Save success must never be called publication.

## Durable evidence locations

Ignored local evidence is under this worktree's `.qa-results/phase6/`: `content-audit.json`, `authoring-content-audit.json`, `schema-field-coverage.json`, `native-payload-audit.json`, `record-shape-audit.json`, `native-expired-session-no-write-reproduction.json`, `publisher-audit-api.json`, `publisher-audit.json`, `publisher-regressions.json` and corresponding readable reports/logs. These contain exact records/hashes and bounded execution scope; preserve them with the final recovery package.

No Phase 6 release, hosted Save reliability pass, real upload pass or timer-delivery pass is claimed at this candidate checkpoint. Update this file with exact test, PR, CI and deployment identities as those gates are genuinely verified.

## Candidate verification checkpoint, 3 December 2026

- **PASSED:** final source suite, 1,879 tests in 98 files; lint, type checking, content/editorial validation, dependency security disposition and initial CMS/static production build. Export verification initially ran without the build's origin environment and failed expected canonical parity; rerunning with the matching `NEXT_PUBLIC_SITE_URL=https://filecompresser.com` and indexing=false passed all 28 served views. The original failure remains in local evidence.
- **PASSED HOSTED READ-ONLY:** all 30 current authoring records opened individually on the existing production editor, with actual field content, no unsaved changes and disabled Save. No record was rewritten by this check. Per-record accessibility evidence is retained in `.qa-results/phase6/hosted-baseline-records/`.
- **PASSED REAL CLOUD SAVE, LOCAL CANDIDATE EDITOR:** the freshly compiled cloud-connected candidate was served only on the already permitted localhost origin. An explicit noncredential offline-build placeholder satisfied CLI code generation with cloud checks skipped; it grants no API access and this local artifact is never a release artifact. Normal GitHub/Tina login authenticated the actual owner session. One description edit on the owned archived/unpublished fixture created authoring commit `dbe4d8116f4523bd0021fcf044488da00f2420a5`. Independent Git comparison shows exactly the intended single-line change, no unrelated fields. Actual Tina readback completed and the form became pristine; reload retained the edit. This is actual TinaCloud/Git-backed mutation evidence, **not hosted production-candidate verification**. The ordinary protected Cloudflare build must generate the released editor with its existing credential.
- **PASSED RECOVERY:** the baseline bundle was independently cloned into a new mirror; all 57 references match, all 69 advertised objects are present and full Git integrity checks pass. Evidence: `.qa-results/phase6/baseline-restore-evidence/manifest.json`.
- **REMAINING:** protected PR/CI and final Cloudflare release, hosted candidate Save/media/field matrix, production content batch, genuine provider schedule event. No public release or scheduler success is claimed at this checkpoint.

Upstream limitation retained: Tina initializes its pre-hook submission snapshot. The supported Final Form dirty-preservation option prevents later typing from being lost while Save is running. A normalized image URL can remain dirty until the record is reopened; exact stored normalized values, rather than a forced pristine state, determine Save confirmation. No vendor initialization was replaced.
