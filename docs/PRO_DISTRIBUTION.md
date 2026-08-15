# Underverse Pro distribution

## What this implementation does

- Keeps the existing public `@underverse-ui/underverse@2.0.23` release and its historical MIT rights untouched.
- Adds a separate `@underverse-ui/pro` package configured for restricted npm access.
- Creates Stripe Checkout subscriptions and issues HMAC-signed bearer license keys only for paid, active Pro subscriptions.
- Rechecks the Stripe subscription whenever a client verifies a license, so canceled, unpaid, or inactive subscriptions fail verification.
- Provides a React provider and feature gate without coupling package consumers directly to Stripe.
- Adds newly authored Pro modules for DataTable query orchestration/grouping/CSV export, UEditor collaboration/version adapters, and CalendarTimeline capacity/conflict/resource planning.
- Publishes only from a manually triggered, protected GitHub Actions environment using npm trusted publishing. No npm token is stored in the repository.

## Required owner setup

1. Confirm the `@underverse-ui` npm organization has a plan that supports private packages.
2. Confirm `@underverse-ui/pro` is available to the organization and approve its commercial license/EULA. The code currently uses the npm metadata value `UNLICENSED`; that is not a substitute for legal terms.
3. In Stripe, create a recurring Pro Price and set its ID as `STRIPE_PRO_PRICE_ID` in the deployment environment.
4. Generate a random secret of at least 32 characters for `PRO_LICENSE_SIGNING_SECRET`; keep it only in encrypted deployment secrets.
5. Configure `STRIPE_SECRET_KEY`, `PRO_PUBLIC_APP_URL`, `PRO_ALLOWED_ORIGINS`, `PRO_FEATURES`, and optionally `PRO_LICENSE_TTL_SECONDS` in the deployed server.
6. Perform the first publish manually from `packages/underverse-pro` with `npm publish --access restricted` and account 2FA. npm requires a package to exist before Trusted Publisher can be configured; this owner action is intentionally not automated.
7. Configure npm Trusted Publisher for GitHub owner `faker6996`, repository `underverse`, workflow file `publish-pro-package.yml`, environment `npm-pro-production`, and permission `npm publish`.
8. Protect the GitHub environment `npm-pro-production` with required reviewers.
9. Create the `@underverse-ui:pro-customers` npm team and grant it read-only package access. Run the access script with `--dry-run` first.
10. Invite each paying customer's npm user to the organization, then add that accepted member to the Pro team.

## Billing and access lifecycle

Stripe payment and npm download access are intentionally separate controls. After a successful payment, the license endpoint returns the npm username collected by Checkout. An owner must approve the customer and grant npm team access. When a subscription ends, revoke that user's team membership after confirming which seats/users belong to the subscription.

The repository does not automatically invite npm users or revoke npm access from a Stripe webhook. Automating those ownership-changing operations requires a reviewed customer/account model, secure persistent storage, audit logs, and an explicit owner decision.

UEditor collaboration is adapter-based. Production deployment still needs an authenticated realtime service and persistent version store; the included memory/BroadcastChannel adapters are only development primitives.

npm provenance is intentionally disabled because npm does not currently support provenance for private repositories/private packages. Trusted publishing still uses short-lived OIDC credentials.

## Security limitations

- A license key is a bearer credential. Store it in server-managed secrets where possible, not in source control.
- Browser-side feature gates improve product behavior but cannot stop a determined customer who already downloaded package source. npm access control and signed commercial terms are the primary controls.
- Add durable rate limiting to the public verification endpoint before high-volume production use.
- Rotating `PRO_LICENSE_SIGNING_SECRET` invalidates every issued license key and therefore requires a planned reissue process.

## Legal/IP boundary

Making the GitHub repository private and publishing a new restricted package does not revoke MIT permissions already granted with prior public versions or copies. Only newly authored material that is not derived from MIT contributions can cleanly be offered under new commercial terms without additional rights review. The legacy `LICENSE` files remain for owner/legal review and have not been deleted or rewritten.
