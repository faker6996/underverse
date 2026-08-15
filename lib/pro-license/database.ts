import postgres, { type Sql, type TransactionSql } from "postgres";

type GlobalWithProDatabase = typeof globalThis & {
  __underverseProDatabase?: Sql;
};

const globalWithDatabase = globalThis as GlobalWithProDatabase;

function readIntegerEnvironmentVariable(
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return value;
}

export type ProDatabase = Sql;
export type ProTransaction = TransactionSql;

export function getProDatabase(): ProDatabase {
  if (globalWithDatabase.__underverseProDatabase) {
    return globalWithDatabase.__underverseProDatabase;
  }

  const databaseUrl = process.env.PRO_DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error("PRO_DATABASE_URL is not configured.");

  const protocol = new URL(databaseUrl).protocol;
  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    throw new Error("PRO_DATABASE_URL must use the postgres or postgresql protocol.");
  }

  const database = postgres(databaseUrl, {
    max: readIntegerEnvironmentVariable("PRO_DATABASE_MAX_CONNECTIONS", 5, 1, 20),
    connect_timeout: readIntegerEnvironmentVariable("PRO_DATABASE_CONNECT_TIMEOUT_SECONDS", 10, 1, 30),
    idle_timeout: readIntegerEnvironmentVariable("PRO_DATABASE_IDLE_TIMEOUT_SECONDS", 20, 1, 300),
    max_lifetime: readIntegerEnvironmentVariable("PRO_DATABASE_MAX_LIFETIME_SECONDS", 1800, 60, 7200),
    prepare: process.env.PRO_DATABASE_PREPARE_STATEMENTS !== "false",
  });

  globalWithDatabase.__underverseProDatabase = database;
  return database;
}
