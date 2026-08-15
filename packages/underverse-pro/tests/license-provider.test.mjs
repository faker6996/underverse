import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { hasProFeature, ProFeature, ProLicenseProvider } from "../dist/index.js";

const entitlement = {
  npmUsername: "customer",
  subscriptionId: "sub_test",
  features: ["pro", "data-table-pro"],
  expiresAt: "2030-01-01T00:00:00.000Z",
  subscriptionCurrentPeriodEnd: "2030-01-01T00:00:00.000Z",
};

test("checks feature membership without mutating entitlement", () => {
  assert.equal(hasProFeature(entitlement, "data-table-pro"), true);
  assert.equal(hasProFeature(entitlement, "editor-pro"), false);
  assert.equal(hasProFeature(null, "pro"), false);
});

test("renders the inactive fallback when no license key is configured", () => {
  const markup = renderToStaticMarkup(
    React.createElement(
      ProLicenseProvider,
      null,
      React.createElement(ProFeature, { feature: "pro", fallback: "Free" }, "Pro"),
    ),
  );

  assert.equal(markup, "Free");
});

test("renders pending content before a configured license has been verified", () => {
  const markup = renderToStaticMarkup(
    React.createElement(
      ProLicenseProvider,
      { licenseKey: "uvp_unverified.test" },
      React.createElement(ProFeature, { feature: "pro", pending: "Checking" }, "Pro"),
    ),
  );

  assert.equal(markup, "Checking");
});
