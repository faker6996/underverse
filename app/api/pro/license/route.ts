import type Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import { recordLicenseIssuance, syncProSubscription } from "@/lib/pro-license/entitlements";
import { enforceProRateLimit, getRateLimitHeaders } from "@/lib/pro-license/rate-limit";
import { fingerprintProLicense, issueProLicense } from "@/lib/pro-license/token";
import {
  getLicenseLifetimeInSeconds,
  getNpmUsername,
  getStripe,
  isActiveProSubscription,
  mapStripeSubscription,
  requireServerEnv,
  toProEntitlement,
} from "@/lib/pro-license/stripe";
import { PRO_PRODUCT_METADATA_VALUE, type ProLicenseClaims } from "@/lib/pro-license/types";

export const runtime = "nodejs";

function getExpandedSubscription(session: Stripe.Checkout.Session): Stripe.Subscription {
  if (!session.subscription || typeof session.subscription === "string") {
    throw new Error("The Checkout Session does not contain an expanded subscription.");
  }
  return session.subscription;
}

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim();
  if (!sessionId || !/^cs_(?:(?:test|live)_)?[A-Za-z0-9]+$/.test(sessionId)) {
    return NextResponse.json({ error: "Checkout Session ID is invalid." }, { status: 400 });
  }

  try {
    const rateLimit = await enforceProRateLimit(request, "license-issue");
    const rateLimitHeaders = getRateLimitHeaders(rateLimit);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many license requests." },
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

    const session = await getStripe().checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });
    const subscription = getExpandedSubscription(session);
    const customerId =
      typeof session.customer === "string" ? session.customer : session.customer?.id;

    if (
      session.mode !== "subscription" ||
      !["paid", "no_payment_required"].includes(session.payment_status) ||
      session.metadata?.underverse_product !== PRO_PRODUCT_METADATA_VALUE ||
      !customerId ||
      !isActiveProSubscription(subscription)
    ) {
      return NextResponse.json(
        { error: "The Pro subscription is not active." },
        { status: 403, headers: { ...rateLimitHeaders, "Cache-Control": "no-store" } },
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const npmUsername = getNpmUsername(session);
    const syncInput = mapStripeSubscription(subscription, {
      stripeEventCreated: now,
      checkoutSessionId: session.id,
      npmUsername,
      customerEmail: session.customer_details?.email,
    });
    if (!syncInput) {
      return NextResponse.json(
        { error: "The Pro subscription is not active." },
        { status: 403, headers: { ...rateLimitHeaders, "Cache-Control": "no-store" } },
      );
    }
    const storedSubscription = await syncProSubscription(syncInput);
    const licenseId = `lic_${randomUUID().replaceAll("-", "")}`;
    const claims: ProLicenseClaims = {
      version: 1,
      licenseId,
      customerId,
      subscriptionId: subscription.id,
      npmUsername,
      features: storedSubscription.features,
      issuedAt: now,
      expiresAt: now + getLicenseLifetimeInSeconds(),
    };
    const licenseKey = issueProLicense(claims, requireServerEnv("PRO_LICENSE_SIGNING_SECRET"));
    await recordLicenseIssuance({
      licenseId,
      licenseFingerprint: fingerprintProLicense(licenseKey),
      subscriptionId: subscription.id,
      issuedAt: new Date(claims.issuedAt * 1000),
      expiresAt: new Date(claims.expiresAt * 1000),
    });

    return NextResponse.json(
      { licenseKey, entitlement: toProEntitlement(claims, subscription) },
      { headers: { ...rateLimitHeaders, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to issue an Underverse Pro license:", error);
    return NextResponse.json(
      { error: "The Pro license could not be issued." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
