#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(
  fs.readFileSync(path.join(packageDirectory, "package.json"), "utf8"),
);
const npmrc = fs.readFileSync(path.join(packageDirectory, ".npmrc"), "utf8");
const errors = [];

if (packageJson.name !== "@underverse-ui/pro") {
  errors.push("Package name must remain @underverse-ui/pro.");
}
if (packageJson.private === true) {
  errors.push('The npm "private" flag blocks all publishing; use restricted access instead.');
}
if (packageJson.license !== "UNLICENSED") {
  errors.push('license must remain "UNLICENSED" until commercial terms are approved.');
}
if (packageJson.publishConfig?.access !== "restricted") {
  errors.push('publishConfig.access must be "restricted".');
}
if (packageJson.publishConfig?.registry !== "https://registry.npmjs.org/") {
  errors.push("publishConfig.registry must target the approved npm registry.");
}
for (const subpath of ["./calendar-timeline", "./data-table", "./license", "./ueditor"]) {
  if (!packageJson.exports?.[subpath]) errors.push(`Missing required Pro export ${subpath}.`);
}
if (!npmrc.includes("access=restricted")) {
  errors.push(".npmrc must default to restricted access.");
}
if (npmrc.includes("_authToken") || npmrc.includes("npm_")) {
  errors.push(".npmrc must not contain an npm authentication token.");
}

const requestedAccess = process.env.npm_config_access;
if (requestedAccess && requestedAccess !== "restricted") {
  errors.push(`npm attempted to override package access with ${JSON.stringify(requestedAccess)}.`);
}

const requestedRegistry = process.env.npm_config_registry?.replace(/\/+$/, "");
if (requestedRegistry && requestedRegistry !== "https://registry.npmjs.org") {
  errors.push(`npm attempted to override the approved registry with ${JSON.stringify(requestedRegistry)}.`);
}

if (errors.length > 0) {
  console.error(`Restricted package verification failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log("Restricted @underverse-ui/pro metadata verified; no npm token is stored.");
