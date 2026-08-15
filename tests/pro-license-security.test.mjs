import assert from "node:assert/strict";
import test from "node:test";

import { createRateLimitIdentityHash } from "../lib/pro-license/rate-limit.ts";
import {
  isActiveStoredProSubscription,
  mapStripeSubscription,
} from "../lib/pro-license/stripe.ts";

test("hashes rate-limit identities without retaining the client address", () => {
  process.env.PRO_RATE_LIMIT_PEPPER = "test-only-rate-limit-pepper-that-is-long-enough";
  const request = new Request("https://underverse-ui.com/api/pro/license/verify", {
    headers: { "x-forwarded-for": "203.0.113.42, 10.0.0.1" },
  });

  const fingerprint = createRateLimitIdentityHash(request);
  assert.match(fingerprint, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(fingerprint, /203\.0\.113\.42/);
  assert.equal(fingerprint, createRateLimitIdentityHash(request));
});

test("maps only Underverse Pro Stripe subscriptions", () => {
  const stripeSubscription = {
    id: "sub_test",
    customer: "cus_test",
    status: "active",
    metadata: { underverse_product: "underverse-pro" },
    cancel_at_period_end: false,
    items: { data: [{ current_period_end: 1_900_000_000 }] },
  };
  const mapped = mapStripeSubscription(stripeSubscription, {
    stripeEventCreated: 1_800_000_000,
    npmUsername: "customer",
  });

  assert.ok(mapped);
  assert.equal(mapped.subscriptionId, "sub_test");
  assert.equal(mapped.npmUsername, "customer");
  assert.deepEqual(mapped.features, [
    "pro",
    "data-table-pro",
    "ueditor-pro",
    "calendar-timeline-pro",
  ]);
});

test("requires active state, period validity, and an npm account", () => {
  const base = {
    subscriptionId: "sub_test",
    customerId: "cus_test",
    checkoutSessionId: "cs_test",
    npmUsername: "customer",
    status: "active",
    features: ["pro"],
    currentPeriodEnd: new Date("2030-01-01T00:00:00.000Z"),
    cancelAtPeriodEnd: false,
    lastSyncedAt: new Date(),
  };

  assert.equal(isActiveStoredProSubscription(base, new Date("2029-01-01T00:00:00.000Z")), true);
  assert.equal(isActiveStoredProSubscription({ ...base, status: "past_due" }), false);
  assert.equal(isActiveStoredProSubscription({ ...base, npmUsername: null }), false);
  assert.equal(isActiveStoredProSubscription(base, new Date("2030-01-01T00:00:00.000Z")), false);
});
