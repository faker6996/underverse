import { defineConfig } from "tsup";
import path from "path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const packageJson = require("./package.json") as {
  peerDependencies?: Record<string, string>;
};
const peerDependencies = Object.keys(packageJson.peerDependencies ?? {});

export default defineConfig({
  entry: {
    index: "src/index.ts",
    ueditor: "src/components/UEditor/index.ts",
    "data-table": "src/components/DataTable/index.ts",
    "calendar-timeline": "src/components/CalendarTimeline.tsx",
  },
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: process.argv.includes("--watch"),
  clean: true,
  tsconfig: "./tsconfig.tsup.json",
  alias: {
    "@": path.resolve(__dirname, "../../"),
  },
  // Keep every peer dependency external. Deriving this list from package.json
  // prevents runtime packages such as TipTap/ProseMirror from being bundled twice
  // when a new peer is added but this build file is not updated.
  external: [...peerDependencies, "@tanstack/react-virtual"],
  esbuildOptions(options) {
    options.jsx = "automatic";
    options.jsxImportSource = "react";
    // Emit vi/ko/ja strings as UTF-8 instead of \uXXXX escapes (up to 2x smaller for CJK).
    options.charset = "utf8";
  },
  // Include JSON files (locales)
  loader: {
    ".json": "json",
  },
  // tsup keeps producing the bundled CommonJS output and the declaration files. The ESM output is
  // then replaced by a module-preserving build (one file per source module, `"use client"` only
  // where needed) so bundlers that tree-shake per module (Turbopack, webpack) can drop unused
  // components. See scripts/build-esm-modules.mjs.
  async onSuccess() {
    // @ts-expect-error -- plain .mjs build script without type declarations
    const { buildEsmModules } = await import("./scripts/build-esm-modules.mjs");
    await buildEsmModules();
  },
});
