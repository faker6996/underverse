#!/usr/bin/env node

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_NAME = "@underverse-ui/underverse";
const SOURCE_VERSION = "2.0.23";
const RELEASE_VERSION = "2.0.24";
const SOURCE_SPEC = `${PACKAGE_NAME}@${SOURCE_VERSION}`;
const SOURCE_INTEGRITY =
  "sha512-MidImUBTYLBXfgLVUPrg0UvZqYpUkG4JEQ5Z/axgwwDYu4L7WiEnmbhtYLCTshe1ePwHvc0fInAyBPoGVVHgFg==";
const REGISTRY = "https://registry.npmjs.org/";
const DOCS_URL = "https://underverse.infiniq.com.vn/en/docs/underverse";
const SCRIPT_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = resolve(SCRIPT_DIRECTORY, "..");
const README_TEMPLATE = join(
  REPOSITORY_ROOT,
  "packages/underverse/public-release/README.md",
);
const OUTPUT_DIRECTORY = join(
  REPOSITORY_ROOT,
  `.artifacts/underverse-public-readme-${RELEASE_VERSION}`,
);
const EXPECTED_SOURCE_TARBALL = `underverse-ui-underverse-${SOURCE_VERSION}.tgz`;
const EXPECTED_RELEASE_TARBALL = `underverse-ui-underverse-${RELEASE_VERSION}.tgz`;
const ALLOWED_CHANGED_FILES = new Set([
  "CHANGELOG.md",
  "README.md",
  "api-reference.json",
  "package.json",
]);
const REQUIRED_RUNTIME_FILES = [
  "LICENSE",
  "dist/index.cjs",
  "dist/index.d.ts",
  "dist/index.js",
  "dist/ueditor.cjs",
  "dist/ueditor.d.ts",
  "dist/ueditor.js",
  "scripts/copy-emojis.mjs",
  "scripts/copy-stickers.mjs",
];

function fail(message) {
  throw new Error(message);
}

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
    stdio: ["ignore", "pipe", "inherit"],
    ...options,
  }).trim();
}

function hashBuffer(algorithm, value) {
  return createHash(algorithm).update(value).digest("base64");
}

function hashFile(algorithm, path) {
  return hashBuffer(algorithm, readFileSync(path));
}

function listFiles(directory) {
  const files = [];

  function visit(currentDirectory) {
    for (const entry of readdirSync(currentDirectory, { withFileTypes: true })) {
      const absolutePath = join(currentDirectory, entry.name);
      if (entry.isDirectory()) {
        visit(absolutePath);
      } else if (entry.isFile()) {
        files.push(relative(directory, absolutePath).split("\\").join("/"));
      } else {
        fail(`Unexpected non-file package entry: ${absolutePath}`);
      }
    }
  }

  visit(directory);
  return files.sort();
}

function createFileHashMap(directory) {
  return new Map(
    listFiles(directory).map((path) => [
      path,
      hashFile("sha256", join(directory, path)),
    ]),
  );
}

