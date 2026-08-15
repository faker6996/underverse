import Stripe from "stripe";

import { PRO_PRODUCT_METADATA_VALUE, type ProEntitlement, type ProLicenseClaims } from "./types";

const ACTIVE_SUBSCRIPTION_STATUSES = new Set<Stripe.Subscription.Status>(["active", "trialing"]);

let stripeClient: Stripe | undefined;

export function requireServerEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not configured.`);
  }

  return value;
}

export function getStripe(): Stripe {
  if (!stripeClient) {
    stripeClient = new Stripe(requireServerEnv("STRIPE_SECRET_KEY"));
  }

  return stripeClient;
}

export function isActiveProSubscription(subscription: Stripe.Subscription): boolean {
  return (
    ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status) &&
    subscription.metadata.underverse_product === PRO_PRODUCT_METADATA_VALUE
  );
}

export function getSubscriptionCurrentPeriodEnd(subscription: Stripe.Subscription): number {
  const periodEnds = subscription.items.data
    .map((item) => item.current_period_end)
    .filter((value) => Number.isInteger(value) && value > 0);

  if (periodEnds.length === 0) {
    throw new Error("The Stripe subscription does not have a current billing period.");
  }

  return Math.min(...periodEnds);
}

export function getProFeatures(): string[] {
  const configured =
    process.env.PRO_FEATURES ??
    "pro,data-table-pro,ueditor-pro,calendar-timeline-pro";
  const features = [
    ...new Set(
      configured
        .split(",")
        .map((feature) => feature.trim())
        .filter((feature) => /^[a-z0-9][a-z0-9:._-]{0,63}$/i.test(feature)),
    ),
  ];

  if (features.length === 0) {
    throw new Error("PRO_FEATURES must contain at least one valid feature identifier.");
  }

  return features;
}

export function getLicenseLifetimeInSeconds(): number {
  const defaultLifetime = 365 * 24 * 60 * 60;
  const configured = Number(process.env.PRO_LICENSE_TTL_SECONDS ?? defaultLifetime);

  if (!Number.isInteger(configured) || configured < 3600 || configured > defaultLifetime) {
    throw new Error("PRO_LICENSE_TTL_SECONDS must be an integer between 3600 and 31536000.");
  }

  return configured;
}

export function getNpmUsername(session: Stripe.Checkout.Session): string {
  const field = session.custom_fields.find(
    (candidate) => candidate.key === "npmusername" && candidate.type === "text",
  );
  const username = field?.text?.value?.trim().toLowerCase();

  if (!username || !/^[a-z0-9][a-z0-9._-]{0,213}$/.test(username)) {
    throw new Error("The Checkout Session does not contain a valid npm username.");
  }

  return username;
}

export function toProEntitlement(
  claims: ProLicenseClaims,
  subscription: Stripe.Subscription,
): ProEntitlement {
  return {
    npmUsername: claims.npmUsername,
    subscriptionId: claims.subscriptionId,
    features: claims.features,
    expiresAt: new Date(claims.expiresAt * 1000).toISOString(),
    subscriptionCurrentPeriodEnd: new Date(
      getSubscriptionCurrentPeriodEnd(subscription) * 1000,
    ).toISOString(),
  };
}
