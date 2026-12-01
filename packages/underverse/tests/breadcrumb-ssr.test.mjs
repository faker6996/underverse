import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import React, { renderToStaticMarkup } from "./helpers/workspace-react.mjs";
import { importTsModule } from "./helpers/import-ts-module.mjs";

const packageRoot = path.resolve(import.meta.dirname, "..");
const srcDir = path.join(packageRoot, "src");
const distDir = path.join(packageRoot, "dist");
const breadcrumbPath = path.join(srcDir, "components/Breadcrumb.tsx");
const configContextPath = path.join(srcDir, "contexts/UnderverseConfigContext.tsx");

function walkFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkFiles(fullPath, predicate);
    return predicate(fullPath) ? [fullPath] : [];
  });
}

test("Breadcrumb renders SSR-safe native <a> links by default", async () => {
  const { Breadcrumb } = await importTsModule(breadcrumbPath);
  const html = renderToStaticMarkup(
    React.createElement(Breadcrumb, {
      items: [
        { label: "A", href: "/a" },
        { label: "B" },
      ],
    }),
  );

  assert.match(html, /<a href="\/a"[^>]*><span>A<\/span><\/a>/);
  assert.match(html, /aria-current="page"[^>]*><span>B<\/span>/);
});

test("Breadcrumb uses UnderverseConfigProvider config.linkComponent and lets prop override it", async () => {
  const { Breadcrumb, SimpleBreadcrumb } = await importTsModule(breadcrumbPath);
  const { UnderverseConfigProvider } = await importTsModule(configContextPath);

  function ConfigLink({ href, className, children }) {
    return React.createElement("a", { href, className, "data-link-source": "config" }, children);
  }

  function PropLink({ href, className, children }) {
    return React.createElement("a", { href, className, "data-link-source": "prop" }, children);
  }

  const fromConfigHtml = renderToStaticMarkup(
    React.createElement(
      UnderverseConfigProvider,
      { config: { linkComponent: ConfigLink } },
      React.createElement(Breadcrumb, {
        items: [
          { label: "Home", href: "/" },
          { label: "Docs" },
        ],
      }),
    ),
  );
  assert.match(fromConfigHtml, /data-link-source="config"/);
  assert.match(fromConfigHtml, /href="\/"/);

  const fromPropHtml = renderToStaticMarkup(
    React.createElement(
      UnderverseConfigProvider,
      { config: { linkComponent: ConfigLink } },
      React.createElement(Breadcrumb, {
        linkComponent: PropLink,
        items: [
          { label: "Home", href: "/" },
          { label: "Docs" },
        ],
      }),
    ),
  );
  assert.match(fromPropHtml, /data-link-source="prop"/);
  assert.doesNotMatch(fromPropHtml, /data-link-source="config"/);

  const simpleHtml = renderToStaticMarkup(
    React.createElement(
      UnderverseConfigProvider,
      { config: { linkComponent: ConfigLink } },
      React.createElement(SimpleBreadcrumb, { items: ["Dashboard", "Settings"], baseHref: "/app" }),
    ),
  );
  assert.match(simpleHtml, /data-link-source="config"/);
  assert.match(simpleHtml, /href="\/app\/dashboard"/);
});

test("package src contains no dynamic require() or dynamic next/* imports", () => {
  const sourceFiles = walkFiles(srcDir, (file) => /\.(tsx?|jsx?)$/.test(file) && !file.includes("__tests__"));
  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(/\b(?:__)?require\s*\(/.test(content), false, `Unexpected require() in ${path.relative(packageRoot, file)}`);
    assert.equal(/\bimport\s*\(\s*["']next\//.test(content), false, `Unexpected dynamic next/* import in ${path.relative(packageRoot, file)}`);
  }
});

test("built dist contains no esbuild __require() shim calls", () => {
  if (!fs.existsSync(distDir)) return;
  const distFiles = walkFiles(distDir, (file) => /\.(?:js|cjs|mjs)$/.test(file));
  for (const file of distFiles) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(content.includes("__require("), false, `Unexpected __require( in ${path.relative(packageRoot, file)}`);
  }
});
