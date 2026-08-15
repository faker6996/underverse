import postgres from "postgres";

const [command, identifier, ...rest] = process.argv.slice(2);
const databaseUrl = process.env.PRO_DATABASE_URL?.trim();
if (!databaseUrl) throw new Error("PRO_DATABASE_URL is not configured.");

const sql = postgres(databaseUrl, {
  max: 1,
  connect_timeout: 10,
  idle_timeout: 5,
  prepare: process.env.PRO_DATABASE_PREPARE_STATEMENTS !== "false",
});

function printUsage() {
  process.stdout.write(
    [
      "Usage:",
      "  npm run ops:pro -- subscription <stripe-subscription-id>",
      "  npm run ops:pro -- revoke-license <license-id> <reason>",
      "  npm run ops:pro -- prune-rate-limits",
      "",
    ].join("\n"),
  );
}

try {
  if (command === "subscription" && identifier) {
    const rows = await sql`
      SELECT
        stripe_subscription_id,
        stripe_customer_id,
        checkout_session_id,
        npm_username,
        status,
        features,
        current_period_end,
        cancel_at_period_end,
        last_synced_at,
        updated_at
      FROM pro_subscriptions
      WHERE stripe_subscription_id = ${identifier}
    `;
    process.stdout.write(`${JSON.stringify(rows[0] ?? null, null, 2)}\n`);
  } else if (command === "revoke-license" && identifier && rest.length > 0) {
    const reason = rest.join(" ").trim();
    if (reason.length < 3 || reason.length > 500) {
      throw new Error("The revoke reason must contain between 3 and 500 characters.");
    }

    const rows = await sql.begin(async (transaction) => {
      const revoked = await transaction`
        UPDATE pro_license_issuances
        SET revoked_at = COALESCE(revoked_at, now()), revoke_reason = ${reason}
        WHERE license_id = ${identifier}
        RETURNING license_id, stripe_subscription_id, revoked_at
      `;
      if (revoked.length > 0) {
        await transaction`
          INSERT INTO pro_audit_logs (action, subject_type, subject_id, metadata)
          VALUES (
            'license.revoked',
            'license',
            ${identifier},
            ${transaction.json({ reason })}
          )
        `;
      }
      return revoked;
    });
    if (rows.length === 0) throw new Error(`License ${identifier} was not found.`);
    process.stdout.write(`${JSON.stringify(rows[0], null, 2)}\n`);
  } else if (command === "prune-rate-limits" && !identifier) {
    const result = await sql`
      DELETE FROM pro_rate_limits WHERE expires_at < now() - interval '1 day'
    `;
    process.stdout.write(`Deleted ${result.count} expired rate-limit rows.\n`);
  } else {
    printUsage();
    process.exitCode = 1;
  }
} finally {
  await sql.end({ timeout: 5 });
}
