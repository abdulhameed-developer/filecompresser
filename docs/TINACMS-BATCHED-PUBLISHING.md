# TinaCMS batched publishing

Operating and review guide, 4 December 2026.

## Automatic trigger checkpoint — 4 December 2026

**AUTO_NOOP_PASSED:** the real 16:17 Karachi Cloudflare event dispatched [run `47323937282`](https://github.com/abdulhameed-developer/filecompresser/actions/runs/47323937282), which completed successfully with `NO_CHANGES`. The retained event/run/artifact chain verifies the exact App, protected Main and canonical two-hour slot. The only delta was an unpublished QA draft: no publishing PR, application commit, Main CI, production build or successful-watermark advance occurred. Save still stores content immediately on Content Review; the clock invokes only the existing validated `operation: check` path.

Native GitHub `schedule` delivery remains separately unverified: the 14:17 opportunity had no run after its allowance, and the 16:17 opportunity is still observed through 16:47. The fallback run's event is `workflow_dispatch`; it must not be called a native schedule success. The original Cloudflare 14:17 event arrived but exposed our timestamp assumption; [PR 20](https://github.com/abdulhameed-developer/filecompresser/pull/20) repaired it through protected Main `527246ce73ad54809d6b54a80c5b91a1ecd179e4`, with passing exact-source CI/production checks. The private clock retains its encrypted App key, no public endpoint and existing single-flight/publication safeguards. Temporary setup credentials were removed after verification.

**A fresh automatic changed-content release and actual native/fallback overlap remain NOT TESTED.** Controlled content-edit approval is pending; earlier real consolidated batches and B-only acknowledgement remain valid historical engine evidence, not new automatic proof. The [scheduler verification register](TINACMS-BATCH-SCHEDULER-FINAL-VERIFICATION.md) records exact event/run/artifact identities, failures, connection limitations, cleanup and remaining gates. This checkpoint supersedes the older timer observations below without changing their Save/batch/watermark evidence.

**Active operating configuration, 3 December 2026:** `CMS_BATCH_ENABLED=true` and `CMS_BATCH_AUTOMERGE_ENABLED=true`. Save retains content immediately on `content-review`; the separate publisher prepares one protected batch and uses the normal merge process after strict CI passes. Both the supervised four-record batch and the later automatically merged article batch reached production and acknowledged only their captured source. An actual newer draft-only Save produced `NO_CHANGES`, with no PR, build, commit or watermark advance. Full identities and limitations are in the [acceptance ledger](TINACMS-BATCHED-PUBLISHING-ACCEPTANCE-20261203.md).

**Timer verification boundary, 4 December:** the intended two-hour cron is present, but nine elapsed slots after PR 14 still produced zero actual GitHub `schedule` events. The workflow, repository, default branch and owner permissions were checked; no inactive-owner explanation was found. Internal schedule-actor mapping is not exposed by the API. Manual and CI-completion results must not be called scheduled delivery. The exact cause remains unresolved. The hosted Actions schedule filter also shows zero runs. The owner-approved [official Actions Community question](https://github.com/orgs/community/discussions/214729) was posted and was unanswered at creation; this is a public support discussion, not a resolved ticket. The account did not include technical support; no plan purchase, misrouted support request or security change was made. Do not toggle controls or mark a timer pass without evidence.

Cloudflare skips individual `content-review` Saves and the state/batch branches; existing allowlisted feature previews and production `main` are preserved. The three original preview includes, production `main` and automatic production deployment remain unchanged. The implementation and operating-guidance review branches were separately included behind existing Access protection. Individual saves create skipped provider history records, not full builds. DNS, domains, Access, security headers, existing secrets, RUM and advertising settings were not changed.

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

## Phase 6 Save and publication boundaries

PRs 14 and 15 were normal protected application releases; PR 15 has exact production and hosted Save proof. PR 16 is the separately merged cold image-preview correction, with its passing hosted cold-preview sequence and exact production-provider/source proof recorded above. These application releases do not acknowledge a CMS batch automatically.

The after-Save image-preview correction is display-only: a canonical authoring image must resolve to its verified review media for the editor without copying draft assets into production. It does not change batching eligibility, stored paths or successful-watermark rules. The final compiled cold sequence passes on `c63115b`; the equivalent hosted production-editor sequence also passes with exact Git readback, clean form and a decoded 480×320 image.

The owned description/image saves and four purposeful published-record edits on 3 December were independently read back from Git. Cloudflare showed each individual Save as skipped, without a build. Owner/team edits on 4 December were preserved in the captured batch; later Saves remain on the authoring branch and must also be preserved. The exact captured source must be re-read before a check; do not publish a stale assumed authoring head or reset it to main.

Fresh Phase 6 manual check `47283856126` captures source B `7f5b1787c453095d1c2f3b0b91256b98535d8557` in one protected PR 17, candidate `b6e5d15672ba6aa75f630dd7cbb3f46e47caaee0`, covering eleven public records and excluding two unpublished QA posts/six unused uploads. Candidate CI `47284093602` passes; the App normally merges as `aa664ade46a64d81bbb8b01c354e26d6e1d52f90`. Main CI `47284707937`, Cloudflare `68143b43-f2d8-4f01-9528-7f42ca7d92a3`, stable exact public identity and all 28 served views/27 canonicals pass. Later archive-only C `18b9a74` is retained separately; overlap run `47284298633` reuses the same PR/B. Actual acknowledgement `47285359870` records PUBLISHED and advances generation 3/watermark B only, never C. Fresh check `47285722449` sees C but returns NO_CHANGES with no eligible paths/PR/application CI/commit/deployment/watermark update; all three remote heads and the provider check stay exactly unchanged.

Manual draft-only run `47095226222` completed **NO_CHANGES**, with no publishing PR, application commit, hosting build or successful-watermark advance. This is valid no-op evidence; it does not verify GitHub's cron delivery. The earlier supervised and automatically merged production batches remain documented in the separate acceptance ledger.

## Historical initial audit baseline, before activation

| Item | Observed identity or state |
| --- | --- |
| Production `main` | `1dd45037143eab6aebfa6691446d8fb7b725868e` |
| Starting authoring `content-review` | `7b2defdc011e1ce0d94bf14c46c8bbf3104f4b76` |
| Captured four-Save acceptance source B | `cee0b013bbfbcd3562967e1f840e57f50ccca3b2` — saved, not yet published |
| Implementation branch | `feat/tina-batched-publishing-20261202` |
| Initial inactive checkpoint | `2bae71363429bd0ff084695ce4f80db94b28c5d7` |
| Publisher activation | Disabled; `CMS_BATCH_ENABLED` unset |
| Authoring preview exclusion | Applied/read back; all four hosted Saves recorded as skipped with no deployment available |
| Hosted batching tests A–H | Not yet certified |

The actual authoring difference between the production baseline and `7b2defd` is formatting in `content/tools/png-compressor.json`. The trusted source dry run found equal JSON values, identical candidate/main trees, and identical public fingerprints. Existing semantic validation passed 29 records, five published posts and 66 references. Its result is **`NO_CHANGES`**: do not create a publishing branch, PR, production build or successful-watermark update for this Save.

The original 2 December cutoff report and recovery evidence remain preserved under `latest/.qa-results/cms-batch-20261202/`. Later verification and release identities must be recorded separately; an earlier build or test count is not proof for a new commit.

Hosted Save/reload and independent Git readbacks retained two article edits, a homepage step and PNG SEO metadata. Their commits are `f6b1927`, `6253fb2`, `2ae480f` and B `cee0b013`. Native Cloudflare history shows four skipped records, no completed/queued build from those saves, and production still on D. Source validation found exactly four eligible records, 29 valid records and 66 references. This establishes immediate Save and the removed per-Save build behavior; it does not establish consolidated publication until that batch is genuinely deployed.

## What caused the repeated builds

The audited path is:

```text
TinaCMS Save → Git commit on content-review
             → Cloudflare custom preview include rule
             → a full protected PREVIEW build
```

Production is a separate path: a protected PR merges into `main`, and Cloudflare builds the production branch. The repeated per-Save builds observed in this audit are previews, not automatic production merges. GitHub's existing CI runs for PRs targeting `main` and pushes to `main`. IndexNow runs after verified publication; it is not the CMS publisher.

The applied narrow hosting change excludes **only `content-review`** from automatic preview builds while preserving legitimate protected release/feature previews. Dedicated publisher state and batch branches are also outside the preview includes. No production branch, DNS, domain, Access policy, header, existing environment secret, advertising decision or analytics configuration was changed by this implementation.

## Save and publish are separate operations

**Save** immediately retains a Git-backed change on `content-review`; it does not wait for the next publishing window. A successful Save means the edit is stored, not that it is live. The publisher uses this path:

```text
Immediate authoring Save on content-review
→ scheduled or explicit manual check captures main and exact authoring B
→ deterministic public eligibility and existing content/media validation
→ one retained batch branch and protected publishing PR
→ existing strict GitHub CI
→ normal expected-head merge into main
→ Cloudflare production build
→ authenticated main CI, public content and production-provider proof
→ successful watermark acknowledges B only
```

A later Save creates C. It is not imported into B or acknowledged by B's deployment. It remains pending for a later eligible check. A CI-completion event reconciles the already captured batch; it cannot capture C as new work outside a scheduled/manual check.

The ordinary application release workflow stays independent. Application PRs still use the current protected main and normal Cloudflare production deployment; they do not wait for the CMS timer.

## Schedule and manual checks

The published `.github/workflows/cms-publishing.yml` uses:

```yaml
schedule:
  - cron: '17 1,3,5,7,9,11,13,15,17,19,21,23 * * *'
```

This explicit UTC schedule is **00:17, 02:17, …, 22:17 Asia/Karachi**, with UTC+05 applied across the date boundary. It is equivalent to the earlier `17 1-23/2 * * *`; the explicit spelling change is not a proven scheduler fix. The minute offset avoids deliberately adding load at the top of each hour. The workflow uses explicit UTC compatible with the repository's pinned workflow checks.

This is a two-hour cadence, not an exact wall-clock guarantee. GitHub may delay or drop scheduled events under load; public-repository schedules may be disabled after 60 days of inactivity. Scheduled workflows execute from the default branch. Review run history if a window is missed.

The owner can open **GitHub → Actions → Batched CMS publishing → Run workflow**, select `main`, and use **operation: `check`** for an urgent check. This performs the same eligibility, validation, concurrency, CI and production-proof gates. Tina Save never invokes that manual path. **`seed` is initialization, not a shortcut for publishing or recovery.** The verified baseline was seeded once by run `47056568401`; do not repeat it or seed an unpublished authoring head.

## Branch and module responsibilities

| Branch | Responsibility |
| --- | --- |
| `main` | Protected application source and successful content releases; Cloudflare production branch. |
| `content-review` | Immediate TinaCMS authoring; may contain unfinished drafts and later saves. Never reset it to production merely to synchronize code. |
| `cms-publish/<24-character batch prefix>` | One captured public editorial overlay and one normal publishing PR. A full batch digest distinguishes the exact intent. |
| `cms-publishing-state` | Durable append-only state and decision records, separate from application source and deployment. Never merge this branch into main. |

| File | Responsibility |
| --- | --- |
| `scripts/cms-batch/core.mjs` | Public manifest fingerprint, captured batch identity, one in-flight snapshot and successful B-only acknowledgement. |
| `scripts/cms-batch/source.mjs` | Bounded trusted-main editorial overlay, field conflict detection, draft/media isolation, existing semantic validation and deterministic public comparison. |
| `scripts/cms-batch/store.mjs` | Versioned durable Git state with compare-and-swap updates and retained decision history. |
| `scripts/cms-batch/github.mjs` | Exact blob/tree candidate, idempotent branch/PR discovery, authenticated required CI, guarded normal merge and safe behind-main update. |
| `scripts/cms-batch/publisher.mjs` | One bounded publishing transition and durable intent before each external publication step. |
| `scripts/cms-batch/proof.mjs` | Exact PR/merge/check/provider/content predicates; a preview cannot satisfy production proof. |
| `scripts/cms-batch/publication.mjs` | Authenticated bounded retrieval of main CI, its publication artifact, production provider check and exact published editorial blobs. |
| `scripts/cms-batch/run.mjs` | Trusted-main runtime, restricted API requests, explicit verified initialization and workflow decision logs. |
| `.github/workflows/cms-publishing.yml` | Two-hour/manual entry, CI-completion reconciliation, shared concurrency and short-lived App authentication. |

## Eligibility and draft safety

The detector pins the successful authoring watermark W, current authoring B and current production main as full immutable Git revisions. It requires W to remain an ancestor of B. It reads only allowlisted collection JSON and bounded regular raster uploads; authoring JavaScript, workflows, executable files, symlinks and arbitrary public files cannot enter the batch.

The candidate uses trusted main's application code. It overlays the W→B editorial changes rather than merging the entire authoring branch. Independent object-field edits can be combined; conflicting values or array edits are retained on the original branches and refused for review. The existing content resource limits, editorial policy, prohibited vocabulary, graph/canonical/redirect checks and image signature/size checks remain in force.

New drafts, draft-only body edits and draft-only media stay out of the public batch. An existing published article becoming a draft publishes its visibility change while retaining the previous public text in main; newly written private draft text stays on the authoring branch. A later explicit publish transition imports the complete captured article and its required media. Referenced public assets are pinned by their actual bytes. Unused authoring uploads are not copied just because they were saved.

The candidate public projection covers selected rendered fields, SEO settings, published article/card dates, selected image hashes, sitemap dates, additions/removals and redirects. It is compared with **current main**, so an independent application release does not manufacture a content batch. Formatting-only, inactive content controls and draft-only changes produce a no-op when the actual public projection is unchanged. No-op checks create no dummy application commit or PR and do not advance the successful source watermark.

**Current boundary:** an authoring change that includes non-editorial code is rejected. A future code synchronization must be reconciled deliberately without resetting saved content or force-pushing. This adapter does not silently import or execute code from the authoring branch.

## Durable watermark, single flight and recovery

`cms-publishing-state` holds a versioned core watermark, any pending batch and the last verified publication. State updates create a child of the exact retained state head; a normal non-forced reference update rejects a concurrent sibling. A changed state cannot overwrite a newer state. There is no implicit historical seed.

The workflow shares one concurrency group, `filecompresser-cms-production-publisher`, with `cancel-in-progress: false`. State permits one in-flight batch. Retries find the existing candidate/PR; a closed or ambiguous PR is preserved for recovery instead of duplicated. Later saves wait behind the frozen batch rather than producing a queue of production PRs.

A successful watermark advances to captured B only after all of these are authenticated:

- A genuine normal two-parent PR merge with the retained source head and base.
- Required `check` from GitHub Actions App 15368 and the exact current CI workflow/head.
- The exact successful `main` push CI and its bounded publication-verification artifact.
- A successful Cloudflare production check from the expected provider/account/project; a branch preview is rejected.
- Actual custom-domain release/content verification and exact captured editorial blob/deletion evidence in the published tree.

A source Save, PR creation, green preview or Cloudflare build alone cannot advance this watermark. Search-engine notification acceptance is separate from publication and indexing.

When an application PR moves main, the publisher can plan a normal GitHub **Update branch** operation while keeping B frozen. It stores the update intent before one guarded request. Readback must prove the old head remains a parent, the incorporated base belongs to protected main history, every captured B blob is unchanged, and every other file matches that main tree. Fresh CI is required for the new head. An unknown asynchronous result is checked read-only on retry; it is not blindly submitted twice.

| Failure or pending state | Safe behavior |
| --- | --- |
| Invalid source/content/media | `VALIDATION_FAILED`; no production candidate is created; correct authoring content and retry the next eligible check. |
| Required PR CI pending or failed | Keep the same PR and captured B; no merge or watermark advance. |
| Main is behind/conflicting | Normal guarded branch update where provable; conflicting content stays pending for owner recovery. |
| Unknown candidate/PR/merge response | Read back the same immutable identity before another side effect; never create a duplicate just to obtain a response. |
| Unknown asynchronous branch update | Retain update intent and inspect its eventual head without a second request. A crash before the send can require explicit owner recovery. |
| Cloudflare/main publication fails or is unconfirmed | Keep successful watermark W and the same merged batch; preserve logs and inspect/retry the existing provider operation or repair through a protected PR. Do not remerge identical content to create another deployment. |
| State compare-and-swap loses a race | Stop that transition, reread retained state and reconcile; never force the reference. |

Recovery is an owner-controlled decision when a provider outcome cannot be proven. Do not delete/reseed state, mark a failed batch successful, disable checks or use a branch-protection bypass. Keep original failure evidence. No owner terminal commands are required for the normal Actions check.

## Authentication and retained protections

The owner approved repository-scoped GitHub App **6036749**, installation **188511650**, for `filecompresser` only. It has Contents and Pull requests write access and Actions, Checks and Commit statuses read access. The owner-approved App key is stored in the encrypted repository secret **`CMS_BATCH_APP_PRIVATE_KEY`**; its value is never included in source, reports, logs or state. `CMS_BATCH_APP_ID` identifies the App. Each workflow obtains a short-lived installation token through the pinned official action and revokes it at the end of the job.

The default workflow `GITHUB_TOKEN` is read-only. The App exists to let ordinary protected PR CI run using its normal event path; it is not a check writer or a protection bypass. App installation and secret configuration do not activate the publisher by themselves.

Main retains required PRs, strict required `check` from App 15368, zero required approvals under the previously approved sole-owner policy, stale voluntary approval dismissal, conversation resolution, administrator enforcement and force-push/deletion restrictions. The publisher does not modify those settings. Requests are restricted to this repository's GitHub API, responses/artifacts are bounded, and artifact redirects do not receive the installation token.

## Logs and owner verification

Once the publishing runtime is reached, each attempt writes `.qa-results/cms-publishing/check.json`, a readable Actions summary and a `cms-publishing-<run>-<attempt>` artifact retained for 90 days. Earlier checkout/installation failures remain in the Actions job logs and may have no JSON artifact; they cannot advance the publishing watermark. Records include the available UTC/Karachi times, captured authoring/main identities, changed/eligible/draft-only paths, validation, batch/PR/check/deployment identities and outcome. The recognized statuses are:

`NO_CHANGES`, `CHANGES_DETECTED`, `VALIDATION_FAILED`, `BATCH_CREATED`, `AWAITING_CHECKS`, `PUBLISHED`, `DEPLOYMENT_FAILED`, `RETRY_PENDING`.

The append-only state branch is the durable successful watermark and transition history. Expiring Actions artifacts are operational logs, not the only copy of publishing state. A `NO_CHANGES` check does not write state merely to log its occurrence; its Actions artifact/summary records the no-op.

To verify a release, open its Actions summary, follow the recorded PR and exact main CI, confirm the Cloudflare **production** identity/source, and open the changed canonical page on `filecompresser.com`. Check the expected text, links, images, metadata and draft absence. A successful Save, a preview URL, a scheduler run or an HTTP receipt alone is insufficient.

## Historical activation sequence and current release gate

The existing installation is already enabled. Steps 1–7 below retain the historical staged activation procedure; do not repeat initialization, disable a working installation or reseed its state. For subsequent releases, use fresh exact-source checks and the final acceptance requirement in step 8.

1. Run the final combined source tests, lint, types, dependency/editorial/CMS gates, production/static build and export checks on the exact review commit. Retain its CI and protected preview evidence. Final counts and identities belong to that run, not this interim guide.
2. Inspect the exact diff and normal main protection. Confirm App scope/installation, encrypted key and trusted pinned workflow. Keep `CMS_BATCH_ENABLED` unset through implementation review.
3. After the inactive implementation has passed its normal PR, production and protected-preview checks, enable checks with `CMS_BATCH_ENABLED=true` while leaving `CMS_BATCH_AUTOMERGE_ENABLED` unset. This supervised acceptance mode can prepare a protected PR but cannot merge it. Verify a successful current-main production receipt, then initialize once using explicit `seed` with the full last integrated authoring baseline and that current production CI. Baseline `1dd45037143eab6aebfa6691446d8fb7b725868e` must be an ancestor of both main and authoring; never seed an unpublished head.
4. Apply and independently read back only the narrow Cloudflare authoring preview exclusion. Preserve legitimate protected previews and all security/domain/production controls. Check batch/state branch rules cannot generate unnecessary preview builds.
5. Run the safe manual check through GitHub Actions in supervised mode. Inspect the one captured batch PR and its exact CI. The owner can perform the same normal protected merge for the first acceptance batch; no bypass is available. Reconciliation can verify that owner merge even while automatic merging is disabled.
6. Perform hosted tests A–H with clearly owned, recoverable fixtures: one Save, multiple Saves, no-op, draft isolation, later C during B, failed validation/publication, overlapping checks and ordinary application-code release. Verify Git-backed Save/reopen and actual build/deployment counts.
7. Verify one real consolidated production publication through normal protected CI/merge, downloaded provider evidence, a fresh public release marker, exact content and successful B watermark. Enable `CMS_BATCH_AUTOMERGE_ENABLED=true` only after the real safety/acceptance gates pass. Manual urgent checks use the same protections; they never erase the monotonic automatic-slot guard. Remove only owned test content through the same safe workflow and retain its history.
8. Update the progress record with exact candidate/main/CI/Cloudflare/state identities, recovery artifacts, passed/failed/not-tested outcomes and remaining limitations. Only then describe batching as operational.

The initial supervised and automatic batches passed their original production acceptance, as recorded above and in the acceptance ledger. The new Phase 6 batch has its own complete manual-publication/overlap/B-only-ack/no-op evidence above. Actual scheduled provider delivery is still separately unverified; do not substitute manual events, App setup or offline tests. A later application release may recover a pending merged batch only when its actual main ancestry, own CI/production receipt and every captured CMS blob are authenticated; the report keeps original merge M and actual published P distinct.

## References

- [GitHub schedule, timezone and scheduling limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
- [GitHub App installation tokens in Actions](https://docs.github.com/en/actions/tutorials/use-authentication-in-a-workflow/make-authenticated-api-requests).
- [GitHub workflow-token event behavior](https://docs.github.com/en/actions/concepts/security/github_token).
- [Cloudflare branch build controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/).
- [TinaCMS editor guide](TINACMS-EDITOR-GUIDE.md).
- [Persistent engineering progress](../PROJECT_OVERHAUL_PROGRESS.md).
