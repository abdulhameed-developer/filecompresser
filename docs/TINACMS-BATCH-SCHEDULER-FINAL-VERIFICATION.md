# TinaCMS batch scheduler — final verification register

Updated 4 December 2026, 13:33 Asia/Karachi. **IN PROGRESS:** native GitHub scheduling has not created a run. The fallback source is implemented and locally checked, but no hosted automatic publication is claimed. This report covers the trigger only. The existing CMS editor and publishing engine are not being redesigned.

## Verified starting point

| Item | Exact observation |
| --- | --- |
| Production/default source | Protected `main`, `eef6f9fd5d98403ccd7a005c9aa24b83bc56f894`; public, active, non-fork repository. |
| Publisher workflow | Active workflow `439283620`, `.github/workflows/cms-publishing.yml`, present on default Main. Both CMS batch flags are true. |
| Native cadence | `17 1,3,5,7,9,11,13,15,17,19,21,23 * * *` UTC = even hours at **:17 Asia/Karachi**, UTC+05 without DST. |
| Actual native event | **NOT VERIFIED / zero runs:** fresh 13:33 readback finds both publisher and repository-wide `event=schedule` counts 0. Manual `47292390093` succeeds at exact Main but is not automatic proof. No queued/running publisher exists. |
| Re-enable observation | Workflow active with last state update 12:49:09 Karachi. The fresh 13:33 capture precedes the next intended 14:17 slot; it cannot establish failure of a post-re-enable slot. Thirteen earlier nominal slots have no schedule run. |
| Eligibility | Expected cron editor/current owner is visible with admin access. Actions are enabled. Recent activity and active state rule out the 60-day inactivity-disable condition. Internal schedule-actor binding and dropped/pending provider events are not exposed by these APIs. |
| Queue/conditions | No running/queued publisher. Conditions permit a schedule on Main; single flight remains `filecompresser-cms-production-publisher`, `cancel-in-progress=false`. These govern a created run and do not explain zero trigger records. |

GitHub documents UTC defaults, optional timezone support, possible delays/dropped scheduled jobs, default-branch requirements and actor rules. Those documented possibilities are not this repository's established root cause. See [schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) and [scheduled-workflow troubleshooting](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows#scheduled-workflow-stopped-running).

