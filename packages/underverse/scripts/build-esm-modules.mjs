/**
 * Module-preserving ESM build.
 *
 * tsup still produces the bundled CommonJS output (`dist/*.cjs`) and the rolled-up declaration files
 * (`dist/*.d.ts`, `dist/*.d.cts`). This script then replaces tsup's monolithic ESM output with one ESM
 * file per source module, so bundlers that tree-shake at module granularity (Turbopack, webpack) only
 * load what a consumer actually imports:
 *
 *   src/components/Button.tsx  -> dist/components/Button.js
 *   src/index.ts               -> dist/index.js      (re-exports only)
 *   locales/en.json            -> dist/locales/en.js
 *
 * `"use client"` is emitted on modules that touch React client APIs (see `needsUseClient`) and omitted
 * on pure modules (utils, constants, models, re-export barrels) so React Server Components can import
 * them.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(packageRoot, "src");
const localesDir = path.join(packageRoot, "locales");
const distDir = path.join(packageRoot, "dist");

/** Public subpath entries -> source module they expose. */
const SUBPATH_ENTRIES = {
  ueditor: "components/UEditor/index",
  "data-table": "components/DataTable/index",
  "calendar-timeline": "components/CalendarTimeline",
};

const SOURCE_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js", ".json"];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : walk(full);
    return /\.(tsx?|json)$/.test(entry.name) && !/\.d\.ts$/.test(entry.name) ? [full] : [];
  });
}

/** Output path (relative to dist, without extension) for a source file. */
function outNameFor(file) {
  if (file.startsWith(srcDir + path.sep)) return path.relative(srcDir, file).replace(/\.(tsx?|json)$/, "");
  if (file.startsWith(localesDir + path.sep)) return path.join("locales", path.basename(file, ".json"));
  throw new Error(`[build-esm-modules] Import outside of src/ and locales/: ${file}`);
}

function resolveSourceFile(fromFile, specifier) {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    base,
    ...SOURCE_EXTENSIONS.map((ext) => base + ext),
    ...SOURCE_EXTENSIONS.map((ext) => path.join(base, "index" + ext)),
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
  if (!found) throw new Error(`[build-esm-modules] Cannot resolve "${specifier}" from ${fromFile}`);
  return found;
}

