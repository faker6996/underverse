import { NextResponse } from "next/server";

import { verifyProLicense } from "@/lib/pro-license/token";
import {
  getStripe,
  isActiveProSubscription,
  requireServerEnv,
  toProEntitlement,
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
    const body = (await request.json()) as { licenseKey?: unknown };
    if (typeof body.licenseKey !== "string") {
      return NextResponse.json(
        { valid: false, error: "License key is required." },
        { status: 400, headers: corsHeaders },
      );
    }

    const claims = verifyProLicense(
      body.licenseKey,
      requireServerEnv("PRO_LICENSE_SIGNING_SECRET"),
    );
    const subscription = await getStripe().subscriptions.retrieve(claims.subscriptionId);
    const customerId =
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer.id;

    if (customerId !== claims.customerId || !isActiveProSubscription(subscription)) {
      return NextResponse.json(
        { valid: false, error: "The Pro subscription is not active." },
        { status: 403, headers: { ...corsHeaders, "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      { valid: true, entitlement: toProEntitlement(claims, subscription) },
      { headers: { ...corsHeaders, "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { valid: false, error: "The Pro license is invalid." },
      { status: 401, headers: { ...corsHeaders, "Cache-Control": "no-store" } },
    );
  }
}
