import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React, { createRoot } from "./helpers/workspace-react.mjs";
import { cleanup } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const { act } = React;

const restoreDom = installJSDOM();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
after(() => restoreDom());
let mountedRoots = [];

afterEach(async () => {
  cleanup();
  for (const entry of mountedRoots) {
    await act(async () => {
      entry.root.unmount();
    });
    entry.container.remove();
  }
  mountedRoots = [];
});

async function renderElement(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mountedRoots.push({ root, container });

  await act(async () => {
    root.render(element);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  return { container, root };
}

function getVisibleTextInput(container) {
  const input = container.querySelector('input[type="text"]');
  assert.ok(input, "expected visible text input");
  return input;
}

test("DatePicker custom formatDate prop vs default output", async () => {
  const datePickerMod = await importTsModule(
    path.join(path.resolve(import.meta.dirname, "../src/components"), "DatePicker.tsx")
  );
  const DatePicker = datePickerMod.DatePicker;

  const testDate = new Date(2026, 4, 15); // May 15, 2026

  // 1. Without formatDate (default output)
  const viewDefault = await renderElement(
    React.createElement(DatePicker, {
      value: testDate,
      onChange: () => {},
    })
  );
  const inputDefault = getVisibleTextInput(viewDefault.container);
  const defaultText = inputDefault.value;
  assert.ok(defaultText.length > 0, "default text should not be empty");
  assert.notEqual(defaultText, "15/05/2026", "default format should not match custom format by default");

  // 2. With custom formatDate
  const customFormatDate = (d) =>
    `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

  const viewCustom = await renderElement(
    React.createElement(DatePicker, {
      value: testDate,
      onChange: () => {},
      formatDate: customFormatDate,
    })
  );
  const inputCustom = getVisibleTextInput(viewCustom.container);
  assert.equal(inputCustom.value, "15/05/2026", "custom formatDate output should display on input");
});

test("DateRangePicker custom formatDate prop vs default output", async () => {
  const datePickerMod = await importTsModule(
    path.join(path.resolve(import.meta.dirname, "../src/components"), "DatePicker.tsx")
  );
  const DateRangePicker = datePickerMod.DateRangePicker;

  const startDate = new Date(2026, 4, 15); // May 15, 2026
  const endDate = new Date(2026, 4, 20);   // May 20, 2026

  // 1. Without formatDate
  const viewDefault = await renderElement(
    React.createElement(DateRangePicker, {
      startDate,
      endDate,
      onChange: () => {},
    })
  );
  const inputDefault = getVisibleTextInput(viewDefault.container);
  assert.ok(inputDefault.value.includes("05/15/2026"), "default output should contain default short date");

  // 2. With custom formatDate applied to both start and end date
  const customFormatDate = (d) =>
    `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

  const viewCustom = await renderElement(
    React.createElement(DateRangePicker, {
      startDate,
      endDate,
      onChange: () => {},
      formatDate: customFormatDate,
    })
  );
  const inputCustom = getVisibleTextInput(viewCustom.container);
  assert.equal(inputCustom.value, "15/05/2026 - 20/05/2026", "custom formatDate should format both start and end date");
});

test("LunarDatePicker custom formatDate prop vs default output", async () => {
  const lunarMod = await importTsModule(
    path.join(path.resolve(import.meta.dirname, "../src/components"), "LunarDatePicker.tsx")
  );
  const LunarDatePicker = lunarMod.LunarDatePicker;

  const testLunar = { day: 15, month: 8, year: 2026, is_leap_month: false };

  // 1. Without formatDate
  const viewDefault = await renderElement(
    React.createElement(LunarDatePicker, {
      value: testLunar,
      onChange: () => {},
    })
  );
  const inputDefault = getVisibleTextInput(viewDefault.container);
  const defaultText = inputDefault.value;
  assert.ok(defaultText.length > 0, "default lunar format should not be empty");

  // 2. With custom formatDate
  const customFormatDate = (l) =>
    `${String(l.day).padStart(2, "0")}/${String(l.month).padStart(2, "0")}/${l.year}`;

  const viewCustom = await renderElement(
    React.createElement(LunarDatePicker, {
      value: testLunar,
      onChange: () => {},
      formatDate: customFormatDate,
    })
  );
  const inputCustom = getVisibleTextInput(viewCustom.container);
  assert.equal(inputCustom.value, "15/08/2026", "custom formatDate output should display on input");
});

test("LunarDateRangePicker custom formatDate prop vs default output", async () => {
  const lunarMod = await importTsModule(
    path.join(path.resolve(import.meta.dirname, "../src/components"), "LunarDatePicker.tsx")
  );
  const LunarDateRangePicker = lunarMod.LunarDateRangePicker;

  const startDate = { day: 1, month: 1, year: 2026, is_leap_month: false };
  const endDate = { day: 15, month: 1, year: 2026, is_leap_month: false };

  // 1. Without formatDate
  const viewDefault = await renderElement(
    React.createElement(LunarDateRangePicker, {
      startDate,
      endDate,
      onChange: () => {},
    })
  );
  const defaultTrigger = viewDefault.container.querySelector('[role="combobox"]');
  assert.ok(defaultTrigger.textContent.length > 0, "default lunar range text should not be empty");

  // 2. With custom formatDate
  const customFormatDate = (l) =>
    `${String(l.day).padStart(2, "0")}/${String(l.month).padStart(2, "0")}/${l.year}`;

  const viewCustom = await renderElement(
    React.createElement(LunarDateRangePicker, {
      startDate,
      endDate,
      onChange: () => {},
      formatDate: customFormatDate,
    })
  );
  const customTrigger = viewCustom.container.querySelector('[role="combobox"]');
  assert.ok(customTrigger.textContent.includes("01/01/2026 - 15/01/2026"), "custom formatDate should format both start and end lunar dates");
});

test("DateTimePicker custom formatDate prop vs default output", async () => {
  const dtMod = await importTsModule(
    path.join(path.resolve(import.meta.dirname, "../src/components"), "DateTimePicker.tsx")
  );
  const DateTimePicker = dtMod.DateTimePicker;

  const testDate = new Date(2026, 4, 15, 14, 30); // May 15, 2026 14:30

  // 1. Without formatDate
  const viewDefault = await renderElement(
    React.createElement(DateTimePicker, {
      value: testDate,
      onChange: () => {},
    })
  );
  const defaultTrigger = viewDefault.container.querySelector('[role="combobox"]');
  assert.ok(defaultTrigger.textContent.length > 0, "default text should not be empty");

  // 2. With custom formatDate
  const customFormatDate = (d) =>
    `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()} ${d.getHours()}:${d.getMinutes()}`;

  const viewCustom = await renderElement(
    React.createElement(DateTimePicker, {
      value: testDate,
      onChange: () => {},
      formatDate: customFormatDate,
    })
  );
  const customTrigger = viewCustom.container.querySelector('[role="combobox"]');
  assert.ok(customTrigger.textContent.includes("15/05/2026 14:30"), "custom formatDate output should display in trigger");
});
