# TinaCMS batched publishing — design and initial checkpoint

2 December 2026. IN DEVELOPMENT; NOT ACTIVE. Production remains 1dd45037143eab6aebfa6691446d8fb7b725868e. Today's work stops by18:00 Asia/Karachi; resume only when the owner reopens the session on3December at10:00.

## Audited architecture

Tina hosted Save → immediate Git commit on content-review → Cloudflare custom preview include rule → full protected PREVIEW build. Main is the separate production branch, automatic production deployments enabled, with required PR/strict CI/admin enforcement. CI runs on main push and PRs targeting main; IndexNow runs after publication. No CMS scheduled publisher exists. Therefore current per-Save builds are preview builds, not automatic production merges. Native Cloudflare settings were inspected and cancelled without saving. The preview include list contains content-review and historical Phase4/Phase5 branches; excludes are empty. Access/security/domain/settings remain unchanged.

Main is1dd4503. Authoring head was independently read as7b2defdc011e1ce0d94bf14c46c8bbf3104f4b76: new owner edits exist and MUST NOT be reset or synchronized back to main.

## Proposed production path

Immediate Save on content-review → every-two-hour trusted detector → one frozen consolidated batch PR → existing required CI → normal expected-head merge → Cloudflare main production build → exact public source/content verification → acknowledge only captured authoring B. Later C stays pending. Normal application PRs remain independent. Exclude ONLY content-review from automatic preview builds after testing/authorization gates; retain legitimate protected feature/release previews. No Cloudflare change has been made.

Proposed cadence:17 */2 * * * with timezone Asia/Karachi (00:17,02:17,…22:17 local). Current official GitHub documentation supports IANA timezone; UTC equivalent is17 1-23/2 * * *. Schedule can be delayed/dropped and public-repository schedules can disable after60days inactivity: do not promise an exact wall-clock execution SLA. This schedule is only a proposal, not an installed workflow.

## Initial implementation

Pure scripts/cms-batch/core.mjs with6 offline regressions: pinned manifest source, candidate public digest, explicit initial baseline, one in-flight snapshot, no-op returns unchanged state, stale/tampered plan rejection, failed/unknown publication retains lock, verified B acknowledges B rather than later C. Existing public projection is reused with dates/redirects/sitemap candidates. No Git/network/deployment operations exist in this module. This is a foundation, NOT a certified eligibility resolver or working publisher.

## Required remaining implementation

1. Independently validate the public projection against every supported collection, draft/published/archive transitions, changed image bytes, redirects, SEO/site settings and alias behavior. Current synthetic draft-only tests do not prove whole-export draft safety.
2. Trusted-main adapter captures exact main and authoring SHA, checks ancestry and allowlisted editorial/asset paths, applies W→B editorial delta to current main without importing executable authoring changes, then runs existing bounded CMS/editorial/asset validation. Avoid raw authoring-branch merge or arbitrary checkout/build code.
3. Durable versioned/CAS watermark and retained failed/in-flight state, separate from IndexNow. Seed from independently verified last successful authoring/public projection, never timestamps/current unverified head. Artifacts alone expire and are insufficient durable state.
4. Shared concurrency group with cancel-in-progress false; one pending batch PR; freeze B while CI/deploy runs, defer C, reuse/reconcile pending PR without force-push, no dummy/no-change commits. Authenticate provider/run/artifact/source evidence and exact merge/production identities.
5. Secure automation authentication: current GitHub docs say GITHUB_TOKEN-created/updated PRs create approval-required CI runs. Choose an owner-authorized GitHub App or a carefully authenticated explicit workflow_dispatch design that genuinely satisfies existing strict CI. Do not store the local owner token or bypass checks.
6. Add schedule+manual check only after runtime integration/security review. No per-Save trigger and no active workflow today.
7. Implement explicit retry/recovery for failed CI/deployment and ambiguous outcomes without advancing watermark or blindly remerging an already merged batch. Coordinate ordinary application releases and verify captured B even when main moves.
8. Durable concise logs with UTC/Karachi times, source/main SHAs, paths, eligibility, batch/PR/check/deployment IDs and status NO_CHANGES/CHANGES_DETECTED/VALIDATION_FAILED/BATCH_CREATED/AWAITING_CHECKS/PUBLISHED/DEPLOYMENT_FAILED/RETRY_PENDING.
9. Run all requested hosted tests A–H safely, including real multi-Save, no-op, draft, concurrent C, failed publication, overlapping checks, normal application PR and actual production publication. None of those end-to-end batching tests passed today.

## Operating boundary until activation

Save remains immediate under the EXISTING review workflow. Per-Save Cloudflare previews are STILL enabled. No publishing watermark, scheduler, auto-merge, bot credentials or Cloudflare controls have been activated. Existing build/export/security/editorial gates and protected main are unchanged.

## Official references inspected2December2026

- [GitHub schedule/timezone and limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
- [Current GITHUB_TOKEN event and PR approval behavior](https://docs.github.com/en/actions/concepts/security/github_token).
- [Cloudflare branch deployment controls, excludes precede includes](https://developers.cloudflare.com/pages/configuration/branch-build-controls/).

Raw readonly evidence: existing latest/.qa-results/cms-batch-20261202/ (audit, branch/protection snapshots and native Cloudflare settings). No private credentials were copied.
