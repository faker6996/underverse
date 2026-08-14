import type { ReactNode } from "react";

export type ProLicenseStatus = "checking" | "active" | "inactive" | "error";

export type ProEntitlement = {
  npmUsername: string;
  subscriptionId: string;
  features: string[];
  expiresAt: string;
  subscriptionCurrentPeriodEnd: string;
};

export type ProLicenseState = {
  status: ProLicenseStatus;
  entitlement: ProEntitlement | null;
};

export type ProLicenseActions = {
  refresh: () => Promise<void>;
};

export type ProLicenseMeta = {
  error: Error | null;
};

export type ProLicenseContextValue = {
  state: ProLicenseState;
  actions: ProLicenseActions;
  meta: ProLicenseMeta;
};

export type ProLicenseProviderProps = {
  children: ReactNode;
  licenseKey?: string | null;
  endpoint?: string;
};

export type ProFeatureProps = {
  feature: string;
  children: ReactNode;
  fallback?: ReactNode;
  pending?: ReactNode;
};

export type ProLicenseVerificationResponse =
  | { valid: true; entitlement: ProEntitlement }
  | { valid: false; error?: string };
