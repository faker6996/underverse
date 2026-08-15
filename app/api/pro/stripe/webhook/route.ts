import { createHash } from "node:crypto";

import type Stripe from "stripe";
import { NextResponse } from "next/server";

import {
  processStripeEventOnce,
  recordProAuditLog,
  syncProSubscription,
} from "@/lib/pro-license/entitlements";
import {
  getNpmUsername,
  getStripe,
  mapStripeSubscription,
  requireServerEnv,
} from "@/lib/pro-license/stripe";

export const runtime = "nodejs";

const HANDLED_EVENT_TYPES = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
]);

function getInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  if (invoice.parent?.type !== "subscription_details") return null;
  const subscription = invoice.parent.subscription_details?.subscription;
  return typeof subscription === "string" ? subscription : subscription?.id ?? null;
}

async function resolveSubscription(event: Stripe.Event): Promise<{
  subscription: Stripe.Subscription;
  checkoutSession?: Stripe.Checkout.Session;
} | null> {
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const checkoutSession = event.data.object;
    const subscriptionId =
      typeof checkoutSession.subscription === "string"
        ? checkoutSession.subscription
        : checkoutSession.subscription?.id;
    if (!subscriptionId) return null;
    const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
    return { subscription, checkoutSession };
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated"
  ) {
    // Stripe does not guarantee webhook delivery order. Re-read current state so two
    // events created in the same second cannot regress the stored subscription.
    return {
      subscription: await getStripe().subscriptions.retrieve(event.data.object.id),
    };
  }

  if (event.type === "customer.subscription.deleted") {
    return { subscription: event.data.object };
  }

  if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    const subscriptionId = getInvoiceSubscriptionId(event.data.object);
    if (!subscriptionId) return null;
    return { subscription: await getStripe().subscriptions.retrieve(subscriptionId) };
  }

  return null;
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Stripe signature is required." }, { status: 400 });
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > 1_048_576) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  const payload = await request.text();
  if (Buffer.byteLength(payload, "utf8") > 1_048_576) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      payload,
      signature,
      requireServerEnv("STRIPE_PRO_WEBHOOK_SECRET"),
    );
  } catch {
    return NextResponse.json({ error: "Webhook signature is invalid." }, { status: 400 });
  }

  try {
    const resolved = HANDLED_EVENT_TYPES.has(event.type)
      ? await resolveSubscription(event)
      : null;
    const result = await processStripeEventOnce(
      {
        eventId: event.id,
        eventType: event.type,
        eventCreated: event.created,
        payloadSha256: createHash("sha256").update(payload).digest("hex"),
      },
      async (sql) => {
        if (!resolved) return;

        const checkoutSession = resolved.checkoutSession;
        const syncInput = mapStripeSubscription(resolved.subscription, {
          stripeEventId: event.id,
          stripeEventCreated: event.created,
          checkoutSessionId: checkoutSession?.id,
          npmUsername: checkoutSession ? getNpmUsername(checkoutSession) : undefined,
          customerEmail: checkoutSession?.customer_details?.email,
        });
        if (!syncInput) return;

        const subscription = await syncProSubscription(syncInput, sql);
        await recordProAuditLog(
          {
            action: `stripe.${event.type}`,
            subjectType: "subscription",
            subjectId: subscription.subscriptionId,
            stripeEventId: event.id,
            metadata: {
              status: subscription.status,
              cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
            },
          },
          sql,
        );
      },
    );

    return NextResponse.json(
      { received: true, duplicate: result === "duplicate" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to process Underverse Pro Stripe webhook:", {
      eventId: event.id,
      eventType: event.type,
      error,
    });
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