Standard hosted runners for public repositories are free under the [current billing guidance](https://docs.github.com/en/billing/concepts/product-billing/github-actions). Both authenticated account billing APIs returned 404; account-specific budget/payment limits therefore remain **unknown**, rather than proved absent. Successful manual and CI-completion runs show no general runner block in those observations.

The [resolved 4 December Actions incident](https://www.githubstatus.com/incidents/v78mpshn6902) spans 01:00–02:30 UTC and overlaps one historical 01:17 slot. It does not explain every missing slot and is not an attributed root cause. Current provider status was operational with no unresolved incident. The owner-approved [Actions Community question](https://github.com/orgs/community/discussions/214729) remains separate from a provider resolution.

Read-only evidence: primary checkout `latest/.qa-results/scheduler-final-20261204/native/summary.json`, its raw REST responses and `official-sources.json`, observed at `2026-12-04T08:08:40.237895Z`. Fresh readback is retained in the scheduler worktree at `.qa-results/scheduler-final-20261204/native-refresh-1332/summary.json` and raw responses. No application step can inspect an undelivered schedule event. At that capture both **14:17 and 16:17 Karachi remain future**; no failure is assigned to them.

## Implemented narrow fallback — activation and hosted proof pending

```text
Cloudflare Cron → filecompresser-cms-clock Worker
→ per-slot Durable Object dispatch ledger
→ short-lived repository-only GitHub App token
→ existing publisher workflow_dispatch on protected Main
→ existing content detection / validation / protected PR / CI
→ existing production deployment and B-only acknowledgement
```

The Worker is a clock adapter. Its Durable Object records dispatch decisions, not content or publication watermarks; it is not another publishing queue. A separate App with Actions-write access limited to this repository is the intended dispatcher identity; its owner authorization and installation readback are still pending. The existing publishing App and its protected-merge responsibilities stay unchanged. Private key storage is encrypted; generated tokens are short-lived. Installation, permissions, key storage and deployed identities require actual owner authorization and readback before activation. GitHub owner email Confirm Access and explicit App/Cloudflare permission approval remain pending. The exact account-scoped Cloudflare Worker Editor token is prepared but **not created**; its proposed expiry is today at 18:00 Karachi. A review screen is not authorization or an active credential.

The candidate uses the same two-hour cadence. The adapter supplies the provider's captured `scheduled_time`; the existing publisher accepts this automatic slot only from the authenticated dedicated App and reuses the existing two-hour guard. Ordinary owner manual checks retain their current behavior. No raw dispatch response is called a completed check or a publication. The adapter verifies trusted App login/numeric sender identity, rejects wrong/future/stale slots and automated reruns/seed attempts, and validates before minting existing publisher credentials; runtime repeats it before publishing effects. Human manual checks remain untimed.

The candidate Worker returns 404 for HTTP requests, with `workers.dev` and preview URLs disabled in source. A clock-only bootstrap Worker was created at 08:19:35 UTC; it has no Cron or secrets at this checkpoint. Fresh 13:41 Karachi readback confirms production URL off, preview URLs off, no custom domains/routes, no Cron, no secrets and no bindings; the external URL returns HTTP 404. This verifies the inactive bootstrap boundary, not a fallback source release or automatic scheduler activation. Requests use a fixed GitHub origin, manual redirect handling, seven-second request bounds, 16 KiB response bounds and sanitized slot/outcome/run-ID/status logs. The dispatch reservation is persisted before the API write; a failed or uncertain slot is not resent. Tokens are revoked in a finalizer; unconfirmed revocation remains an explicit outcome and relies on provider expiry as a fallback. No public publishing endpoint, file-upload service, extra content queue, branch-protection bypass, force push or successful-watermark shortcut is introduced. CMS Save, validation, draft rules, normal application releases and Cloudflare site/security settings remain outside this change.

## Automatic acceptance gates

| Gate | Current status / required evidence |
| --- | --- |
| App/Worker owner authorization | **NOT YET VERIFIED:** exact approved permissions, repository installation and identities must be recorded. |
| Source implementation and focused regression gates | **PASSED LOCAL, CANDIDATE SCOPE:** 82/82 focused adapter/publisher cases; private Worker 16/16, including actual workerd/SQLite concurrency and restart persistence; Worker dependency audit 0; Wrangler 4.171.0 dry-run. Root lint has 0 warnings and type checking passes. Existing CMS 1,955-test result is not relabeled as a new whole-suite pass; that separate final-source suite remains pending. |
| Hosted clock deployment | **BOOTSTRAP BOUNDARY PASSED, FALLBACK NOT YET TESTED:** the inactive bootstrap has HTTP 404, production/preview URLs off and no domains/routes/Cron/secrets/bindings. Exact final fallback Worker version/config, cron and encrypted-secret presence still require deployment and readback. |
| Actual automatic trigger | **NOT YET TESTED:** retain a real Cloudflare scheduled event and matching authenticated GitHub run at the exact intended source/slot. Manual dispatch is not this gate. |
| Automatic no-change check | **NOT YET TESTED:** real automatic run reports `NO_CHANGES`, without PR, application commit, site build/deployment or successful-watermark update. |
| Automatic changed-content batch | **NOT YET TESTED:** one captured source, normal protected PR/CI/merge, exact production deployment/content and B-only acknowledgement. |
| Duplicate/native overlap | **NOT YET TESTED:** native and fallback triggers for the same slot cannot create two successful publishing operations; later Saves remain pending. |
| Recovery/observability | **NOT YET TESTED:** retain dispatch/run/slot/outcome evidence; uncertainty must not manufacture a successful run or publication. |

Prior manually verified content source B `7f5b1787c453095d1c2f3b0b91256b98535d8557`, later draft-only C `18b9a74d144517f0a08b714505ad610c89b2b2a7`, and acknowledged state `1f51f184d36dadf0793781123ef2468ee847c127` are recovery context only. Their earlier protected publication and no-op passed; they are **not new automatic-trigger proof**. No authoring/state ref is reset to repeat those tests.

## Release and operating boundary

The candidate source is isolated on `feat/cms-cron-fallback-20261204` from verified Main above. Exact final commit, PR, fresh CI/preview, normal merge, deployed Worker version, automatic run and final production/source identities remain **pending**. The CI addition runs the separate private-Worker check before existing source/security/application gates; it does not deploy the Worker. Root must replace those statuses only after actual evidence. Bootstrap proof is retained in `.qa-results/scheduler-final-20261204/authorization/{worker-domains-readback.txt,worker-domains-readback.png,worker-inactive-settings.txt}` and `baseline/worker-url-response.txt`. Preserve existing source/evidence recovery and use the normal protected release path; do not activate unverified code merely to reach the 18:00 session cutoff.
