# TinaCMS batch scheduler — verification register

Updated 4 December 2026 after the 14:17 Asia/Karachi event. **IN PROGRESS:** the application adapter is published and the Cloudflare timer delivered a real event, but our first hosted clock invocation failed an unsupported timestamp assumption. No automatic publication is claimed. This is a trigger-only correction; the CMS editor and publishing engine are outside its scope.

## Verified application release

| Item | Exact evidence |
| --- | --- |
| Protected PR 19 | Expected candidate `5f41ef2451fc593d1ebfeecd1d2ae69084b344aa`, passing CI `47299338852`, no unresolved threads and unchanged protection; normally merged as`8e7b415ac2bfcb2535012e21ec6d1cc494e67ee4`. |
| Application/workflow production | Main-push CI `47303112609` and official Cloudflare App check passed at exact Main`8e7b415`; site deployment`a9230cc9-ba1b-417e-a8bd-da680af653a0`. Stable public`/release.json ` returns HTTP 200 at that source. |
| Source/content parity | Publication artifact `15824554477`, verified archive SHA-256`f89383c87f484e2e3cb8203910269894f535081c4ec5a0d2af5f5a59548195b9`, passes 29 records, 28 served views, 27 canonicals, source stability, exact committed content and final identity. This is an application release, not a content batch. |
| Local source gates | Final candidate root suite 1,979/104 files; focused adapter/publisher 82/82; private Worker 16/16 with actual workerd/SQLite concurrency/restart; private Worker dependency audit 0, Wrangler 4.171.0 dry-run, lint/types and pinned actionlint pass. These older results do not certify the forthcoming provider-time correction. |

Source-bound raw proof remains in the earlier scheduler worktree at `.qa-results/scheduler-final-20261204/release-main/`. The separate GitHub deployment receipt`8281431708` still said in_progress at the 14:10 checkpoint; it was not reported as success. The official Cloudflare check, exact public identity and full static publication artifact passed independently.

## Native GitHub timer — separate unresolved boundary

Active workflow `439283620`,`.github/workflows/cms-publishing.yml `, exists on protected default Main. Both batch flags are true. UTC cron`17 1,3,5,7,9,11,13,15,17,19,21,23 * * *` means even hours at **:17 Asia/Karachi** (UTC+05, no DST). Owner/admin access, Actions enablement, recent activity and the job condition were checked. Zero publisher/repository`event=schedule ` runs were found at the 13:33 capture; manual success is not native timer proof.

