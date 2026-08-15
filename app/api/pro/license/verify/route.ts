import { NextResponse } from "next/server";

import {
  findProSubscription,
  isLicenseIssuanceActive,
  syncProSubscription,
  type ProSubscriptionRecord,
} from "@/lib/pro-license/entitlements";
import { enforceProRateLimit, getRateLimitHeaders } from "@/lib/pro-license/rate-limit";
import {
  fingerprintProLicense,
  getProLicenseSigningSecrets,
  ProLicenseError,
  verifyProLicenseWithSecrets,
} from "@/lib/pro-license/token";
import {
  getEntitlementMaxStalenessInSeconds,
  getStripe,
  isActiveStoredProSubscription,
  mapStripeSubscription,
  toStoredProEntitlement,
} from "@/lib/pro-license/stripe";

export const runtime = "nodejs";

function getCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  const allowedOrigins = new Set(
    (process.env.PRO_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
  const publicAppUrl = process.env.PRO_PUBLIC_APP_URL?.trim();
  if (publicAppUrl) {
    try {
      allowedOrigins.add(new URL(publicAppUrl).origin);
    } catch {
      // The checkout route reports malformed PRO_PUBLIC_APP_URL configuration.
    }
  }

  if (origin && allowedOrigins.has(origin)) {
    return { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  }
  return {};
}

export function OPTIONS(request: Request) {
  const corsHeaders = getCorsHeaders(request);
  if (request.headers.get("origin") && !corsHeaders["Access-Control-Allow-Origin"]) {
    return new NextResponse(null, { status: 403 });
  }

  return new NextResponse(null, {
    status: 204,
    headers: {
      ...corsHeaders,
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
    },
  });
}

export async function POST(request: Request) {
  const corsHeaders = getCorsHeaders(request);
  const origin = request.headers.get("origin");
  if (origin && !corsHeaders["Access-Control-Allow-Origin"]) {
    return NextResponse.json({ valid: false, error: "Origin is not allowed." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 8192) {
    return NextResponse.json(
      { valid: false, error: "Request body is too large." },
      { status: 413, headers: corsHeaders },
    );
  }

  try {
    const rateLimit = await enforceProRateLimit(request, "license-verify");
    const rateLimitHeaders = getRateLimitHeaders(rateLimit);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { valid: false, error: "Too many verification requests." },
        {
          status: 429,
          headers: {
            ...corsHeaders,
            ...rateLimitHeaders,
            "Cache-Control": "no-store",
            "Retry-After": String(Math.max(1, Math.ceil((rateLimit.resetAt.getTime() - Date.now()) / 1000))),
          },
        },
      );
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 8192) {
      return NextResponse.json(
        { valid: false, error: "Request body is too large." },
        { status: 413, headers: { ...corsHeaders, ...rateLimitHeaders } },
      );
    }
    let body: { licenseKey?: unknown };
    try {
      body = JSON.parse(rawBody) as { licenseKey?: unknown };
    } catch {
      return NextResponse.json(
        { valid: false, error: "Request body must be valid JSON." },
        {
          status: 400,
          headers: { ...corsHeaders, ...rateLimitHeaders, "Cache-Control": "no-store" },
        },
      );
    }
    if (typeof body.licenseKey !== "string") {
      return NextResponse.json(
        { valid: false, error: "License key is required." },
        { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } },
      );
    }

    const claims = verifyProLicenseWithSecrets(
      body.licenseKey,
      getProLicenseSigningSecrets(),
    );
    const now = new Date();
    const [issuanceIsActive, storedSubscription] = await Promise.all([
      isLicenseIssuanceActive({
        licenseId: claims.licenseId,
        licenseFingerprint: fingerprintProLicense(body.licenseKey),
        subscriptionId: claims.subscriptionId,
        now,
      }),
      findProSubscription(claims.subscriptionId),
    ]);

    if (!issuanceIsActive || !storedSubscription) {
      return NextResponse.json(
        { valid: false, error: "The Pro license is inactive." },
        {
          status: 403,
          headers: { ...corsHeaders, ...rateLimitHeaders, "Cache-Control": "no-store" },
        },
      );
    }

    let subscription: ProSubscriptionRecord = storedSubscription;
    const staleAfter = getEntitlementMaxStalenessInSeconds() * 1000;
    if (now.getTime() - subscription.lastSyncedAt.getTime() >= staleAfter) {
      const stripeSubscription = await getStripe().subscriptions.retrieve(claims.subscriptionId);
      const syncInput = mapStripeSubscription(stripeSubscription, {
        stripeEventCreated: Math.floor(now.getTime() / 1000),
      });
      if (!syncInput) {
        return NextResponse.json(
          { valid: false, error: "The Pro subscription is inactive." },
          {
            status: 403,
            headers: { ...corsHeaders, ...rateLimitHeaders, "Cache-Control": "no-store" },
          },
        );
      }
      subscription = await syncProSubscription(syncInput);
    }

    if (
      subscription.customerId !== claims.customerId ||
      subscription.npmUsername !== claims.npmUsername ||
      !claims.features.every((feature) => subscription.features.includes(feature)) ||
      !isActiveStoredProSubscription(subscription, now)
    ) {
      return NextResponse.json(
        { valid: false, error: "The Pro subscription is not active." },
        {
          status: 403,
          headers: { ...corsHeaders, ...rateLimitHeaders, "Cache-Control": "no-store" },
        },
      );
    }

    return NextResponse.json(
      { valid: true, entitlement: toStoredProEntitlement(claims, subscription) },
      { headers: { ...corsHeaders, ...rateLimitHeaders, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (!(error instanceof ProLicenseError)) {
      console.error("Unable to verify an Underverse Pro license:", error);
      return NextResponse.json(
        { valid: false, error: "License verification is temporarily unavailable." },
        { status: 503, headers: { ...corsHeaders, "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { valid: false, error: "The Pro license is invalid." },
      { status: 401, headers: { ...corsHeaders, "Cache-Control": "no-store" } },
    );
  }
}
