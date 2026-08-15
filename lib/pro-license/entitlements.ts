import type { ProDatabase, ProTransaction } from "./database.ts";
import { getProDatabase } from "./database.ts";

export type ProSubscriptionRecord = {
  subscriptionId: string;
  customerId: string;
  checkoutSessionId: string | null;
  npmUsername: string | null;
  status: string;
  features: string[];
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  lastSyncedAt: Date;
};

export type ProSubscriptionSyncInput = {
  subscriptionId: string;
  customerId: string;
  customerEmail?: string | null;
  checkoutSessionId?: string | null;
  npmUsername?: string | null;
  status: string;
  features: string[];
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  stripeEventId?: string | null;
  stripeEventCreated: number;
};

type SubscriptionRow = {
  subscription_id: string;
  customer_id: string;
  checkout_session_id: string | null;
  npm_username: string | null;
  status: string;
  features: string[];
  current_period_end: Date;
  cancel_at_period_end: boolean;
  last_synced_at: Date;
};

type Queryable = ProDatabase | ProTransaction;

function mapSubscription(row: SubscriptionRow): ProSubscriptionRecord {
  return {
    subscriptionId: row.subscription_id,
    customerId: row.customer_id,
    checkoutSessionId: row.checkout_session_id,
    npmUsername: row.npm_username,
    status: row.status,
    features: row.features,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    lastSyncedAt: row.last_synced_at,
  };
}

export async function syncProSubscription(
  input: ProSubscriptionSyncInput,
  sql: Queryable = getProDatabase(),
): Promise<ProSubscriptionRecord> {
  await sql`
    INSERT INTO pro_customers (stripe_customer_id, email)
    VALUES (${input.customerId}, ${input.customerEmail ?? null})
    ON CONFLICT (stripe_customer_id) DO UPDATE SET
      email = COALESCE(EXCLUDED.email, pro_customers.email),
      updated_at = now()
  `;

  const [row] = await sql<SubscriptionRow[]>`
    INSERT INTO pro_subscriptions (
      stripe_subscription_id,
      stripe_customer_id,
      checkout_session_id,
      npm_username,
      status,
      features,
      current_period_end,
      cancel_at_period_end,
      latest_stripe_event_id,
      stripe_event_created
    ) VALUES (
      ${input.subscriptionId},
      ${input.customerId},
      ${input.checkoutSessionId ?? null},
      ${input.npmUsername ?? null},
      ${input.status},
      ${input.features},
      ${input.currentPeriodEnd},
      ${input.cancelAtPeriodEnd},
      ${input.stripeEventId ?? null},
      ${input.stripeEventCreated}
    )
    ON CONFLICT (stripe_subscription_id) DO UPDATE SET
      stripe_customer_id = CASE
        WHEN EXCLUDED.stripe_event_created >= pro_subscriptions.stripe_event_created
          THEN EXCLUDED.stripe_customer_id
        ELSE pro_subscriptions.stripe_customer_id
      END,
      checkout_session_id = COALESCE(EXCLUDED.checkout_session_id, pro_subscriptions.checkout_session_id),
      npm_username = COALESCE(EXCLUDED.npm_username, pro_subscriptions.npm_username),
      status = CASE
        WHEN EXCLUDED.stripe_event_created >= pro_subscriptions.stripe_event_created
          THEN EXCLUDED.status
        ELSE pro_subscriptions.status
      END,
      features = CASE
        WHEN EXCLUDED.stripe_event_created >= pro_subscriptions.stripe_event_created
          THEN EXCLUDED.features
        ELSE pro_subscriptions.features
      END,
      current_period_end = CASE
        WHEN EXCLUDED.stripe_event_created >= pro_subscriptions.stripe_event_created
          THEN EXCLUDED.current_period_end
        ELSE pro_subscriptions.current_period_end
      END,
      cancel_at_period_end = CASE
        WHEN EXCLUDED.stripe_event_created >= pro_subscriptions.stripe_event_created
          THEN EXCLUDED.cancel_at_period_end
        ELSE pro_subscriptions.cancel_at_period_end
      END,
      latest_stripe_event_id = CASE
        WHEN EXCLUDED.stripe_event_created >= pro_subscriptions.stripe_event_created
          THEN EXCLUDED.latest_stripe_event_id
        ELSE pro_subscriptions.latest_stripe_event_id
      END,
      stripe_event_created = GREATEST(
        EXCLUDED.stripe_event_created,
        pro_subscriptions.stripe_event_created
      ),
      last_synced_at = CASE
        WHEN EXCLUDED.stripe_event_created >= pro_subscriptions.stripe_event_created
          THEN now()
        ELSE pro_subscriptions.last_synced_at
      END,
      updated_at = now()
    RETURNING
      stripe_subscription_id AS subscription_id,
      stripe_customer_id AS customer_id,
      checkout_session_id,
      npm_username,
      status,
      features,
      current_period_end,
      cancel_at_period_end,
      last_synced_at
  `;

  if (!row) throw new Error("The Pro subscription could not be persisted.");
  return mapSubscription(row);
}

