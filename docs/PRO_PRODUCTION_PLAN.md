# Underverse Pro production plan

## Goal and current production boundary

The billing and license core is designed to fail closed and is ready for a controlled beta after the infrastructure and owner setup gates below are complete. Public general availability still requires a customer account/recovery portal, approved commercial terms, production monitoring, and an authenticated realtime backend for UEditor Pro.

## Architecture

1. Stripe Checkout creates a subscription tagged with `underverse_product=underverse-pro`.
2. Stripe sends signed events to `/api/pro/stripe/webhook`.
3. The webhook verifies the raw-body signature, resolves current subscription state, and applies each Stripe event once inside a PostgreSQL transaction.
4. `/api/pro/license` persists the Checkout identity, issues an HMAC token, and stores only its SHA-256 fingerprint and issuance ID.
5. `/api/pro/license/verify` verifies the signature, issuance, revocation, customer/subscription identity, features, status, and billing period. Stripe is queried only when the persisted entitlement exceeds the configured staleness threshold.
6. PostgreSQL-backed rate limits protect checkout, issuance, and verification without storing raw client IP addresses.

## Phase 1 — infrastructure gate

- Provision production PostgreSQL with encrypted storage, automated backups, point-in-time recovery, TLS, and a pooled connection URL.
- Set all server-only variables from `.env.example` in the deployment secret store.
- Generate independent random values for `PRO_LICENSE_SIGNING_SECRET` and `PRO_RATE_LIMIT_PEPPER`.
- Run `npm run db:migrate:pro` as a release step before starting the new application version.
- Ensure the reverse proxy removes any inbound value for `PRO_CLIENT_IP_HEADER` and writes the trusted client address itself.
- Configure alerts for database connection exhaustion, HTTP 429/500/503 rates, webhook failures, and Stripe event delivery retries.

Exit gate: migration succeeds twice (the second run is a no-op), CI integration tests pass, backups are restorable, and application health checks pass with the production database.

## Phase 2 — Stripe gate

- Create the recurring Stripe Price and configure `STRIPE_PRO_PRICE_ID`.
- Create a webhook endpoint for `https://underverse-ui.com/api/pro/stripe/webhook`.
- Subscribe it to:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.paid`
  - `invoice.payment_failed`
- Store its signing secret as `STRIPE_PRO_WEBHOOK_SECRET`.
- Use Stripe test clocks to verify trial, renewal, failed payment, recovery, end-of-period cancellation, and immediate cancellation.

Exit gate: duplicate and out-of-order deliveries do not regress subscription state, canceled subscriptions fail verification, and webhook retries converge without manual database edits.

## Phase 3 — controlled beta

- Approve the EULA/commercial terms and IP boundary before distributing Pro code.
- Publish `@underverse-ui/pro` as restricted and protect the npm production environment with reviewers.
- Onboard a small set of named customers. Grant npm access only after payment and owner approval.
- Treat the Checkout Session URL and license key as bearer credentials. Deliver them only over HTTPS and never write them to logs or analytics.
- Revoke a compromised key with `npm run ops:pro -- revoke-license <license-id> <reason>`.
- Inspect a subscription with `npm run ops:pro -- subscription <stripe-subscription-id>`.
- Schedule `npm run ops:pro -- prune-rate-limits` daily or implement equivalent database retention.

Exit gate: one full paid lifecycle has been rehearsed in live mode with an owner-controlled account, including refund/cancel, license rejection, and npm team revocation.

## Phase 4 — general availability

- Add authenticated customer accounts and associate Stripe customers, subscriptions, npm identities, and seats with those accounts.
- Replace the Checkout Session success response with a signed-in license management/recovery page.
- Automate npm invitation/revocation only after adding approval rules, durable job retries, audit logs, and reconciliation.
- Add an admin view for subscription drift, webhook dead letters, license revocation, and npm access drift.
- Add SLOs, structured redacted logs, distributed traces, incident runbooks, and quarterly secret-rotation drills.
- Complete legal/security review and a dependency vulnerability remediation pass before public launch.

## UEditor Pro production track

UEditor Pro remains a separate track because its included BroadcastChannel and memory adapters are development-only.

1. Define tenant/document authorization and collaboration protocol boundaries.
2. Use an authenticated WebSocket service with short-lived connection tokens.
3. Adopt a CRDT-compatible persistence model; do not resolve concurrent edits by replacing the whole HTML string.
4. Persist snapshots and updates with document/tenant indexes, retention, and restore audit logs.
5. Implement reconnect, backpressure, presence expiry, payload limits, and abuse controls.
6. Load-test concurrent documents and verify that one tenant cannot subscribe to another tenant's document.

Do not market UEditor realtime collaboration as production-ready until this track passes multi-user conflict, authorization, reconnect, and data-recovery tests.
