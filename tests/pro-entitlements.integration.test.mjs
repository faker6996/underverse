import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.PRO_DATABASE_URL ??=
  "postgresql://underverse:underverse@127.0.0.1:54329/underverse_pro";
process.env.PRO_RATE_LIMIT_PEPPER ??= "integration-rate-limit-pepper-that-is-long-enough";
process.env.PRO_LICENSE_VERIFY_RATE_LIMIT_REQUESTS = "2";
process.env.PRO_LICENSE_VERIFY_RATE_LIMIT_WINDOW_SECONDS = "60";

const {
  findProSubscription,
  isLicenseIssuanceActive,
  processStripeEventOnce,
  recordLicenseIssuance,
  syncProSubscription,
} = await import("../lib/pro-license/entitlements.ts");
const { getProDatabase } = await import("../lib/pro-license/database.ts");
const { enforceProRateLimit } = await import("../lib/pro-license/rate-limit.ts");

const sql = getProDatabase();

before(async () => {
  await sql`
    TRUNCATE TABLE
      pro_rate_limits,
      pro_audit_logs,
      pro_stripe_webhook_events,
      pro_license_issuances,
      pro_subscriptions,
      pro_customers
    RESTART IDENTITY CASCADE
  `;
});

after(async () => {
  await sql.end({ timeout: 5 });
});

test("subscription sync resists stale Stripe events while backfilling checkout identity", async () => {
  await syncProSubscription({
    subscriptionId: "sub_integration",
    customerId: "cus_integration",
    status: "active",
    features: ["pro"],
    currentPeriodEnd: new Date("2030-01-01T00:00:00.000Z"),
    cancelAtPeriodEnd: false,
    stripeEventCreated: 200,
  });
  await syncProSubscription({
    subscriptionId: "sub_integration",
    customerId: "cus_integration",
    checkoutSessionId: "cs_integration",
    npmUsername: "integration-user",
    status: "canceled",
    features: ["pro"],
    currentPeriodEnd: new Date("2020-01-01T00:00:00.000Z"),
    cancelAtPeriodEnd: true,
    stripeEventCreated: 100,
  });

  const stored = await findProSubscription("sub_integration");
  assert.ok(stored);
  assert.equal(stored.status, "active");
  assert.equal(stored.npmUsername, "integration-user");
  assert.equal(stored.checkoutSessionId, "cs_integration");
});

test("webhook event processing is idempotent", async () => {
  let handlerCalls = 0;
  const input = {
    eventId: "evt_integration",
    eventType: "customer.subscription.updated",
    eventCreated: 300,
    payloadSha256: "a".repeat(64),
  };

  assert.equal(
    await processStripeEventOnce(input, async () => {
      handlerCalls += 1;
    }),
    "processed",
  );
  assert.equal(
    await processStripeEventOnce(input, async () => {
      handlerCalls += 1;
    }),
    "duplicate",
  );
  assert.equal(handlerCalls, 1);
});

test("license issuance and durable rate limiting fail closed", async () => {
  await recordLicenseIssuance({
    licenseId: "lic_integration1234567890",
    licenseFingerprint: "b".repeat(64),
    subscriptionId: "sub_integration",
    issuedAt: new Date("2029-01-01T00:00:00.000Z"),
    expiresAt: new Date("2030-01-01T00:00:00.000Z"),
  });
  assert.equal(
    await isLicenseIssuanceActive({
      licenseId: "lic_integration1234567890",
      licenseFingerprint: "b".repeat(64),
      subscriptionId: "sub_integration",
      now: new Date("2029-06-01T00:00:00.000Z"),
    }),
    true,
  );

  const request = new Request("https://underverse-ui.com/api/pro/license/verify", {
    headers: { "x-forwarded-for": "203.0.113.50" },
  });
  assert.equal((await enforceProRateLimit(request, "license-verify")).allowed, true);
  assert.equal((await enforceProRateLimit(request, "license-verify")).allowed, true);
  assert.equal((await enforceProRateLimit(request, "license-verify")).allowed, false);
});
