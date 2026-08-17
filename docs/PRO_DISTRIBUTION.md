# Underverse Pro distribution

## What this implementation does

- Keeps the existing public `@underverse-ui/underverse@2.0.23` release and its historical MIT rights untouched.
- Adds a separate `@underverse-ui/pro` package configured for restricted npm access.
- Creates Stripe Checkout subscriptions and issues HMAC-signed bearer license keys only for paid, active Pro subscriptions.
- Persists customers, subscriptions, license fingerprints, webhook receipts, audit logs, and rate-limit windows in PostgreSQL.
- Synchronizes subscription state from signed, idempotent Stripe webhooks and refreshes stale records from Stripe during verification.
- Supports per-license revocation and signing-secret rotation without storing raw license keys.
- Provides a React provider and feature gate without coupling package consumers directly to Stripe.
- Adds newly authored Pro modules for DataTable query orchestration/grouping/CSV export, UEditor collaboration/version adapters, and CalendarTimeline capacity/conflict/resource planning.
- Publishes only from a manually triggered, protected GitHub Actions environment using npm trusted publishing. No npm token is stored in the repository.

## Required owner setup

1. Confirm the `@underverse-ui` npm organization has a plan that supports private packages.
2. Confirm `@underverse-ui/pro` is available to the organization and approve its commercial license/EULA. The code currently uses the npm metadata value `UNLICENSED`; that is not a substitute for legal terms.
3. Provision PostgreSQL, configure `PRO_DATABASE_URL`, and run `npm run db:migrate:pro` before deploying the application version that uses the schema.
4. In Stripe, create a recurring Pro Price and set its ID as `STRIPE_PRO_PRICE_ID` in the deployment environment.
5. Configure the signed webhook endpoint `/api/pro/stripe/webhook` and set `STRIPE_PRO_WEBHOOK_SECRET`. The required event list is in `docs/PRO_PRODUCTION_PLAN.md`.
6. Generate separate random secrets of at least 32 characters for `PRO_LICENSE_SIGNING_SECRET` and `PRO_RATE_LIMIT_PEPPER`; keep both only in encrypted deployment secrets.
7. Configure the remaining server-only values documented in `.env.example`.
8. Perform the first publish manually from `packages/underverse-pro` with `npm publish --access restricted` and account 2FA. npm requires a package to exist before Trusted Publisher can be configured; this owner action is intentionally not automated.
9. Configure npm Trusted Publisher for GitHub owner `faker6996`, repository `underverse`, workflow file `publish-pro-package.yml`, environment `npm-pro-production`, and permission `npm publish`.
10. Protect the GitHub environment `npm-pro-production` with required reviewers.
11. Create the `@underverse-ui:pro-customers` npm team and grant it read-only package access. Run the access script with `--dry-run` first.
12. Invite each paying customer's npm user to the organization, then add that accepted member to the Pro team.

## Jenkins deployment

The Jenkins pipeline expects one **Secret file** credential with ID
`underverse_pro_env`. Its content uses the same `KEY=value` format documented
in `.env.example`; at minimum it must define:

- `PRO_DATABASE_URL`
- `PRO_LICENSE_SIGNING_SECRET`
- `PRO_PUBLIC_APP_URL`
- `PRO_RATE_LIMIT_PEPPER`
- `STRIPE_PRO_PRICE_ID`
- `STRIPE_PRO_WEBHOOK_SECRET`
- `STRIPE_SECRET_KEY`

Use a PostgreSQL hostname reachable from a Docker container. Do not use
`127.0.0.1`, `localhost`, or `::1`; use a managed database hostname, a shared
Docker-network service name, or `host.docker.internal` when PostgreSQL is
published by the deployment host.

The `ai_dev` deployment uses the private Docker network `underverse-net` and
the database service hostname `underverse-pro-postgres`. Its Jenkins database
URL therefore has the form
`postgresql://underverse_pro:<password>@underverse-pro-postgres:5432/underverse_pro`;
PostgreSQL does not publish a host or LAN port.

Each deployment validates the secret file and then runs
`scripts/migrate-pro-database.mjs` from the newly built application image. The
migration stage completes before Jenkins stops the currently healthy
container. Migrations use a PostgreSQL advisory lock and the
`pro_schema_migrations` ledger, so a repeated deploy is a no-op for migrations
that have already been applied. The same Secret file is loaded into the new
application container without printing its values to the Jenkins log.

## Billing and access lifecycle

Stripe payment and npm download access are intentionally separate controls. Stripe webhooks now update the durable runtime entitlement automatically. After a successful payment, the license endpoint returns the npm username collected by Checkout. An owner must still approve the customer and grant npm team access. When a subscription ends, revoke that user's team membership after confirming which seats/users belong to the subscription.

The repository does not automatically invite npm users or revoke npm access from a Stripe webhook. Automating those ownership-changing operations still requires a reviewed customer/account and seat model, durable job retries, reconciliation, and an explicit owner decision.

UEditor collaboration is adapter-based. Production deployment still needs an authenticated realtime service and persistent version store; the included memory/BroadcastChannel adapters are only development primitives.

npm provenance is intentionally disabled because npm does not currently support provenance for private repositories/private packages. Trusted publishing still uses short-lived OIDC credentials.

## Security limitations

- A license key is a bearer credential. Store it in server-managed secrets where possible, not in source control.
- Browser-side feature gates improve product behavior but cannot stop a determined customer who already downloaded package source. npm access control and signed commercial terms are the primary controls.
- Durable PostgreSQL rate limiting is included. The trusted reverse proxy must overwrite the configured client-IP header, and expired windows must be pruned on a schedule.
- During signing-key rotation, move the old secret to `PRO_LICENSE_PREVIOUS_SIGNING_SECRETS`, deploy, then replace the current secret. Remove old secrets only after every token signed by them has expired or been reissued.

See `docs/PRO_PRODUCTION_PLAN.md` for release gates, operational commands, monitoring requirements, and the remaining general-availability work.

## Legal/IP boundary

Making the GitHub repository private and publishing a new restricted package does not revoke MIT permissions already granted with prior public versions or copies. Only newly authored material that is not derived from MIT contributions can cleanly be offered under new commercial terms without additional rights review. The legacy `LICENSE` files remain for owner/legal review and have not been deleted or rewritten.
