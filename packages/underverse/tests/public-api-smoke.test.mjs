import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const packageRoot = path.resolve(import.meta.dirname, "..");
const apiReferencePath = path.join(packageRoot, "api-reference.json");
const sourceEntryPath = path.join(packageRoot, "src/index.ts");
const ueditorTypesPath = path.join(packageRoot, "src/components/UEditor/types.ts");
const comboboxSourcePath = path.join(packageRoot, "src/components/Combobox.tsx");
const popoverSourcePath = path.join(packageRoot, "src/components/Popover.tsx");
const builtUEditorTypesPath = path.join(packageRoot, "dist/ueditor.d.ts");
const builtRootTypesPath = path.join(packageRoot, "dist/index.d.ts");
const apiReference = JSON.parse(fs.readFileSync(apiReferencePath, "utf8"));
const sourceEntry = fs.readFileSync(sourceEntryPath, "utf8");
const ueditorTypes = fs.readFileSync(ueditorTypesPath, "utf8");

test("public api metadata stays broad and excludes app-only exports", () => {
  const runtimeExports = (apiReference.exports || []).filter((entry) => entry.kind === "value" && entry.name !== "*");

  assert.ok(runtimeExports.length >= 100, `Expected broad runtime surface, got ${runtimeExports.length}`);
  assert.ok(runtimeExports.some((entry) => entry.name === "UEditor"), "UEditor should remain in public package API");
  assert.ok(runtimeExports.some((entry) => entry.name === "DataTable"), "DataTable should remain in public package API");
  assert.ok(runtimeExports.some((entry) => entry.name === "CalendarTimeline"), "CalendarTimeline should remain in public package API");
  assert.equal(runtimeExports.some((entry) => entry.name === "FloatingContacts"), false, "FloatingContacts should stay app-only");
});

test("package barrel stays isolated from app ui re-exports", () => {
  assert.equal(/components\/ui\//.test(sourceEntry), false);
  assert.equal(/FloatingContacts/.test(sourceEntry), false);
});

test("UEditor public TypeScript API exposes the per-instance portal container getter", () => {
  const signature = /getPortalContainer\?: \(\) => HTMLElement \| null;/;
  assert.match(ueditorTypes, signature);

  if (fs.existsSync(builtUEditorTypesPath)) {
    assert.match(fs.readFileSync(builtUEditorTypesPath, "utf8"), signature);
  }
});

test("Combobox and Popover public APIs expose the optional portal container getter", () => {
  const signature = /getPortalContainer\?: \(\) => HTMLElement \| null;/;
  assert.match(fs.readFileSync(comboboxSourcePath, "utf8"), signature);
  assert.match(fs.readFileSync(popoverSourcePath, "utf8"), signature);
  assert.match(sourceEntry, /export type \{ PopoverPlacement, PopoverProps \}/);

  if (fs.existsSync(builtRootTypesPath)) {
    const builtTypes = fs.readFileSync(builtRootTypesPath, "utf8");
    assert.match(builtTypes, signature);
    assert.match(builtTypes, /PopoverProps/);
  }
});
