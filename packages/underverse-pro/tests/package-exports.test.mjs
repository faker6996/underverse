import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const entries = ["index", "calendar-timeline", "data-table", "license", "ueditor"];

test("every Pro package subpath loads as ESM and CommonJS", async () => {
  for (const entry of entries) {
    const esm = await import(`../dist/${entry}.js`);
    const cjs = require(`../dist/${entry}.cjs`);
    assert.ok(Object.keys(esm).length > 0, `${entry} ESM entry should export symbols`);
    assert.ok(Object.keys(cjs).length > 0, `${entry} CommonJS entry should export symbols`);
  }
});
