#!/usr/bin/env node
import { spawnSync } from "node:child_process";

const TEAM = "@underverse-ui:pro-customers";
const PACKAGE = "@underverse-ui/pro";
const args = process.argv.slice(2);
const dryRunIndex = args.indexOf("--dry-run");
const dryRun = dryRunIndex !== -1;
if (dryRun) args.splice(dryRunIndex, 1);

const [command, username] = args;

function runNpm(npmArgs) {
  if (dryRun) {
    console.log(`[dry-run] npm ${npmArgs.map((value) => JSON.stringify(value)).join(" ")}`);
    return;
  }

  const result = spawnSync("npm", npmArgs, { stdio: "inherit", shell: false });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (command === "setup" && !username) {
  runNpm(["team", "create", TEAM]);
  runNpm(["access", "grant", "read-only", TEAM, PACKAGE]);
  process.exit(0);
}

if (!username || !/^[a-z0-9][a-z0-9._-]{0,213}$/.test(username)) {
  console.error(
    "Usage: npm run access -- setup [--dry-run] | grant <npm-username> [--dry-run] | revoke <npm-username> [--dry-run]",
  );
  process.exit(1);
}

if (command === "grant") {
  runNpm(["team", "add", TEAM, username]);
  runNpm(["access", "grant", "read-only", TEAM, PACKAGE]);
} else if (command === "revoke") {
  runNpm(["team", "rm", TEAM, username]);
} else {
  console.error(`Unknown access command: ${command ?? "(missing)"}`);
  process.exit(1);
}
