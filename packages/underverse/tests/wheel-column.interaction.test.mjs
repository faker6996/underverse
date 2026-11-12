import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React, { createRoot } from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, within } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const { act } = React;

const restoreDom = installJSDOM();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no element scrolling; the wheel columns only need scrollTo to move scrollTop.
if (typeof window.HTMLElement.prototype.scrollTo !== "function") {
  window.HTMLElement.prototype.scrollTo = function scrollTo(options) {
    this.scrollTop = typeof options === "object" ? options.top ?? this.scrollTop : options;
  };
}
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

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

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

async function wheel(target, deltaY) {
  await act(async () => {
    fireEvent.wheel(target, { deltaY });
  });
}

function controlled(Component, initialValue, changes, extraProps = {}) {
  return function Harness() {
    const [value, setValue] = React.useState(initialValue);
    return React.createElement(Component, {
      value,
      onChange: (next) => {
        changes.push(next);
        setValue(next);
      },
      variant: "inline",
      animate: false,
      ...extraProps,
    });
  };
}

const loadTimePicker = async () => (await importTsModule(path.join(componentsRoot, "TimePicker.tsx"))).default;
const loadMonthYearPicker = async () => (await importTsModule(path.join(componentsRoot, "MonthYearPicker.tsx"))).default;

test("TimePicker wheel column: clicking an option selects it", async () => {
  const TimePicker = await loadTimePicker();
  const changes = [];
  await renderElement(React.createElement(controlled(TimePicker, "10:30", changes)));

  const minutes = within(window.document.body).getByRole("listbox", { name: "Select min" });
  const options = within(minutes).getAllByRole("option", { name: "45" });
  await act(async () => {
    fireEvent.click(options[1]);
  });

  assert.equal(changes.at(-1), "10:45");
});

test("TimePicker wheel column: one wheel notch moves one hour", async () => {
  const TimePicker = await loadTimePicker();
  const changes = [];
  await renderElement(React.createElement(controlled(TimePicker, "10:30", changes)));
  const hours = within(window.document.body).getByRole("listbox", { name: "Select hour" });

  await wheel(hours, 100);
  assert.equal(changes.at(-1), "11:30");
});

test("TimePicker wheel column: hours wrap around midnight", async () => {
  const TimePicker = await loadTimePicker();
  const changes = [];
  await renderElement(React.createElement(controlled(TimePicker, "00:15", changes)));
  await wheel(within(window.document.body).getByRole("listbox", { name: "Select hour" }), -100);
  assert.equal(changes.at(-1), "23:15", "hours loop: scrolling up from 00 reaches 23");
});

test("TimePicker wheel column: options show zero-padded values", async () => {
  const TimePicker = await loadTimePicker();
  await renderElement(React.createElement(controlled(TimePicker, "09:05", [])));
  const minutes = within(window.document.body).getByRole("listbox", { name: "Select min" });
  const selected = within(minutes).getAllByRole("option").find((option) => option.getAttribute("aria-selected") === "true");
  assert.equal(selected.textContent, "05");
});

test("MonthYearPicker wheel column: months loop and use month names", async () => {
  const MonthYearPicker = await loadMonthYearPicker();
  const changes = [];
  await renderElement(React.createElement(controlled(MonthYearPicker, { month: 0, year: 2026 }, changes, { minYear: 2020, maxYear: 2030 })));
  const months = within(window.document.body).getByRole("listbox", { name: "Select month" });

  const selected = within(months).getAllByRole("option").find((option) => option.getAttribute("aria-selected") === "true");
  assert.equal(selected.textContent, "January");

  await wheel(months, -100);
  assert.equal(changes.at(-1).month, 11, "months loop: scrolling up from January reaches December");
  assert.equal(changes.at(-1).year, 2026);
});

test("MonthYearPicker wheel column: years stop at the range edge instead of looping", async () => {
  const MonthYearPicker = await loadMonthYearPicker();
  const changes = [];
  await renderElement(React.createElement(controlled(MonthYearPicker, { month: 4, year: 2020 }, changes, { minYear: 2020, maxYear: 2030 })));
  const years = within(window.document.body).getByRole("listbox", { name: "Select year" });

  await wheel(years, -100);
  assert.equal(changes.length, 0, "no change when scrolling above the first year");

  await wheel(years, 100);
  assert.equal(changes.at(-1).year, 2021);
  assert.equal(within(years).getAllByRole("option").length, 11, "non-looping column renders each year once");
});

test("MonthYearPicker wheel column: clicking a month option selects it", async () => {
  const MonthYearPicker = await loadMonthYearPicker();
  const changes = [];
  await renderElement(React.createElement(controlled(MonthYearPicker, { month: 0, year: 2026 }, changes, { minYear: 2020, maxYear: 2030 })));
  const months = within(window.document.body).getByRole("listbox", { name: "Select month" });

  await act(async () => {
    fireEvent.click(within(months).getAllByRole("option", { name: "March" })[1]);
  });
  assert.equal(changes.at(-1).month, 2);
});
