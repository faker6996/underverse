import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import type { ProLicenseClaims } from "./types";

const LICENSE_PREFIX = "uvp_";
const MINIMUM_SECRET_LENGTH = 32;

export class ProLicenseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProLicenseError";
  }
}

function assertSigningSecret(secret: string): void {
  if (secret.length < MINIMUM_SECRET_LENGTH) {
    throw new ProLicenseError(
      `PRO_LICENSE_SIGNING_SECRET must contain at least ${MINIMUM_SECRET_LENGTH} characters.`,
    );
  }
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => typeof item === "string" && item.length > 0)
  );
}

function parseClaims(payload: string): ProLicenseClaims {
  let value: unknown;

  try {
    value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new ProLicenseError("The Pro license payload is invalid.");
  }

  if (typeof value !== "object" || value === null) {
    throw new ProLicenseError("The Pro license payload is invalid.");
  }

  const claims = value as Record<string, unknown>;
  if (
    claims.version !== 1 ||
    typeof claims.licenseId !== "string" ||
    !/^lic_[A-Za-z0-9_-]{16,128}$/.test(claims.licenseId) ||
    typeof claims.customerId !== "string" ||
    typeof claims.subscriptionId !== "string" ||
    typeof claims.npmUsername !== "string" ||
    !isStringArray(claims.features) ||
    typeof claims.issuedAt !== "number" ||
    !Number.isInteger(claims.issuedAt) ||
    typeof claims.expiresAt !== "number" ||
    !Number.isInteger(claims.expiresAt) ||
    claims.expiresAt <= claims.issuedAt
  ) {
    throw new ProLicenseError("The Pro license claims are invalid.");
  }

  return claims as ProLicenseClaims;
}

export function issueProLicense(claims: ProLicenseClaims, secret: string): string {
  assertSigningSecret(secret);
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = signPayload(payload, secret);

  return `${LICENSE_PREFIX}${payload}.${signature}`;
}

export function verifyProLicense(
  licenseKey: string,
  secret: string,
  nowInSeconds = Math.floor(Date.now() / 1000),
): ProLicenseClaims {
  assertSigningSecret(secret);

  if (!licenseKey.startsWith(LICENSE_PREFIX) || licenseKey.length > 4096) {
    throw new ProLicenseError("The Pro license format is invalid.");
  }

  const [payload, providedSignature, ...extraParts] = licenseKey
    .slice(LICENSE_PREFIX.length)
    .split(".");
  if (!payload || !providedSignature || extraParts.length > 0) {
    throw new ProLicenseError("The Pro license format is invalid.");
  }

  const expected = Buffer.from(signPayload(payload, secret), "base64url");
  const provided = Buffer.from(providedSignature, "base64url");
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    throw new ProLicenseError("The Pro license signature is invalid.");
  }

  const claims = parseClaims(payload);
  if (claims.issuedAt > nowInSeconds + 300 || claims.expiresAt <= nowInSeconds) {
    throw new ProLicenseError("The Pro license has expired or is not active yet.");
  }

  return claims;
}

export function fingerprintProLicense(licenseKey: string): string {
  return createHash("sha256").update(licenseKey).digest("hex");
}

export function getProLicenseSigningSecrets(): [string, ...string[]] {
  const current = process.env.PRO_LICENSE_SIGNING_SECRET?.trim();
  if (!current) throw new ProLicenseError("PRO_LICENSE_SIGNING_SECRET is not configured.");

  const previous = (process.env.PRO_LICENSE_PREVIOUS_SIGNING_SECRETS ?? "")
    .split(",")
    .map((secret) => secret.trim())
    .filter(Boolean);
  return [current, ...previous];
}

export function verifyProLicenseWithSecrets(
  licenseKey: string,
  secrets: readonly string[],
  nowInSeconds = Math.floor(Date.now() / 1000),
): ProLicenseClaims {
  let lastError: unknown;
  for (const secret of secrets) {
    try {
      return verifyProLicense(licenseKey, secret, nowInSeconds);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new ProLicenseError("The Pro license is invalid.");
}
