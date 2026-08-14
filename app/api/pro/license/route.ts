import type Stripe from "stripe";
import { NextResponse } from "next/server";

import { issueProLicense } from "@/lib/pro-license/token";
import {
  getLicenseLifetimeInSeconds,
  getNpmUsername,
  getProFeatures,
  getStripe,
  isActiveProSubscription,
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
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const claims: ProLicenseClaims = {
      version: 1,
      customerId,
      subscriptionId: subscription.id,
      npmUsername: getNpmUsername(session),
      features: getProFeatures(),
      issuedAt: now,
      expiresAt: now + getLicenseLifetimeInSeconds(),
    };
    const licenseKey = issueProLicense(claims, requireServerEnv("PRO_LICENSE_SIGNING_SECRET"));

    return NextResponse.json(
      { licenseKey, entitlement: toProEntitlement(claims, subscription) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to issue an Underverse Pro license:", error);
    return NextResponse.json(
      { error: "The Pro license could not be issued." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
