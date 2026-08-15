import assert from "node:assert/strict";
import test from "node:test";

import { issueProLicense, ProLicenseError, verifyProLicense } from "../lib/pro-license/token.ts";

const secret = "test-only-signing-secret-that-is-long-enough";
const now = 1_800_000_000;
const claims = {
  version: 1,
  licenseId: "lic_1234567890abcdefghijklmnop",
  customerId: "cus_test",
  subscriptionId: "sub_test",
  npmUsername: "customer",
  features: ["pro", "data-table-pro"],
  issuedAt: now - 60,
  expiresAt: now + 3600,
};

test("issues and verifies a signed Pro license", () => {
  const licenseKey = issueProLicense(claims, secret);

  assert.match(licenseKey, /^uvp_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(verifyProLicense(licenseKey, secret, now), claims);
});

test("rejects tampered and expired Pro licenses", () => {
  const licenseKey = issueProLicense(claims, secret);
  const tampered = `${licenseKey.slice(0, -1)}${licenseKey.endsWith("A") ? "B" : "A"}`;

  assert.throws(() => verifyProLicense(tampered, secret, now), ProLicenseError);
  assert.throws(() => verifyProLicense(licenseKey, secret, claims.expiresAt), ProLicenseError);
});

test("rejects weak signing secrets", () => {
  assert.throws(() => issueProLicense(claims, "too-short"), ProLicenseError);
});

test("supports signing-secret rotation and stable fingerprints", async () => {
  const previousSecret = "previous-test-signing-secret-that-is-long-enough";
  const licenseKey = issueProLicense(claims, previousSecret);
  const {
    fingerprintProLicense,
    verifyProLicenseWithSecrets,
  } = await import("../lib/pro-license/token.ts");

  assert.deepEqual(
    verifyProLicenseWithSecrets(
      licenseKey,
      ["current-test-signing-secret-that-is-long-enough", previousSecret],
      now,
    ),
    claims,
  );
  assert.match(fingerprintProLicense(licenseKey), /^[a-f0-9]{64}$/);
  assert.equal(fingerprintProLicense(licenseKey), fingerprintProLicense(licenseKey));
});
