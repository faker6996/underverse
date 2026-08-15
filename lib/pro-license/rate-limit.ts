import { createHash } from "node:crypto";

import { getProDatabase } from "./database.ts";

export type ProRateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: Date;
};

function readPositiveInteger(name: string, fallback: number, maximum: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > maximum) {
    throw new Error(`${name} must be an integer between 1 and ${maximum}.`);
  }
  return value;
}

function getRequestIdentity(request: Request): string {
  const configuredHeader = (process.env.PRO_CLIENT_IP_HEADER ?? "x-forwarded-for")
    .trim()
    .toLowerCase();
  const forwardedValue = configuredHeader ? request.headers.get(configuredHeader) : null;
  const address = forwardedValue?.split(",")[0]?.trim().slice(0, 128);
  const fallback = [
    request.headers.get("origin") ?? "no-origin",
    request.headers.get("user-agent")?.slice(0, 256) ?? "no-user-agent",
  ].join("|");
  return address || fallback;
}

export function createRateLimitIdentityHash(request: Request): string {
  const pepper = process.env.PRO_RATE_LIMIT_PEPPER?.trim();
  if (!pepper || pepper.length < 32) {
    throw new Error("PRO_RATE_LIMIT_PEPPER must contain at least 32 characters.");
  }
  return createHash("sha256")
    .update(pepper)
    .update("\0")
    .update(getRequestIdentity(request))
    .digest("hex");
}

export async function enforceProRateLimit(
  request: Request,
  route: "checkout" | "license-issue" | "license-verify",
): Promise<ProRateLimitResult> {
  const prefix = `PRO_${route.replaceAll("-", "_").toUpperCase()}_RATE_LIMIT`;
  const limit = readPositiveInteger(`${prefix}_REQUESTS`, route === "license-verify" ? 120 : 20, 10_000);
  const windowSeconds = readPositiveInteger(`${prefix}_WINDOW_SECONDS`, 60, 86_400);
  const now = Date.now();
  const windowStartedAt = new Date(Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000);
  const resetAt = new Date(windowStartedAt.getTime() + windowSeconds * 1000);
  const identityHash = createRateLimitIdentityHash(request);

  const rows = await getProDatabase()<{ request_count: number }[]>`
    INSERT INTO pro_rate_limits (
      identity_hash,
      route,
      window_started_at,
      expires_at,
      request_count
    ) VALUES (
      ${identityHash},
      ${route},
      ${windowStartedAt},
      ${resetAt},
      1
    )
    ON CONFLICT (identity_hash, route, window_started_at) DO UPDATE SET
      request_count = pro_rate_limits.request_count + 1
    WHERE pro_rate_limits.request_count < ${limit}
    RETURNING request_count
  `;
  const count = rows[0]?.request_count;

  return {
    allowed: typeof count === "number",
    limit,
    remaining: typeof count === "number" ? Math.max(0, limit - count) : 0,
    resetAt,
  };
}

export function getRateLimitHeaders(result: ProRateLimitResult): Record<string, string> {
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(Math.ceil(result.resetAt.getTime() / 1000)),
  };
}
