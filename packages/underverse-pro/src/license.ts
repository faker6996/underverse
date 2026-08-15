"use client";

export const UNDERVERSE_PRO_FEATURES = {
  all: "pro",
  dataTable: "data-table-pro",
  ueditor: "ueditor-pro",
  calendarTimeline: "calendar-timeline-pro",
} as const;

export { verifyLicenseKey } from "./client";
export {
  hasProFeature,
  ProFeature,
  ProLicense,
  ProLicenseProvider,
  useProLicense,
} from "./ProLicense";
export type {
  ProEntitlement,
  ProFeatureProps,
  ProLicenseActions,
  ProLicenseContextValue,
  ProLicenseMeta,
  ProLicenseProviderProps,
  ProLicenseState,
  ProLicenseStatus,
  ProLicenseVerificationResponse,
} from "./types";
