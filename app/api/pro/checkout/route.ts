import { NextResponse } from "next/server";

import { enforceProRateLimit, getRateLimitHeaders } from "@/lib/pro-license/rate-limit";
import { PRO_PRODUCT_METADATA_VALUE } from "@/lib/pro-license/types";
import { getStripe, requireServerEnv } from "@/lib/pro-license/stripe";

export const runtime = "nodejs";

function getPublicAppUrl(): URL {
  const url = new URL(requireServerEnv("PRO_PUBLIC_APP_URL"));
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("PRO_PUBLIC_APP_URL must use HTTPS outside localhost.");
  }
  return url;
}

function hasAllowedOrigin(request: Request, publicAppUrl: URL): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === publicAppUrl.origin;
}

export async function POST(request: Request) {
  try {
    const publicAppUrl = getPublicAppUrl();
    if (!hasAllowedOrigin(request, publicAppUrl)) {
      return NextResponse.json({ error: "Origin is not allowed." }, { status: 403 });
    }

    const rateLimit = await enforceProRateLimit(request, "checkout");
    const rateLimitHeaders = getRateLimitHeaders(rateLimit);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many checkout requests." },
        {
          status: 429,
          headers: {
            ...rateLimitHeaders,
            "Cache-Control": "no-store",
            "Retry-After": String(Math.max(1, Math.ceil((rateLimit.resetAt.getTime() - Date.now()) / 1000))),
          },
        },
      );
    }

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 4096) {
      return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 4096) {
      return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    }
    let body: { email?: unknown };
    try {
      body = (rawBody ? JSON.parse(rawBody) : {}) as { email?: unknown };
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400, headers: { ...rateLimitHeaders, "Cache-Control": "no-store" } },
      );
    }
    const email = typeof body.email === "string" ? body.email.trim() : undefined;
    if (email && (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254)) {
      return NextResponse.json(
        { error: "Email is invalid." },
        { status: 400, headers: { ...rateLimitHeaders, "Cache-Control": "no-store" } },
      );
    }

    const metadata = { underverse_product: PRO_PRODUCT_METADATA_VALUE };
    const suppliedIdempotencyKey = request.headers.get("idempotency-key")?.trim();
    if (suppliedIdempotencyKey && !/^[A-Za-z0-9._:-]{16,200}$/.test(suppliedIdempotencyKey)) {
      return NextResponse.json(
        { error: "Idempotency-Key is invalid." },
        { status: 400, headers: { ...rateLimitHeaders, "Cache-Control": "no-store" } },
      );
    }

    const session = await getStripe().checkout.sessions.create(
      {
        mode: "subscription",
        customer_email: email || undefined,
        line_items: [{ price: requireServerEnv("STRIPE_PRO_PRICE_ID"), quantity: 1 }],
        allow_promotion_codes: true,
        custom_fields: [
          {
            key: "npmusername",
            label: { type: "custom", custom: "npm username" },
            type: "text",
            optional: false,
            text: { minimum_length: 1, maximum_length: 214 },
          },
        ],
        metadata,
        subscription_data: { metadata },
        success_url: new URL(
          "/api/pro/license?session_id={CHECKOUT_SESSION_ID}",
          publicAppUrl,
        ).toString(),
        cancel_url: new URL("/?pro_checkout=cancelled", publicAppUrl).toString(),
      },
      suppliedIdempotencyKey ? { idempotencyKey: suppliedIdempotencyKey } : undefined,
    );

    if (!session.url) {
      throw new Error("Stripe did not return a Checkout URL.");
    }

    return NextResponse.json(
      { url: session.url },
      { headers: { ...rateLimitHeaders, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to create Underverse Pro Checkout Session:", error);
    return NextResponse.json(
      { error: "Pro checkout is not available." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