const DIRECTIVE_RE = /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*\s*["']use client["'];?/;
const REACT_RUNTIME_IMPORT_RE = /^\s*import\s+(?!type\b)[^;]*?from\s+["']react(?:-dom)?["']/m;
const CLIENT_API_RE = /\b(?:use[A-Z]\w*|createContext|forwardRef|createPortal)\s*[(<]|\bon[A-Z]\w*=\{|\baddEventListener\(/;

/** True when the source only contains import/export declarations (a barrel). */
function isReExportOnly(source) {
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(DIRECTIVE_RE, "")
    .replace(/export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+["'][^"']+["'];?/g, "")
    .trim();
  return stripped.length === 0;
}

/**
 * A module gets "use client" when it already declares it in source, imports runtime values from
 * React, or calls React client APIs (hooks, context, refs, portals, event handlers). Pure barrels
 * never get it: the modules they re-export carry their own directive.
 */
function needsUseClient(file, source) {
  if (file.endsWith(".json")) return false;
  if (isReExportOnly(source)) return false;
  return DIRECTIVE_RE.test(source) || REACT_RUNTIME_IMPORT_RE.test(source) || CLIENT_API_RE.test(source);
}

/** Rewrites a relative source import to the matching `dist/` module path (with `.js`). */
function rewriteSpecifier(importer, specifier) {
  const target = resolveSourceFile(importer, specifier);
  const fromOut = path.dirname(outNameFor(importer));
  let rel = path.relative(fromOut, outNameFor(target)).split(path.sep).join("/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return `${rel}.js`;
}

const preserveModulesPlugin = {
  name: "preserve-modules",
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /.*/ }, (args) => {
      if (args.kind === "entry-point") return undefined;
      if (!args.path.startsWith(".")) return { path: args.path, external: true };
      return { path: rewriteSpecifier(args.importer, args.path), external: true };
    });
  },
};

/**
 * Barrels are transpiled without bundling so the output keeps literal `export { X } from "./X.js"`
 * statements (esbuild's bundler would rewrite them to import + export pairs).
 */
async function transformBarrel(file, source) {
  const { code } = await transform(source, { loader: file.endsWith(".tsx") ? "tsx" : "ts", format: "esm", target: "es2020" });
  return code
    .replace(/^\s*["']use client["'];?\s*\n/, "")
    .replace(/(\bfrom\s*)(["'])(\.[^"']*)\2/g, (_, prefix, quote, specifier) => (
      `${prefix}${quote}${rewriteSpecifier(file, specifier)}${quote}`
    ));
}

export async function buildEsmModules({ log = true } = {}) {
  const started = Date.now();

  // Drop tsup's monolithic ESM output (index.js, subpath *.js and shared chunk-*.js files).
  // Declarations (*.d.ts / *.d.cts) and CommonJS (*.cjs) are kept.
  if (fs.existsSync(distDir)) {
    for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
      const full = path.join(distDir, entry.name);
      if (entry.isFile() && entry.name.endsWith(".js")) fs.rmSync(full);
      if (entry.isFile() && entry.name.endsWith(".js.map")) fs.rmSync(full);
      if (entry.isDirectory() && ["components", "contexts", "hooks", "utils", "constants", "locales"].includes(entry.name)) {
        fs.rmSync(full, { recursive: true, force: true });
      }
    }
  } else {
    fs.mkdirSync(distDir, { recursive: true });
  }

  const sourceFiles = [...walk(srcDir), ...walk(localesDir).filter((f) => f.endsWith(".json"))];
  const entryPoints = sourceFiles.map((file) => ({ in: file, out: outNameFor(file) }));

  const result = await build({
    entryPoints,
    outdir: distDir,
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2020",
    jsx: "automatic",
    jsxImportSource: "react",
    loader: { ".json": "json" },
    tsconfig: path.join(packageRoot, "tsconfig.tsup.json"),
    plugins: [preserveModulesPlugin],
    treeShaking: true,
    minify: false,
    charset: "utf8",
    legalComments: "inline",
    write: false,
    logLevel: "warning",
  });

  const clientModules = [];
  const serverSafeModules = [];
  const sourceByOut = new Map(sourceFiles.map((file) => [path.join(distDir, outNameFor(file) + ".js"), file]));

  for (const output of result.outputFiles) {
    const sourceFile = sourceByOut.get(output.path);
    if (!sourceFile) throw new Error(`[build-esm-modules] Unexpected output ${output.path}`);
    const source = fs.readFileSync(sourceFile, "utf8");
    let code = !sourceFile.endsWith(".json") && isReExportOnly(source)
      ? `// ${path.relative(packageRoot, sourceFile)}\n${await transformBarrel(sourceFile, source)}`
      : output.text.replace(/^\s*["']use client["'];?\s*\n/, "");
    const relOut = path.relative(distDir, output.path);
    if (needsUseClient(sourceFile, source)) {
      code = `"use client";\n${code}`;
      clientModules.push(relOut);
    } else {
      serverSafeModules.push(relOut);
    }
    fs.mkdirSync(path.dirname(output.path), { recursive: true });
    fs.writeFileSync(output.path, code);
  }

  // Subpath entries are thin re-exports so root and subpath imports share module instances
  // (one React context per provider, no duplicated component code).
  for (const [entryName, target] of Object.entries(SUBPATH_ENTRIES)) {
    const targetSource = resolveSourceFile(path.join(srcDir, "index.ts"), `./${target}`);
    const hasDefault = /export\s+(?:default\b|\{[^}]*\bdefault\b[^}]*\}\s+from)/.test(fs.readFileSync(targetSource, "utf8"));
    const lines = [`export * from "./${target}.js";`];
    if (hasDefault) lines.push(`export { default } from "./${target}.js";`);
    fs.writeFileSync(path.join(distDir, `${entryName}.js`), `${lines.join("\n")}\n`);
    serverSafeModules.push(`${entryName}.js`);
  }

  clientModules.sort();
  serverSafeModules.sort();
  fs.writeFileSync(
    path.join(distDir, "module-manifest.json"),
    `${JSON.stringify({ useClient: clientModules, serverSafe: serverSafeModules }, null, 2)}\n`,
  );

  if (log) {
    console.log(
      `[build-esm-modules] ${result.outputFiles.length} modules (${clientModules.length} "use client", ${serverSafeModules.length} server-safe) in ${Date.now() - started}ms`,
    );
  }
  return { clientModules, serverSafeModules };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildEsmModules();
}
