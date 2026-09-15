import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"));
const packageName = packageJson.name;

const esmUEditor = await import(`${packageName}/ueditor`);
const cjsUEditor = require(`${packageName}/ueditor`);
const esmDataTable = await import(`${packageName}/data-table`);
const cjsDataTable = require(`${packageName}/data-table`);
const esmCalendarTimeline = await import(`${packageName}/calendar-timeline`);
const cjsCalendarTimeline = require(`${packageName}/calendar-timeline`);
const cjsRoot = require(packageName);

assert.ok(esmUEditor.default, "ESM UEditor subpath must expose the default editor component");
assert.ok(cjsUEditor.default, "CommonJS UEditor subpath must expose the default editor component");
assert.ok(esmDataTable.default || esmDataTable.DataTable, "ESM DataTable subpath must expose DataTable component");
assert.ok(cjsDataTable.default || cjsDataTable.DataTable, "CommonJS DataTable subpath must expose DataTable component");
assert.ok(esmCalendarTimeline.default || esmCalendarTimeline.CalendarTimeline, "ESM CalendarTimeline subpath must expose CalendarTimeline component");
assert.ok(cjsCalendarTimeline.default || cjsCalendarTimeline.CalendarTimeline, "CommonJS CalendarTimeline subpath must expose CalendarTimeline component");
assert.ok(cjsRoot.UEditor, "CommonJS package root must remain loadable and expose UEditor");
assert.ok(cjsRoot.DataTable, "CommonJS package root must remain loadable and expose DataTable");
assert.ok(cjsRoot.CalendarTimeline, "CommonJS package root must remain loadable and expose CalendarTimeline");

console.log("[verify:package-exports] Root, UEditor, DataTable, and CalendarTimeline subpaths load in ESM and CommonJS.");
