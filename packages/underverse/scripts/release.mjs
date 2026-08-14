#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const packageDirectory = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(packageDirectory, "package.json"), "utf8"));

const errors = [];

if (packageJson.private !== true) {
  errors.push('package.json must contain "private": true');
}

if (Object.hasOwn(packageJson, "license")) {
  errors.push("package.json must not declare a license until the owner approves one");
}

if (packageJson.publishConfig?.access !== "restricted") {
  errors.push('publishConfig.access must be "restricted"');
}

if (packageJson.publishConfig?.registry !== "https://registry.npmjs.org/") {
  errors.push("publishConfig.registry must target the approved scoped registry");
}

if (packageJson.scripts?.prepublishOnly !== "node ./scripts/block-publish.mjs") {
  errors.push("prepublishOnly must keep the local publish blocker enabled");
}

if (errors.length > 0) {
  console.error(`Private package verification failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log("Private package metadata verified. Automated publishing is disabled.");
