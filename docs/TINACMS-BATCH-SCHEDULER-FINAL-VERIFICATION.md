# TinaCMS batch scheduler — verification register

Updated 4 December 2026 after the 16:47 Asia/Karachi native-schedule observation. **AUTO_NOOP_PASSED:** the repaired Cloudflare clock delivered the real 16:17 event, dispatched the existing protected publisher and produced a verified `NO_CHANGES` without a production build or watermark advance. Native GitHub scheduling remains separately unverified, and a fresh automatic changed-content batch is **NOT TESTED**. This is bounded automatic-trigger acceptance, not full acceptance or a 100% claim. The existing CMS editor, batch engine and successful-watermark rules were preserved.

## Protected application releases

| Release | Exact evidence |
| --- | --- |
| Initial adapter, PR 19 | Candidate `5f41ef2451fc593d1ebfeecd1d2ae69084b344aa`, CI `47299338852`, normal merge `8e7b415ac2bfcb2535012e21ec6d1cc494e67ee4`. Main CI `47303112609`, official Cloudflare Pages deployment `a9230cc9-ba1b-417e-a8bd-da680af653a0` and exact public `/release.json` passed. Publication artifact `15824554477`, SHA-256 `f89383c87f484e2e3cb8203910269894f535081c4ec5a0d2af5f5a59548195b9`, passes 29 records / 28 served views / 27 canonicals. The separate GitHub deployment receipt `8281431708` is now confirmed successful at 09:11:41 UTC. |
| Provider-time repair, [PR 20](https://github.com/abdulhameed-developer/filecompresser/pull/20) | Candidate `7e56691836cb4754629e052ee15122968c17778e`, fresh clean-install CI `47313106522`, normal merge `527246ce73ad54809d6b54a80c5b91a1ecd179e4`. Main CI `47314013396`, official Cloudflare Pages deployment `6fc87e27-b486-47da-8789-1fec2e0ebafd` and exact public source pass. Publication artifact `15831450302`, SHA-256 `e23ac98ddd4126c1f62ff10eabf6e49aadad9c0e5d14e6dc2a15de8463206654`, passes source/content parity; the built-in browser independently reads the exact new source. |

Both releases used normal protected PR merges, with the retained Main policy unchanged. They are application/workflow releases, **not new CMS content batches**. PR 20 source-bound CI passes 1,979 root tests / 104 files plus 20 private Worker tests, lint, types, source/security/content checks, production build and export checks. The private Worker dependency audit reports zero findings; this does not claim that every raw root development-dependency advisory is absent.

The local correction's full root run had 1,978 passes and one 5-second editorial timeout. The identical isolated editorial file then passed 44/44 in 2.09 seconds without assertion changes. That original local timeout remains retained; the fresh complete CI pass is separately identified above. Private Worker tests, dependency audit and Wrangler dry-run passed. The interrupted local root installation is retained; root checks reused the earlier dependency tree only after byte-identical manifest/lock comparison, while GitHub performed a fresh clean installation.

Evidence: earlier scheduler worktree `.qa-results/scheduler-final-20261204/release-main/`; repair worktree `.qa-results/provider-time-fix/{merged-pr20.json,merge-gate.json,pr20-ci.log,main-release-observations.json,main-publication-verification.json,browser-public-release.json}`. Original failures and intermediate identities remain preserved.

## Native GitHub schedule — unresolved provider boundary

Active workflow `439283620`, `.github/workflows/cms-publishing.yml`, exists on protected default Main. Both CMS batch flags are true. Its unchanged UTC cron is:

```text
17 1,3,5,7,9,11,13,15,17,19,21,23 * * *
```

This means **00:17, 02:17, …, 22:17 Asia/Karachi** (UTC+05, no DST). Owner/admin access, Actions enablement, recent activity and workflow conditions were checked. The single-flight group remains `filecompresser-cms-production-publisher`, with `cancel-in-progress=false`; it controls created runs and does not explain absent trigger records.

After the 12:49 Karachi re-enable, a fresh 15:04 API readback still finds zero genuine `schedule` events, beyond the 14:17 opportunity plus a 30-minute allowance. Observation was interrupted after the 14:21 capture; this is a later API readback, not uninterrupted monitoring. Fresh readback at `2026-12-04T11:47:25.852260+00:00` still finds zero native scheduled runs after the 16:17 slot plus its 30-minute allowance, with workflow active on default `main`. This is bounded missed-slot evidence, not a claim that a late provider event can never appear. The independent fallback succeeded during that same slot. Internal cron registration, pending/dropped events and actual actor binding are not exposed by the inspected APIs. Account billing endpoints returned 404, leaving account-specific limits unknown.

GitHub documents delayed/dropped events and default-branch/actor rules in [schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) and [troubleshooting](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows#scheduled-workflow-stopped-running). Standard public runners are free under [billing guidance](https://docs.github.com/en/billing/concepts/product-billing/github-actions), which does not establish every account limit. The [resolved Actions incident](https://www.githubstatus.com/incidents/v78mpshn6902), 01:00–02:30 UTC, overlaps one old slot and is not an established cause of persistent missing events. [Community discussion 214729](https://github.com/orgs/community/discussions/214729) has a non-employee user's diagnostic suggestions, not a staff diagnosis or accepted resolution. No repeated toggling, random cron changes or invented provider explanation is used.

Git history attributes the unchanged cron line to commit `9321511823807531d9a97cf1642393caa67fcaa2`, authored and committed by GitHub account `abdulhameed-developer` at `2026-12-03T11:10:42Z`. That source history is distinct from GitHub's hidden internal schedule-actor binding. Final workflow/run evidence is `.qa-results/provider-time-fix/native-final-1647-readback.json`; source-line attribution is `native-cron-last-change.json`.

Native API evidence remains under primary `latest/.qa-results/scheduler-final-20261204/native/` and earlier scheduler-worktree `native-refresh-1332/`, `native-next-slot/` and `community-response-check/`. Fallback dispatches use `workflow_dispatch`; they must never be reported as native `schedule` events.

## Authorized private clock

```text
Cloudflare Cron → private filecompresser-cms-clock Worker
→ durable per-slot dispatch reservation
→ dedicated repository-only App → existing Main workflow_dispatch
→ existing validation / protected PR / CI / production / B-only acknowledgement
```

The owner approved clock App **6055393**, installation **188944472**, bot identity **364761530**, with Actions-write and mandatory Metadata-read only on `abdulhameed-developer/filecompresser`. It cannot alter Main protection. The original publisher App remains separate and unchanged. The unused first setup key was deleted; the configured key beginning `AKKL` remained at readback. No key/token value is recorded in source, documentation or evidence.

The temporary Individual Worker Editor credential was restricted to `filecompresser-cms-clock` and set to expire today at 18:00 Karachi. At 16:25, the owner-approved exact token deletion completed; an independent request to its previously allowed Worker-settings endpoint then returned 401 / Cloudflare error 10000. Both owned local setup credential files and their temporary directory were removed. The configured GitHub App key and encrypted active Worker secret were retained. Evidence: `.qa-results/provider-time-fix/credential-cleanup-complete.json`, recorded `2026-12-04T11:25:52.447Z`. The active Worker uses short-lived repository installation tokens with revocation in a finalizer. Unconfirmed revocation remains a ledger status and explicit warning. The actual Cron log does not expose a positive 204 revocation receipt; absence of a warning is not substituted for that receipt. The controlled transport preflight's 204 remains separate evidence.

The Worker is only a clock adapter. Its Durable Object is a dispatch ledger, not another content queue or publication watermark. There is no public dispatch endpoint: HTTP returns 404; production/preview URLs are disabled; no custom routes or domains are attached. Requests use a fixed GitHub origin, no credential-bearing redirects, seven-second bounds and 16 KiB body limits. Logs contain slot/outcome/run-ID/status only. A slot reservation is durable before dispatch; failed or uncertain same-slot writes are not blindly retried. The existing publisher's single-flight and publication guards remain the final shared protection.

## First actual Cloudflare event — failure retained

The first uploaded bundle SHA-256 was `98f2bf41f6ae99528324e79e73b6013424130f1b677d343d8810ebd9124b28f6`. Its enabled version `47fef6d8-8bcd-4373-af77-c8674a6bbec6`, deployment `b60e159f-eed7-4535-94ce-a62a5262bd59`, received the real **14:17 Karachi** timer event.

The observed controller timestamp was `2026-12-04T09:17:55.900Z` (`1796375875900`); the tail event records `09:17:55.000Z`. Our guard incorrectly demanded zero seconds/milliseconds and returned `INVALID_SCHEDULE_SLOT` before dispatch, Durable Object reservation or publication writes. This was an application timestamp assumption, **not Cloudflare delivery failure**. The unchanged Main/authoring/state readback and original tail remain in earlier-worktree `release/{clock-tail-first-slot.log,after-real-cron-rejected.json}`.

The old defective source was then deployed disabled as version `fbd7637b-abb2-407f-91de-bf654ad91dd8`. No ledger or publishing state was reset to repeat the test. This original failed event is not automatic success evidence.

## Released timestamp correction and enabled source

PR 20 validates the authenticated exact cron and raw timestamp's intended odd-hour `:17` minute, rejects raw future timestamps, then normalizes valid provider seconds/milliseconds to the canonical minute **before** freshness checking, durable deduplication and dispatch. A late raw timestamp cannot revive an expired canonical slot. Different timestamps within one valid minute share one durable key; wrong cron/hour/minute and stale/future values remain rejected.

The verified repair bundle is **11,445 bytes**, SHA-256 `7e5298a311f88d4faa697adc6917337a984a60dcfd2f160c39471daa46f9510b`, built from protected Main `527246ce73ad54809d6b54a80c5b91a1ecd179e4`. Uploaded source independently matches the dry-run bundle. It was deployed disabled first, then enabled only after exact Main CI, Pages and public-source gates passed.

Fresh readback at `2026-12-04T10:24:52Z` confirms enabled version **`ef37b875-3b1c-4856-bcee-56a94b858f07`**, deployment **`3ccc38b3-f19b-40d2-b8ab-eddf92591867`**, created at `10:23:42Z`. The encrypted key, fixed App/repository identities, existing DO, unchanged two-hour cron and disabled public/preview URLs are present. That readback proves source/configuration; the separately linked real 16:17 event below proves the automatic check. Evidence: `.qa-results/provider-time-fix/{fixed-worker-source-parity.json,fixed-worker-enabled-readback.json,enable-release-gate.json}`.

## Real 16:17 Cloudflare event — AUTO_NOOP_PASSED

The actual provider event arrived at **11:17:55.974 UTC / 16:17:55.974 Karachi**, on the verified enabled version `ef37b875-3b1c-4856-bcee-56a94b858f07`. Its raw controller time was `11:17:55.900Z` (`1796383075900`); the corrected handler normalized it to **`2026-12-04T11:17:00.000Z`**. The retained tail records `DISPATCH_ACCEPTED`, HTTP 200 and run ID **`47323937282`**, with no invocation exception. The Durable Object invocation also completed successfully. This is a genuine Cloudflare timer event, not a local invocation or manually relabeled test.

The matching [GitHub run 47323937282](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47323937282) was created/started at **11:17:57 UTC / 16:17:57 Karachi** and completed successfully at **11:19:02 UTC / 16:19:02 Karachi**. Its event is `workflow_dispatch`, actor is the configured clock App, numeric identity is `364761530`, and exact Main is `527246ce73ad54809d6b54a80c5b91a1ecd179e4`. Artifact **`15835032239`**, `cms-publishing-47323937282-1`, has independently verified digest **`a9078e7006dfe762c4c36bec6516efbd44625a6f7a8e11f60942bdc2ee4f3292`**. Both early trigger validation and runtime use source `cloudflare-scheduler-app`, canonical timestamp `2026-12-04T11:17:00.000Z` and scheduled window `249500`.

At **11:18:53.303 UTC**, its `check.json` records **`NO_CHANGES` / validation `PASSED`**. The only changed path is the unpublished owned QA draft; `eligiblePaths` is empty. Batch/PR/deployment identifiers and new successful watermark are null; CI and deployment are `NOT_REQUESTED`. Before/after readbacks preserve Main `527246ce73ad54809d6b54a80c5b91a1ecd179e4`, authoring C `18b9a74d144517f0a08b714505ad610c89b2b2a7`, state `1f51f184d36dadf0793781123ef2468ee847c127` and successful watermark B `7f5b1787c453095d1c2f3b0b91256b98535d8557`. No publishing PR, application commit, Main-push CI or Cloudflare production check/deployment was created by this automatic no-op.

The independently opened Pages deployment inventory at `2026-12-04T11:35:16.510Z` still lists the earlier `527246c` / `6fc87e27-b486-47da-8789-1fec2e0ebafd` application release as newest, with 579 provider history records and no new or queued entry from the 16:17 check. The authoring/state preview exclusions remain visible as skipped records. This provider inventory supplements the unchanged production-check and Git evidence; see `.qa-results/provider-time-fix/pages-deployments-after-noop.{txt,json,png}`.

The proof chain is **actual provider tail → accepted run ID → authenticated exact-head GitHub run → verified artifact → unchanged publication refs/checks**. Raw evidence is in `.qa-results/provider-time-fix/{real-cf-1617-event.json,real-cf-1617-tail-snapshot.log,real-cf-nochange-verified.json,cron-history-after.txt}`. The immutable raw-tail snapshot SHA-256 is **`63f623cf45f8d0caa781e367ddb17aa663417ab7eb8b03bbc272aaaf223a27f1`**. This proves the independent fallback's automatic no-change behavior; it does not prove native GitHub `schedule` delivery, a changed-content automatic release, an actual dual-provider overlap or a successful hosted revocation receipt.

## Public-connection boundary

A direct Python `urllib` GET to public `/release.json`, using normal TLS verification, returned 403; its exact request timestamp was not instrumented. The original failure is retained rather than hidden. The built-in browser independently read exact public Main `527246ce73ad54809d6b54a80c5b91a1ecd179e4`, and the source-bound CI publication artifact separately passed HTTP 200/content checks. No TLS, Cloudflare security, DNS or Access setting was changed to make the direct client pass. See `.qa-results/provider-time-fix/{public-direct-request-failure.json,browser-public-release.json,main-publication-verification.json}`. These independent results bound the connection claim; the direct-client 403's cause is not established.

## Controlled checks — separate from automatic delivery

| Check | Actual outcome and scope |
| --- | --- |
| Approved App integration preflight | Local invocation using the approved App produced run `47304110648`, dispatch HTTP 200, token revocation 204. Artifact `15825472475` reports `NO_CHANGES` with authenticated identity. Main, authoring C `18b9a74d144517f0a08b714505ad610c89b2b2a7` and successful watermark were unchanged. This was **not Cloudflare Cron**. |
| Intentional future-timestamp negative control | Run `47315489083` correctly failed `TIMESTAMP_WINDOW` in the trigger-validation step, **before** publisher credential creation; `npm ci`, publisher credential creation, batch processing and publication steps were skipped. Artifact `15830997794`, SHA-256 `5e3d26b23fafaae4edf9d46a3175c4eaac00d2b35b0f3ef0d2273182750b2efd`, records `RETRY_PENDING`, not a successful publication. Main `527246ce73ad54809d6b54a80c5b91a1ecd179e4`, authoring C and state `1f51f184d36dadf0793781123ef2468ee847c127` remain unchanged. This expected failure tests the automatic trigger guard, not the provider's schedule. |

## Remaining automatic acceptance

| Gate | Current result |
| --- | --- |
| Scoped authorization and protected repair release | **PASSED** in the exact named source/CI/deployment scope; existing publisher and Main protection preserved. |
| Cloudflare actual 14:17 delivery | **DELIVERED / HANDLER FAILED** safely; original evidence retained. |
| Fixed clock source/configuration | **PASSED / ENABLED** at the named version; real timer execution also passes in the exact event/run scope above. |
| Real 16:17 Cloudflare event and matching GitHub run | **PASSED**: real provider event → canonical slot → HTTP 200/run `47323937282` → exact App/head → artifact `15835032239`. This is fallback `workflow_dispatch`, not native `schedule`. |
| Actual automatic `NO_CHANGES` | **PASSED**: validation passed, draft-only delta, no eligible changes/PR/application commit/Main CI/production deployment/watermark advance. |
| Automatic changed-content batch / B-only acknowledgement | **NOT TESTED**; controlled editorial-edit approval is pending. No ordinary public record was changed to manufacture evidence. Both owned QA drafts remain unpublished/archived and the protected owner PNG draft stays untouched. |
| Actual native/fallback overlap | **NOT TESTED**. Controlled same-slot/workerd/SQLite tests pass in their own scope; no genuine dual-provider overlap is claimed. |
| Temporary credential cleanup | **PASSED**: approved temporary deployment token deleted and independently rejected; owned local credential files/directory removed, active encrypted App key retained. |
| Documentation release receipt | The [bounded acceptance ref](https://api.github.com/repos/abdulhameed-developer/filecompresser/git/ref/tags/verification/2026-12-04-cms-clock-auto-noop) is created only after the protected documentation merge, its own CI/public-source checks and independent source recovery pass. Until that ref exists, documentation-release acceptance remains pending. It does not convert untested changed-content scenarios into passes. |

The earlier eleven-record production batch and B/C isolation remain historical manual/CI-reconciliation evidence, not fresh changed-content automatic proof. The new automatic no-op independently verifies the unchanged B/C/state identities without resetting them. Source/evidence archives remain preserved. Update this register only from retained exact identities and actual outcomes; stop by 18:00 Karachi and hand over incomplete gates rather than claim completion.

## Preserved recovery evidence

The protected source checkpoint `protected-main-20261204T103331Z-527246ce73ad.bundle` is 25,822,699 bytes, SHA-256 `8eb3d3def8f8adbd23e2bbc8192a5f9e9da1ebfd01ceeba37c1e6de735249119`. An independent empty mirror restore, full Git object check and exact ref inventory passed. Earlier archives remain unchanged.

The automatic-event checkpoint `automatic-noop-evidence-20261204T113227Z.zip` is 934,604 bytes, SHA-256 `47708534cfc754b6eedbbe72d29348cac37027b3e602e0e1e57d5d21031b8a63`. Its 85 files include the actual provider/GitHub chain, original failures and cleanup evidence. ZIP integrity, every manifest hash and a bounded credential-pattern scan passed. Installed dependencies and setup credentials are excluded. This checkpoint precedes the final documentation release; its later CI/deployment/recovery identities belong to the bounded acceptance receipt and final dated local recovery manifest. Both archives are retained in the sibling `recovery-cms-scheduler-20261204` directory.
