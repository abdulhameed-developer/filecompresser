# Private CMS publishing clock

This Worker supplies an independent clock for the existing protected CMS publishing workflow. It does not read or publish content, merge PRs, change the publishing watermark, or deploy the site. GitHub remains responsible for content validation, single-flight batching, protected merges, and deployment verification.

## Configuration and activation

- Worker: `filecompresser-cms-clock`.
- Cron: `17 1,3,5,7,9,11,13,15,17,19,21,23 * * *` in UTC; even Karachi hours at minute 17.
- `CMS_CRON_ENABLED`: checked in as `false`. Set to `true` only after the reviewed GitHub adapter and exact App actor allowlist are on protected `main` and all deployment gates pass. Keep this value in the deployment configuration; a later deploy using the checked-in `false` intentionally disables the clock again.
- `CMS_CRON_APP_ID`: the numeric ID of the separate repository-only clock App.
- `CMS_CRON_INSTALLATION_ID`: its installation ID.
- `CMS_CRON_REPOSITORY_ID`: exactly `1402802401`.
- `CMS_CRON_PRIVATE_KEY`: encrypted Worker secret containing a PKCS8 PEM key (`BEGIN PRIVATE KEY`). GitHub downloads PKCS1 keys; convert locally without printing or committing the key, then store only in Cloudflare's encrypted secret storage.

The separate clock App needs **Actions: write**, with GitHub's mandatory metadata read permission, installed only on `abdulhameed-developer/filecompresser`. It receives no contents, PR, checks, administration, or deployment permission. The existing publishing App is unchanged. Runtime installation tokens request exactly this repository ID and Actions write, and are revoked after use. A lost mint response cannot be revoked because the token is unknown; GitHub's normal short-lived installation-token expiry remains the fallback. JWTs use WebCrypto RSA signing, a 30-second clock allowance and a four-minute forward expiry.

There is no public dispatch endpoint: HTTP always returns 404, with no routes, workers.dev URL, or preview URL. The sole internal SQLite-backed Durable Object stores trigger decisions, not content. Do not add a public testing endpoint or reuse the publishing App's broader credentials.

## Delivery, deduplication and uncertain results

The authenticated provider's `controller.scheduledTime` must be an integer timestamp within an odd UTC hour's `:17` minute and must not be in the future. Cloudflare can include late seconds or milliseconds: the first real event reported `2026-12-04T09:17:55.900Z`. The Worker normalizes that valid minute to `2026-12-04T09:17:00.000Z` **before** freshness validation, durable deduplication and dispatch. The canonical slot, not merely the later raw timestamp, must be less than two hours old; late seconds cannot revive an expired slot. Different timestamps within the same valid minute share one durable key. Other minutes, hours, cron expressions and future raw timestamps remain rejected. The fixed destination is workflow `439283620`, `main`, with `operation=check` and only the canonical ISO `scheduled_time`. API version `2026-03-10` normally returns a 200 run receipt. A 204 or malformed 200 is retained as accepted but unconfirmed; it is never retried automatically.

A single named Durable Object serializes calls and persists the slot reservation **before** provider writes. The SQLite primary key prevents duplicate dispatches after concurrent events, object eviction or runtime restart. An ambiguous transport result, interrupted reservation, rejection, or unknown receipt does not cause another write for the same slot. The next slot remains available. Rows expire after 30 days, while the two-hour input bound prevents an expired slot from being replayed. Each provider request has a seven-second timeout, a 16 KiB response limit, no redirects, and no automatic retries. Cron retries are disabled explicitly.

Logs contain only the canonical slot, outcome, HTTP status and optional run ID. Raw provider bodies, filenames, content, keys, JWTs and installation tokens are never logged. `DISPATCH_ACCEPTED` establishes a workflow run receipt, **not** a successful publishing batch or deployment. Check the GitHub run and its retained publishing artifact before claiming publication.

To disable, set `CMS_CRON_ENABLED=false` and verify the next invocation reports `DISABLED`. Do not delete the Durable Object ledger to retry an uncertain slot. Inspect GitHub's existing runs and wait for the next normal slot instead. Cloudflare Cron changes can take up to 15 minutes to propagate, and provider delivery remains separate from local tests.

## Verification

From this directory, run `npm ci` and `npm run check`. Tooling is private and exact-pinned: Wrangler 4.171.0 and its own matching Miniflare 5.20261201.0-beta, used only for tests/builds; the deployed Worker has no npm runtime dependencies. The Node suite independently verifies JWT signatures, exact scopes/endpoints, receipt handling, uncertainty, revocation and validation. Real workerd/Miniflare scheduled tests exercise SQLite persistence, concurrent deduplication, restart, unknown reservations, bounded retention, next-slot availability and HTTP 404. They mock only outbound GitHub responses and never dispatch real workflows.

`npm run dry-run` builds locally without publication. CI runs these checks inside the existing required `check` job. A deployment and a real Cloudflare scheduled invocation must still be verified separately, including the exact GitHub App actor, source `main`, publishing artifact, unchanged watermark on a no-op, and absence of a production deployment when no public source changed.

Official references: [Cloudflare Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [SQLite storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), [GitHub installation tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app), and [workflow dispatch receipts](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event).
