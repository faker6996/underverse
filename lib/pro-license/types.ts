export const PRO_PRODUCT_METADATA_VALUE = "underverse-pro";

export type ProLicenseClaims = {
  version: 1;
  licenseId: string;
  customerId: string;
  subscriptionId: string;
  npmUsername: string;
  features: string[];
  issuedAt: number;
  expiresAt: number;
};

export type ProEntitlement = {
  npmUsername: string;
  subscriptionId: string;
  features: string[];
  expiresAt: string;
  subscriptionCurrentPeriodEnd: string;
};

export const ACTIVE_PRO_SUBSCRIPTION_STATUSES = new Set(["active", "trialing"]);
