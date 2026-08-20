#!/usr/bin/env node

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

function run(command, options = {}) {
  console.log(`$ ${command}`);
  return execSync(command, { stdio: "inherit", ...options });
}

function parseArgs(argv) {
  const result = { bump: "patch", tag: null };
  for (const argument of argv.slice(2)) {
    if (["patch", "minor", "major", "prerelease", "prepatch", "preminor", "premajor"].includes(argument)) {
      result.bump = argument;
    } else if (argument.startsWith("--tag=")) {
      result.tag = argument.slice("--tag=".length);
    }
  }
  return result;
}

function removeTarballs(packageDirectory) {
  for (const filename of fs.readdirSync(packageDirectory)) {
    if (filename.endsWith(".tgz")) {
      fs.unlinkSync(path.join(packageDirectory, filename));
      console.log(`Removed tarball: ${filename}`);
    }
  }
}

async function main() {
  const packageDirectory = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
  process.chdir(packageDirectory);

  const { bump, tag } = parseArgs(process.argv);
  console.log(`Release starting in ${packageDirectory}`);

  try {
    run("npm whoami");
  } catch {
    console.error("Not logged in to npm. Run `npm login` before releasing locally.");
    process.exit(1);
  }

  removeTarballs(packageDirectory);
  run(`npm version ${bump} --no-git-tag-version`);
  run("npm run build");
  run(`npm publish --access public${tag ? ` --tag ${tag}` : ""}`);
  removeTarballs(packageDirectory);

  console.log("Release completed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