function createRuntimeDigest(directory) {
  const hash = createHash("sha256");
  for (const path of listFiles(directory)) {
    if (ALLOWED_CHANGED_FILES.has(path)) continue;
    hash.update(path);
    hash.update("\0");
    hash.update(readFileSync(join(directory, path)));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function assertSameFileSet(sourceDirectory, releaseDirectory) {
  const sourceFiles = listFiles(sourceDirectory);
  const releaseFiles = listFiles(releaseDirectory);
  if (JSON.stringify(sourceFiles) !== JSON.stringify(releaseFiles)) {
    const sourceSet = new Set(sourceFiles);
    const releaseSet = new Set(releaseFiles);
    const removed = sourceFiles.filter((path) => !releaseSet.has(path));
    const added = releaseFiles.filter((path) => !sourceSet.has(path));
    fail(
      `Release file set differs from ${SOURCE_SPEC}. Added: ${added.join(", ") || "none"}; removed: ${removed.join(", ") || "none"}.`,
    );
  }
}

function assertOnlyApprovedFilesChanged(beforeHashes, afterHashes) {
  for (const [path, beforeHash] of beforeHashes) {
    const afterHash = afterHashes.get(path);
    if (afterHash === undefined) fail(`Release removed source file ${path}.`);
    if (beforeHash !== afterHash && !ALLOWED_CHANGED_FILES.has(path)) {
      fail(`Release unexpectedly changed runtime file ${path}.`);
    }
  }
}

function updateReleaseMetadata(packageDirectory) {
  const packageJsonPath = join(packageDirectory, "package.json");
  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

  if (packageJson.name !== PACKAGE_NAME || packageJson.version !== SOURCE_VERSION) {
    fail(`Downloaded package identity does not match ${SOURCE_SPEC}.`);
  }
  if (packageJson.license !== "MIT") {
    fail(`${SOURCE_SPEC} no longer reports the expected MIT license.`);
  }
  if (packageJson.private === true) {
    fail(`${SOURCE_SPEC} unexpectedly reports private package metadata.`);
  }

  packageJson.version = RELEASE_VERSION;
  packageJson.description =
    "Underverse UI Free — typed React components for data, scheduling, forms, overlays, and rich-text editing";
  packageJson.homepage = DOCS_URL;
  packageJson.license = "MIT";
  packageJson.publishConfig = {
    access: "public",
    registry: REGISTRY,
  };
  packageJson.scripts = {
    postinstall: packageJson.scripts?.postinstall,
  };
  packageJson.keywords = [
    "react",
    "nextjs",
    "typescript",
    "ui",
    "components",
    "data-table",
    "rich-text-editor",
    "calendar",
    "tailwind",
    "i18n",
  ];
  packageJson.underverseRelease = {
    kind: "documentation-only",
    sourceVersion: SOURCE_VERSION,
    sourceIntegrity: SOURCE_INTEGRITY,
    runtimeChanged: false,
  };
  delete packageJson.private;
  delete packageJson.repository;
  delete packageJson.bugs;
  delete packageJson.devDependencies;

  if (!packageJson.scripts.postinstall) {
    fail(`${SOURCE_SPEC} is missing the runtime asset postinstall script.`);
  }

  writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);
  copyFileSync(README_TEMPLATE, join(packageDirectory, "README.md"));

  const apiReferencePath = join(packageDirectory, "api-reference.json");
  const apiReference = JSON.parse(readFileSync(apiReferencePath, "utf8"));
  if (apiReference.package !== PACKAGE_NAME || apiReference.version !== SOURCE_VERSION) {
    fail(`api-reference.json does not match ${SOURCE_SPEC}.`);
  }
  apiReference.version = RELEASE_VERSION;
  writeFileSync(apiReferencePath, `${JSON.stringify(apiReference, null, 2)}\n`);

  const changelogPath = join(packageDirectory, "CHANGELOG.md");
  const changelog = readFileSync(changelogPath, "utf8");
  const releaseEntry = [
    "# Changelog",
    "",
    `## [${RELEASE_VERSION}] - 2026-08-16`,
    "",
    "### Documentation",
    "",
    `- Refreshed the npm package page with current public documentation links.`,
    `- Reused the exact runtime, type declarations, assets, and MIT license from ${SOURCE_VERSION}; no component behavior changed.`,
    "",
    "",
  ].join("\n");
  const updatedChangelog = changelog.startsWith("# Changelog\n")
    ? `${releaseEntry}${changelog.slice("# Changelog\n".length).replace(/^\n+/, "")}`
    : `${releaseEntry}${changelog}`;
  writeFileSync(changelogPath, updatedChangelog);
}

function verifyReleasePackage(packageDirectory) {
  const packageJson = JSON.parse(
    readFileSync(join(packageDirectory, "package.json"), "utf8"),
  );
  const readme = readFileSync(join(packageDirectory, "README.md"), "utf8");
  const apiReference = JSON.parse(
    readFileSync(join(packageDirectory, "api-reference.json"), "utf8"),
  );

  if (packageJson.name !== PACKAGE_NAME || packageJson.version !== RELEASE_VERSION) {
    fail(`Release tarball identity must be ${PACKAGE_NAME}@${RELEASE_VERSION}.`);
  }
  if (packageJson.private !== undefined) {
    fail("Release package must not contain the npm private flag.");
  }
  if (packageJson.license !== "MIT") {
    fail("Release package must preserve the source artifact MIT license.");
  }
  if (
    packageJson.publishConfig?.access !== "public" ||
    packageJson.publishConfig?.registry !== REGISTRY
  ) {
    fail("Release package must target public access on the approved npm registry.");
  }
  if (packageJson.repository || packageJson.bugs) {
    fail("Release metadata must not link public npm users to the private repository.");
  }
  if (packageJson.devDependencies) {
    fail("Release package must not expose unavailable development dependencies.");
  }
  if (Object.keys(packageJson.scripts ?? {}).join(",") !== "postinstall") {
    fail("Release package may expose only the runtime postinstall lifecycle script.");
  }
  if (
    packageJson.underverseRelease?.kind !== "documentation-only" ||
    packageJson.underverseRelease?.sourceVersion !== SOURCE_VERSION ||
    packageJson.underverseRelease?.sourceIntegrity !== SOURCE_INTEGRITY ||
    packageJson.underverseRelease?.runtimeChanged !== false
  ) {
    fail("Release lineage metadata is missing or invalid.");
  }
  if (apiReference.version !== RELEASE_VERSION) {
    fail("api-reference.json must report the documentation-only release version.");
  }

  for (const requiredText of [
    "Underverse UI Free",
    "documentation-only registry refresh",
    "runtime JavaScript",
    DOCS_URL,
  ]) {
    if (!readme.includes(requiredText)) {
      fail(`Release README is missing required text: ${requiredText}`);
    }
  }
  for (const forbiddenText of [
    "github.com/faker6996/underverse",
    "raw.githubusercontent.com/faker6996/underverse",
    "private, internal package",
  ]) {
    if (readme.includes(forbiddenText)) {
      fail(`Release README contains forbidden private-repository text: ${forbiddenText}`);
    }
  }
  for (const requiredFile of REQUIRED_RUNTIME_FILES) {
    if (!existsSync(join(packageDirectory, requiredFile))) {
      fail(`Release package is missing required runtime file ${requiredFile}.`);
    }
  }
  for (const forbiddenDirectory of ["src", "tests", "node_modules"]) {
    if (existsSync(join(packageDirectory, forbiddenDirectory))) {
      fail(`Release package unexpectedly contains ${forbiddenDirectory}/.`);
    }
  }
}

async function assertReleaseVersionAvailable() {
  const packagePath = encodeURIComponent(PACKAGE_NAME);
  const response = await fetch(`${REGISTRY}${packagePath}/${RELEASE_VERSION}`, {
    headers: { accept: "application/json" },
  });
  if (response.ok) {
    fail(`${PACKAGE_NAME}@${RELEASE_VERSION} already exists on npm.`);
  }
  if (response.status !== 404) {
    fail(`Could not confirm npm version availability: HTTP ${response.status}.`);
  }
}

async function main() {
  if (!existsSync(README_TEMPLATE)) fail(`Missing README template: ${README_TEMPLATE}`);
  await assertReleaseVersionAvailable();

  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), "underverse-public-readme-release-"),
  );
  const sourceDirectory = join(temporaryDirectory, "source");
  const releaseExtractionDirectory = join(temporaryDirectory, "release-check");

  try {
    mkdirSync(sourceDirectory, { recursive: true });
    run("npm", [
      "pack",
      SOURCE_SPEC,
      "--pack-destination",
      sourceDirectory,
      "--ignore-scripts",
      "--silent",
    ]);

    const sourceTarball = join(sourceDirectory, EXPECTED_SOURCE_TARBALL);
    if (!existsSync(sourceTarball)) {
      fail(`npm did not create the expected source tarball ${EXPECTED_SOURCE_TARBALL}.`);
    }
    const actualSourceIntegrity = `sha512-${hashFile("sha512", sourceTarball)}`;
    if (actualSourceIntegrity !== SOURCE_INTEGRITY) {
      fail(
        `Source integrity mismatch. Expected ${SOURCE_INTEGRITY}; received ${actualSourceIntegrity}.`,
      );
    }

    run("tar", ["-xzf", sourceTarball, "-C", sourceDirectory]);
    const sourcePackageDirectory = join(sourceDirectory, "package");
    const beforeHashes = createFileHashMap(sourcePackageDirectory);
    const sourceRuntimeDigest = createRuntimeDigest(sourcePackageDirectory);

    updateReleaseMetadata(sourcePackageDirectory);
    const afterHashes = createFileHashMap(sourcePackageDirectory);
    assertOnlyApprovedFilesChanged(beforeHashes, afterHashes);
    verifyReleasePackage(sourcePackageDirectory);

    rmSync(OUTPUT_DIRECTORY, { recursive: true, force: true });
    mkdirSync(OUTPUT_DIRECTORY, { recursive: true });
    run("npm", [
      "pack",
      sourcePackageDirectory,
      "--pack-destination",
      OUTPUT_DIRECTORY,
      "--ignore-scripts",
      "--silent",
    ]);

    const releaseTarball = join(OUTPUT_DIRECTORY, EXPECTED_RELEASE_TARBALL);
    if (!existsSync(releaseTarball)) {
      fail(`npm did not create the expected release tarball ${EXPECTED_RELEASE_TARBALL}.`);
    }

    mkdirSync(releaseExtractionDirectory, { recursive: true });
    run("tar", ["-xzf", releaseTarball, "-C", releaseExtractionDirectory]);
    const releasePackageDirectory = join(releaseExtractionDirectory, "package");
    verifyReleasePackage(releasePackageDirectory);
    assertSameFileSet(sourcePackageDirectory, releasePackageDirectory);

    const releaseRuntimeDigest = createRuntimeDigest(releasePackageDirectory);
    if (releaseRuntimeDigest !== sourceRuntimeDigest) {
      fail("Release runtime digest differs from the pinned 2.0.23 source artifact.");
    }

    const manifest = {
      package: PACKAGE_NAME,
      releaseVersion: RELEASE_VERSION,
      releaseKind: "documentation-only",
      source: {
        version: SOURCE_VERSION,
        spec: SOURCE_SPEC,
        integrity: SOURCE_INTEGRITY,
      },
      releaseTarball: {
        file: EXPECTED_RELEASE_TARBALL,
        bytes: statSync(releaseTarball).size,
        sha512: `sha512-${hashFile("sha512", releaseTarball)}`,
      },
      runtime: {
        changed: false,
        sha256: releaseRuntimeDigest,
      },
      changedFiles: [...ALLOWED_CHANGED_FILES].sort(),
      fileCount: listFiles(releasePackageDirectory).length,
      generatedAt: new Date().toISOString(),
    };
    writeFileSync(
      join(OUTPUT_DIRECTORY, "release-manifest.json"),
      `${JSON.stringify(manifest, null, 2)}\n`,
    );

    process.stdout.write(
      [
        `Prepared ${PACKAGE_NAME}@${RELEASE_VERSION}.`,
        `Source integrity verified: ${SOURCE_INTEGRITY}`,
        `Runtime payload unchanged: ${releaseRuntimeDigest}`,
        `Tarball: ${releaseTarball}`,
        `Manifest: ${join(OUTPUT_DIRECTORY, "release-manifest.json")}`,
        "No package was uploaded to npm.",
        "",
      ].join("\n"),
    );
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
