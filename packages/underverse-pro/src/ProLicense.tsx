"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { verifyLicenseKey } from "./client";
import type {
  ProEntitlement,
  ProFeatureProps,
  ProLicenseContextValue,
  ProLicenseProviderProps,
} from "./types";

type VerificationSnapshot = {
  licenseKey: string;
  entitlement: ProEntitlement | null;
  error: Error | null;
};

const ProLicenseContext = createContext<ProLicenseContextValue | null>(null);

async function loadVerificationSnapshot(
  endpoint: string,
  licenseKey: string,
  signal?: AbortSignal,
): Promise<VerificationSnapshot> {
  try {
    const result = await verifyLicenseKey(endpoint, licenseKey, signal);
    return {
      licenseKey,
      entitlement: result.valid ? result.entitlement : null,
      error: result.valid ? null : new Error(result.error ?? "The Pro license is inactive."),
    };
  } catch (error) {
    return {
      licenseKey,
      entitlement: null,
      error: error instanceof Error ? error : new Error("The Pro license could not be verified."),
    };
  }
}

export function hasProFeature(
  entitlement: ProEntitlement | null | undefined,
  feature: string,
): boolean {
  return Boolean(entitlement?.features.includes(feature));
}

export function ProLicenseProvider({
  children,
  licenseKey,
  endpoint = "/api/pro/license/verify",
}: ProLicenseProviderProps) {
  const normalizedLicenseKey = licenseKey?.trim() ?? "";
  const [snapshot, setSnapshot] = useState<VerificationSnapshot | null>(null);

  useEffect(() => {
    if (!normalizedLicenseKey) return;

    const controller = new AbortController();
    void loadVerificationSnapshot(endpoint, normalizedLicenseKey, controller.signal).then(
      (nextSnapshot) => {
        if (!controller.signal.aborted) setSnapshot(nextSnapshot);
      },
    );
    return () => controller.abort();
  }, [endpoint, normalizedLicenseKey]);

  const refresh = useCallback(async () => {
    if (!normalizedLicenseKey) return;
    const nextSnapshot = await loadVerificationSnapshot(endpoint, normalizedLicenseKey);
    setSnapshot(nextSnapshot);
  }, [endpoint, normalizedLicenseKey]);

  const value = useMemo<ProLicenseContextValue>(() => {
    if (!normalizedLicenseKey) {
      return {
        state: { status: "inactive", entitlement: null },
        actions: { refresh },
        meta: { error: null },
      };
    }

    if (!snapshot || snapshot.licenseKey !== normalizedLicenseKey) {
      return {
        state: { status: "checking", entitlement: null },
        actions: { refresh },
        meta: { error: null },
      };
    }

    return {
      state: {
        status: snapshot.entitlement ? "active" : snapshot.error ? "error" : "inactive",
        entitlement: snapshot.entitlement,
      },
      actions: { refresh },
      meta: { error: snapshot.error },
    };
  }, [normalizedLicenseKey, refresh, snapshot]);

  return <ProLicenseContext.Provider value={value}>{children}</ProLicenseContext.Provider>;
}

export function useProLicense(): ProLicenseContextValue {
  const value = useContext(ProLicenseContext);
  if (!value) {
    throw new Error("useProLicense must be used inside ProLicense.Provider.");
  }
  return value;
}

export function ProFeature({ feature, children, fallback = null, pending = null }: ProFeatureProps) {
  const { state } = useProLicense();

  if (state.status === "checking") return pending;
  return hasProFeature(state.entitlement, feature) ? children : fallback;
}

export const ProLicense = {
  Provider: ProLicenseProvider,
  Feature: ProFeature,
};
