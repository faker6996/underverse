import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

const databaseUrl = process.env.PRO_DATABASE_URL?.trim();
if (!databaseUrl) throw new Error("PRO_DATABASE_URL is not configured.");

const migrationsDirectory = fileURLToPath(new URL("../db/migrations/", import.meta.url));
const sql = postgres(databaseUrl, {
  max: 1,
  connect_timeout: 10,
  idle_timeout: 5,
  max_lifetime: 60,
  prepare: process.env.PRO_DATABASE_PREPARE_STATEMENTS !== "false",
});

try {
  await sql`SELECT pg_advisory_lock(hashtext('underverse_pro_schema_migrations'))`;
  await sql`
    CREATE TABLE IF NOT EXISTS pro_schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `;

  const migrationNames = (await readdir(migrationsDirectory))
    .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/i.test(name))
    .sort();

  for (const name of migrationNames) {
    const [existing] = await sql`
      SELECT name FROM pro_schema_migrations WHERE name = ${name}
    `;
    if (existing) continue;

    await sql.begin(async (transaction) => {
      await transaction.file(new URL(`../db/migrations/${name}`, import.meta.url));
      await transaction`
        INSERT INTO pro_schema_migrations (name) VALUES (${name})
      `;
    });
    process.stdout.write(`Applied ${name}\n`);
  }
} finally {
  await sql`SELECT pg_advisory_unlock(hashtext('underverse_pro_schema_migrations'))`.catch(() => {});
  await sql.end({ timeout: 5 });
}