The workflow was re-enabled at 12:49 Karachi. Fresh API readback at 15:04 Karachi still finds zero genuine `schedule` events, after the 14:17 slot plus its 30-minute allowance. Observation was interrupted after the 14:21 capture; the later API readback, rather than uninterrupted monitoring, establishes that no run had appeared by 15:04. The 16:17 opportunity remains later. Internal cron registration, pending/dropped events and actual actor binding are not exposed by the inspected APIs. Account billing endpoints returned 404, leaving account-level limits unknown. Standard public runners are free under [GitHub billing guidance](https://docs.github.com/en/billing/concepts/product-billing/github-actions); this is not proof that every account limit is absent.

GitHub documents delayed/dropped schedule events and actor/default-branch rules in [schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) and [troubleshooting](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows#scheduled-workflow-stopped-running). The [resolved Actions incident](https://www.githubstatus.com/incidents/v78mpshn6902), 01:00–02:30 UTC, overlaps one historical slot and is not an attributed root cause. [Community discussion 214729](https://github.com/orgs/community/discussions/214729) has one non-employee user's diagnostic suggestions, not a staff diagnosis or accepted resolution.

Native evidence: primary `latest/.qa-results/scheduler-final-20261204/native/`, plus earlier scheduler-worktree`native-refresh-1332/` and`community-response-check/`. No repeated toggling or invented provider explanation is used.

## Authorized private clock and controlled preflight

```text
Cloudflare Cron → private filecompresser-cms-clock Worker
→ durable per-slot dispatch reservation
→ dedicated repository-only App → existing Main workflow_dispatch
→ existing validation / protected PR / CI / production / B-only acknowledgement
```

The owner approved the exact scopes. Clock App **6055393**, installation **188944472**, bot identity **364761530**, has Actions-write and Metadata-read only on `abdulhameed-developer/filecompresser`. It cannot change branch protection. The original publisher App remains separate. Its unused first setup key was deleted and only the configured key beginning `AKKL` remained at readback. No key/token value is recorded here.

The Individual Worker Editor credential restricted to `filecompresser-cms-clock` was approved for this operation with today's 18:00 Karachi expiry. The clock uses encrypted private-key storage and short-lived installation tokens, and revokes tokens after use. Temporary local setup credentials remain restricted and will be removed after verification; credential cleanup is not yet claimed. No secret is copied into the report, source or evidence.

The Worker has no public publishing endpoint: HTTP 404, production/preview URLs disabled, no custom site routes. Its Durable Object is a dispatch ledger, not another content queue or publication watermark. Requests use a fixed GitHub origin, no credential-bearing redirects, seven-second timeouts and 16 KiB body bounds; logs contain only slot/outcome/run-ID/status. Reservations persist before a dispatch; uncertain/failed same-slot attempts are not automatically resent.

**Controlled preflight passed, not a Cloudflare timer test:** local use of the approved App produced GitHub run `47304110648`, accepted 200, token revocation 204. Exact artifact`15825472475` reports`NO_CHANGES ` with authenticated identity. Main, authoringC`18b9a74d144517f0a08b714505ad610c89b2b2a7` and successful watermark were unchanged. This tests App/adapter integration; it does not prove hosted Cron dispatch.

## Actual 14:17 Cloudflare event — failed safely, application correction required

The verified uploaded Worker bundle SHA-256 is `98f2bf41f6ae99528324e79e73b6013424130f1b677d343d8810ebd9124b28f6`. The 14:14 enabled version is`47fef6d8-8bcd-4373-af77-c8674a6bbec6`, deployment`b60e159f-eed7-4535-94ce-a62a5262bd59`. Source-parity/config readback verifies that bundle, the two-hour cron, encrypted secret binding and disabled public/preview URLs.

**Cloudflare delivered the actual 14:17 event.** The observed controller time was `09:17:55.900UTC`; the tail event records `09:17:55.000UTC`. Our guard incorrectly required seconds/milliseconds to be zero rather than accepting the provider's captured time within the scheduled minute. It returned `INVALID_SCHEDULE_SLOT` before any dispatch, Durable Object reservation or publication write. This failure is our timestamp-validation defect, **not a Cloudflare event-delivery failure**.

The failed invocation is retained unchanged in earlier-worktree `release/clock-tail-first-slot.log`. The old defective clock was deployed disabled while the provider-time correction receives private tests and a fresh protected PR. That disabled old-source version is `fbd7637b-abb2-407f-91de-bf654ad91dd8`; final settings/source readback must accompany reactivation. Do not reuse the failed 14:17 event as a successful automatic check or bypass the preserved slot guard.

## Remaining gates

| Gate | Current result |
| --- | --- |
| Scoped App authorization/integration | **PASSED** in the named controlled preflight; existing publisher/protection preserved. |
| Hosted clock deployment/source parity | **PASSED for the named first release**; it contains the timestamp defect. Disabled correction/reactivation require new exact identities. |
| Real provider event delivery | **PASSED Cloudflare 14:17 delivery / FAILED handler:** timestamp guard rejects before effects. Native GitHub delivery remains separately unverified. |
| Provider-time repair | **IN PROGRESS / NOT YET VERIFIED:** new branch `fix/cms-clock-provider-time-20261204` from`8e7b415`; worker tests, exact new CI/PR/merge/source parity and hosted retest still required. |
| Real automatic GitHub check/no-op | **NOT PASSED:** no GitHub dispatch came from that failed Cloudflare event. Local App preflight is not substituted. |
| Automatic changed-content batch / B-only acknowledgement | **NOT YET TESTED:** editorial test approval remains pending; no normal public record was edited to manufacture evidence. Both owned QA drafts remain unpublished/archived and the protected owner PNG draft stays untouched. |
| Same-slot overlap/recovery | Existing controlled tests pass in their source scope; genuine native/fallback overlap is **NOT YET TESTED**. A failed/uncertain slot must not cause duplicate publication or a false watermark. |

Prior manually verified B `7f5b1787c453095d1c2f3b0b91256b98535d8557`, later draft-only C`18b9a74d144517f0a08b714505ad610c89b2b2a7`, and state`1f51f184d36dadf0793781123ef2468ee847c127` are recovery context only, not new automatic proof. No authoring/state ref is reset. Source/evidence archives remain preserved. All future updates require exact commit/CI/Worker/event/run/publication evidence; stop by 18:00 Karachi and hand over unresolved acceptance instead of claiming completion.

Local dependency note: the interrupted fresh root install is preserved in the ignored QA directory. Root checks reuse the prior verified dependency tree only after byte-identical root manifest/lock comparison. The protected GitHub CI must perform a fresh clean installation for this exact candidate. No dependency pins changed.
