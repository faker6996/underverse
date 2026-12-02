#!/usr/bin/env node
/**
 * Tree-shaking guard for the package root entry.
 *
 * Bundles a "typical public page" consumer with esbuild (ESM, minified, metafile) and fails when
 * heavy modules (TipTap/ProseMirror/lowlight/highlight.js, or the UEditor, DataTable,
 * CalendarTimeline, EmojiPicker, Calendar modules) leak into the output, or when the gzip size
 * exceeds the budget. `react` and `react-dom` are external and therefore not counted.
 *
 * Usage: node scripts/check-treeshake.mjs [--json]
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const rootArgIndex = process.argv.indexOf("--root");
// `--root <dir>` checks another build of the package (e.g. an older release) instead of this one.
const packageRoot = rootArgIndex > -1
  ? path.resolve(process.argv[rootArgIndex + 1])
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"));
const packageName = packageJson.name;

const GZIP_BUDGET_BYTES = 150 * 1024;

const FORBIDDEN_INPUTS = [
  [/node_modules\/@tiptap\//, "@tiptap/*"],
  [/node_modules\/prosemirror-/, "prosemirror-*"],
  [/node_modules\/lowlight\//, "lowlight"],
  [/node_modules\/highlight\.js\//, "highlight.js"],
  [/dist\/components\/UEditor\//, "UEditor module"],
  [/dist\/components\/DataTable\//, "DataTable module"],
  [/dist\/components\/CalendarTimeline/, "CalendarTimeline module"],
  [/dist\/components\/EmojiPicker\.js$/, "EmojiPicker module"],
  [/dist\/components\/Calendar\.js$/, "Calendar module"],
  [/dist\/components\/Chart/i, "Charts module"],
  // A monolithic build bundles everything into dist/index.js or dist/chunk-*.js; flag the chunks.
  [/dist\/chunk-[A-Z0-9]+\.js$/, "monolithic chunk (build is not module-preserving)"],
];

const SCENARIOS = [
  {
    name: "public-page",
    source: `import { Button, Modal, Pagination, Breadcrumb, SearchInput, ToastProvider, useToast, cn } from ${JSON.stringify(packageName)};
console.log(Button, Modal, Pagination, Breadcrumb, SearchInput, ToastProvider, useToast, cn);`,
    budget: GZIP_BUDGET_BYTES,
  },
  {
    name: "button-only",
    source: `import { Button } from ${JSON.stringify(packageName)}; console.log(Button);`,
    budget: GZIP_BUDGET_BYTES,
  },
  {
    name: "cn-only",
    source: `import { cn } from ${JSON.stringify(packageName)}; console.log(cn);`,
    // cn = clsx + tailwind-merge; keep it small and React-free.
    budget: 15 * 1024,
    forbidReact: true,
  },
];

const EXTERNAL = ["react", "react-dom", "react/*", "react-dom/*"];

async function bundle({ name, source }) {
  const result = await build({
    stdin: { contents: source, loader: "js", resolveDir: packageRoot, sourcefile: `${name}.js` },
    bundle: true,
    format: "esm",
    minify: true,
    charset: "utf8",
    metafile: true,
    platform: "browser",
    external: EXTERNAL,
    // Mirror what Next.js/webpack does for client bundles.
    conditions: ["browser", "import", "module", "default"],
    define: { "process.env.NODE_ENV": '"production"' },
    // The monorepo tsconfig maps the package name to src/; ignore it so the published dist/ is measured.
    tsconfigRaw: "{}",
    write: false,
    logLevel: "silent",
    outfile: path.join(packageRoot, `.treeshake-${name}.js`),
  });
  const code = result.outputFiles[0].contents;
  // `metafile.inputs` lists every file esbuild *parsed* (it still walks re-exports that
  // `sideEffects: false` lets it drop). `outputs[*].inputs` lists the modules that actually
  // ended up in the bundle — that is what a consumer downloads, so the guard checks it.
  const bundled = Object.values(result.metafile.outputs).flatMap((output) => Object.keys(output.inputs));
  return {
    bytes: code.byteLength,
    gzip: gzipSync(code, { level: 9 }).byteLength,
    parsed: Object.keys(result.metafile.inputs).length,
    inputs: [...new Set(bundled)],
  };
}

const jsonOutput = process.argv.includes("--json");
const report = [];
const failures = [];

for (const scenario of SCENARIOS) {
  const result = await bundle(scenario);
  const leaked = [];
  for (const input of result.inputs) {
    for (const [pattern, label] of FORBIDDEN_INPUTS) {
      if (pattern.test(input)) leaked.push(`${label}: ${input}`);
    }
    if (scenario.forbidReact && /dist\/(components|contexts|hooks)\//.test(input)) {
      leaked.push(`React module in cn-only bundle: ${input}`);
    }
  }
  report.push({
    name: scenario.name,
    bytes: result.bytes,
    gzip: result.gzip,
    inputs: result.inputs.length,
    parsed: result.parsed,
    leaked: leaked.length,
    packageModules: result.inputs.filter((input) => input.startsWith("dist/")).sort(),
  });
  if (leaked.length) failures.push(`[${scenario.name}] heavy modules leaked:\n  - ${[...new Set(leaked)].slice(0, 40).join("\n  - ")}`);
  if (result.gzip > scenario.budget) {
    failures.push(`[${scenario.name}] gzip ${(result.gzip / 1024).toFixed(1)}KB exceeds budget ${(scenario.budget / 1024).toFixed(1)}KB`);
  }
}

if (jsonOutput) {
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const r of report) {
    console.log(
      `[check:treeshake] ${r.name.padEnd(12)} raw=${(r.bytes / 1024).toFixed(1)}KB gzip=${(r.gzip / 1024).toFixed(1)}KB bundled-inputs=${r.inputs} parsed-inputs=${r.parsed} leaked=${r.leaked}`,
    );
  }
}

assert.equal(failures.length, 0, `\n${failures.join("\n")}`);
console.log("[check:treeshake] OK");
