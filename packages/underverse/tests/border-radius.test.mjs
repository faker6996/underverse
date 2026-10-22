import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import React, { renderToStaticMarkup } from "./helpers/workspace-react.mjs";
import { importTsModule } from "./helpers/import-ts-module.mjs";

const radiusPath = path.resolve(import.meta.dirname, "../src/utils/radius.ts");
const buttonPath = path.resolve(import.meta.dirname, "../src/components/Button.tsx");
const inputPath = path.resolve(import.meta.dirname, "../src/components/Input.tsx");
const monthYearPickerPath = path.resolve(import.meta.dirname, "../src/components/MonthYearPicker.tsx");

test("border radius preset modes resolve correctly", async () => {
  const { getBorderRadiusClass, getPanelBorderRadiusClass, CUSTOM_BORDER_MAP } = await importTsModule(radiusPath);

  // Verify custom preset mapping
  assert.equal(CUSTOM_BORDER_MAP.sharp, "rounded");
  assert.equal(CUSTOM_BORDER_MAP.smooth, "rounded-lg");
  assert.equal(CUSTOM_BORDER_MAP.pill, "rounded-full");
  assert.equal(CUSTOM_BORDER_MAP.daewoo, "rounded");
  assert.equal(CUSTOM_BORDER_MAP.infiniq, "rounded-full");

  // 3 new tiers via getBorderRadiusClass
  assert.equal(getBorderRadiusClass("sharp"), "rounded");
  assert.equal(getBorderRadiusClass("smooth"), "rounded-lg");
  assert.equal(getBorderRadiusClass("pill"), "rounded-full");

  // Backward compatibility
  assert.equal(getBorderRadiusClass("daewoo"), "rounded");
  assert.equal(getBorderRadiusClass("infiniq"), "rounded-full");

  // Standard modes
  assert.equal(getBorderRadiusClass("none"), "rounded-none");
  assert.equal(getBorderRadiusClass("sm"), "rounded-sm");
  assert.equal(getBorderRadiusClass("md"), "rounded-md");
  assert.equal(getBorderRadiusClass("lg"), "rounded-lg");
  assert.equal(getBorderRadiusClass("full"), "rounded-full");

  // Panel safe radius (caps pill/full/infiniq to rounded-2xl)
  assert.equal(getPanelBorderRadiusClass("pill"), "rounded-2xl");
  assert.equal(getPanelBorderRadiusClass("full"), "rounded-2xl");
  assert.equal(getPanelBorderRadiusClass("infiniq"), "rounded-2xl");
  assert.equal(getPanelBorderRadiusClass("sharp"), "rounded");
  assert.equal(getPanelBorderRadiusClass("smooth"), "rounded-lg");
  assert.equal(getPanelBorderRadiusClass("none"), "rounded-none");
  assert.equal(getPanelBorderRadiusClass("md"), "rounded-md");
});

test("Button component applies 3 borderMode tiers correctly", async () => {
  const Button = (await importTsModule(buttonPath)).default;

  const sharpHtml = renderToStaticMarkup(React.createElement(Button, { borderMode: "sharp" }, "Click"));
  assert.match(sharpHtml, /\brounded\b/);

  const smoothHtml = renderToStaticMarkup(React.createElement(Button, { borderMode: "smooth" }, "Click"));
  assert.match(smoothHtml, /\brounded-lg\b/);

  const pillHtml = renderToStaticMarkup(React.createElement(Button, { borderMode: "pill" }, "Click"));
  assert.match(pillHtml, /\brounded-full\b/);
});

test("SearchInput applies directional radius for 3 tiers", async () => {
  const { SearchInput } = await importTsModule(inputPath);

  const sharpHtml = renderToStaticMarkup(React.createElement(SearchInput, { mode: "button", borderMode: "sharp" }));
  assert.match(sharpHtml, /\brounded-r\b/);

  const smoothHtml = renderToStaticMarkup(React.createElement(SearchInput, { mode: "button", borderMode: "smooth" }));
  assert.match(smoothHtml, /\brounded-r-lg\b/);

  const pillHtml = renderToStaticMarkup(React.createElement(SearchInput, { mode: "button", borderMode: "pill" }));
  assert.match(pillHtml, /\brounded-r-full\b/);
});

test("MonthYearPicker inline panel safely caps pill borderMode", async () => {
  const MonthYearPicker = (await importTsModule(monthYearPickerPath)).default;

  const pillHtml = renderToStaticMarkup(React.createElement(MonthYearPicker, { variant: "inline", borderMode: "pill" }));
  assert.match(pillHtml, /\brounded-2xl\b/);
});

