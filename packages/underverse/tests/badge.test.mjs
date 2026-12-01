import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import React, { renderToStaticMarkup } from "./helpers/workspace-react.mjs";
import { importTsModule } from "./helpers/import-ts-module.mjs";

const srcDir = path.resolve(import.meta.dirname, "../src");
const badgePath = path.join(srcDir, "components/Badge.tsx");
const timePickerPath = path.join(srcDir, "components/TimePicker.tsx");

test("Badge applies whitespace-nowrap and omits role=status by default", async () => {
  const { Badge } = await importTsModule(badgePath);

  const labelHtml = renderToStaticMarkup(React.createElement(Badge, { variant: "success" }, "In Progress"));
  assert.match(labelHtml, /\bwhitespace-nowrap\b/);
  assert.doesNotMatch(labelHtml, /\brole="status"/);
  assert.doesNotMatch(labelHtml, /\baria-live=/);
  assert.match(labelHtml, /\bborder-transparent\b/);
  assert.doesNotMatch(labelHtml, /border-success\/20/);

  const countHtml = renderToStaticMarkup(React.createElement(Badge, { count: 12 }));
  assert.match(countHtml, /\bwhitespace-nowrap\b/);
  assert.doesNotMatch(countHtml, /\brole="status"/);
  assert.doesNotMatch(countHtml, /\baria-live=/);
});

test("Badge adds role=status when live=true or explicit role is passed", async () => {
  const { Badge } = await importTsModule(badgePath);

  const liveHtml = renderToStaticMarkup(React.createElement(Badge, { live: true }, "Synced"));
  assert.match(liveHtml, /\brole="status"/);
  assert.match(liveHtml, /\baria-live="polite"/);

  const explicitRoleHtml = renderToStaticMarkup(React.createElement(Badge, { role: "alert" }, "Offline"));
  assert.match(explicitRoleHtml, /\brole="alert"/);
  assert.doesNotMatch(explicitRoleHtml, /\baria-live=/);
});

test("Badge supports semantic *-soft variants without opacity border hacks", async () => {
  const { Badge } = await importTsModule(badgePath);

  const softHtml = renderToStaticMarkup(React.createElement(Badge, { variant: "success-soft" }, "Approved"));
  assert.match(softHtml, /\bbg-success-soft\b/);
  assert.match(softHtml, /\btext-success\b/);
  assert.match(softHtml, /\bborder-transparent\b/);

  const defaultHtml = renderToStaticMarkup(React.createElement(Badge, { variant: "default", clickable: true }, "Filter"));
  assert.match(defaultHtml, /\bborder-border\b/);
  assert.doesNotMatch(defaultHtml, /border-border\/50/);
  assert.doesNotMatch(defaultHtml, /hover:bg-muted\/80/);
});

test("TimePicker presets avoid raw Tailwind palette gradients", async () => {
  const { default: TimePicker } = await importTsModule(timePickerPath);
  const html = renderToStaticMarkup(React.createElement(TimePicker, { variant: "inline", showPresets: true }));

  assert.doesNotMatch(html, /from-(?:amber|orange|yellow|indigo|rose|purple)-/);
  assert.doesNotMatch(html, /to-(?:amber|orange|yellow|indigo|rose|purple)-/);
  assert.match(html, /hover:bg-accent/);
});