export async function findProSubscription(
  subscriptionId: string,
  sql: Queryable = getProDatabase(),
): Promise<ProSubscriptionRecord | null> {
  const [row] = await sql<SubscriptionRow[]>`
    SELECT
      stripe_subscription_id AS subscription_id,
      stripe_customer_id AS customer_id,
      checkout_session_id,
      npm_username,
      status,
      features,
      current_period_end,
      cancel_at_period_end,
      last_synced_at
    FROM pro_subscriptions
    WHERE stripe_subscription_id = ${subscriptionId}
  `;
  return row ? mapSubscription(row) : null;
}

export async function recordProAuditLog(
  input: {
    action: string;
    subjectType: string;
    subjectId: string;
    stripeEventId?: string | null;
    metadata?: Record<string, string | number | boolean | null>;
  },
  sql: Queryable = getProDatabase(),
): Promise<void> {
  await sql`
    INSERT INTO pro_audit_logs (
      action,
      subject_type,
      subject_id,
      stripe_event_id,
      metadata
    ) VALUES (
      ${input.action},
      ${input.subjectType},
      ${input.subjectId},
      ${input.stripeEventId ?? null},
      ${sql.json(input.metadata ?? {})}
    )
  `;
}

export async function processStripeEventOnce(
  input: {
    eventId: string;
    eventType: string;
    eventCreated: number;
    payloadSha256: string;
  },
  handler: (sql: ProTransaction) => Promise<void>,
): Promise<"processed" | "duplicate"> {
  return getProDatabase().begin(async (sql) => {
    const inserted = await sql<{ stripe_event_id: string }[]>`
      INSERT INTO pro_stripe_webhook_events (
        stripe_event_id,
        event_type,
        event_created,
        payload_sha256
      ) VALUES (
        ${input.eventId},
        ${input.eventType},
        ${input.eventCreated},
        ${input.payloadSha256}
      )
      ON CONFLICT (stripe_event_id) DO NOTHING
      RETURNING stripe_event_id
    `;
    if (inserted.length === 0) return "duplicate";

    await handler(sql);
    return "processed";
  });
}

export async function recordLicenseIssuance(input: {
  licenseId: string;
  licenseFingerprint: string;
  subscriptionId: string;
  issuedAt: Date;
  expiresAt: Date;
}): Promise<void> {
  const sql = getProDatabase();
  await sql.begin(async (transaction) => {
    await transaction`
      INSERT INTO pro_license_issuances (
        license_id,
        license_fingerprint,
        stripe_subscription_id,
        issued_at,
        expires_at
      ) VALUES (
        ${input.licenseId},
        ${input.licenseFingerprint},
        ${input.subscriptionId},
        ${input.issuedAt},
        ${input.expiresAt}
      )
    `;
    await recordProAuditLog(
      {
        action: "license.issued",
        subjectType: "license",
        subjectId: input.licenseId,
        metadata: { subscriptionId: input.subscriptionId },
      },
      transaction,
    );
  });
}

export async function isLicenseIssuanceActive(input: {
  licenseId: string;
  licenseFingerprint: string;
  subscriptionId: string;
  now: Date;
}): Promise<boolean> {
  const [row] = await getProDatabase()<{ active: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM pro_license_issuances
      WHERE license_id = ${input.licenseId}
        AND license_fingerprint = ${input.licenseFingerprint}
        AND stripe_subscription_id = ${input.subscriptionId}
        AND revoked_at IS NULL
        AND expires_at > ${input.now}
    ) AS active
  `;
  return row?.active === true;
}
