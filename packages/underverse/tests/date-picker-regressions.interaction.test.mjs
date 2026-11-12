import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React, { createRoot } from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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

const srcRoot = path.resolve(import.meta.dirname, "../src");
const loadSolar = () => importTsModule(path.join(srcRoot, "components/DatePicker.tsx"));
const loadLunar = () => importTsModule(path.join(srcRoot, "components/LunarDatePicker.tsx"));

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

function lunar(day, month, year, isLeap = false) {
  return { day, month, year, is_leap_month: isLeap };
}

function getPanel() {
  const panel = window.document.querySelector('[id$="-panel"]');
  assert.ok(panel, "expected calendar panel");
  return panel;
}

function classTokens(element) {
  return element.className.split(/\s+/).filter(Boolean);
}

async function wheel(target, deltaY) {
  await act(async () => {
    fireEvent.wheel(target, { deltaY });
  });
}

test("LunarDatePicker keeps a leap-month date when the typed text is committed", async () => {
  const { LunarDatePicker } = await loadLunar();
  const changes = [];

  function Harness() {
    const [value, setValue] = React.useState(lunar(1, 6, 2025, true));
    return React.createElement(LunarDatePicker, {
      value,
      onChange: (next) => {
        changes.push(next);
        setValue(next);
      },
    });
  }

  const view = await renderElement(React.createElement(Harness));
  const input = view.container.querySelector('input[type="text"]');

  await act(async () => {
    fireEvent.focus(input);
  });
  assert.equal(input.value, "01/06/2025 Leap");

  await act(async () => {
    fireEvent.keyDown(input, { key: "Enter" });
  });
  assert.equal(changes.length, 1, "Enter should commit the displayed leap date");
  assert.equal(changes[0].is_leap_month, true);
});

test("Lunar pickers resolve borderMode from the global datePicker config", async () => {
  const { LunarDatePicker, LunarDateRangePicker } = await loadLunar();
  const { UnderverseConfigProvider } = await importTsModule(path.join(srcRoot, "contexts/UnderverseConfigContext.tsx"));
  const config = { datePicker: { borderMode: "sharp" } };

  const single = await renderElement(
    React.createElement(UnderverseConfigProvider, { config }, React.createElement(LunarDatePicker, { onChange: () => {} })),
  );
  const singleTrigger = single.container.querySelector('input[type="text"]').closest(".group.flex");
  assert.ok(classTokens(singleTrigger).includes("rounded"), `single trigger classes: ${singleTrigger.className}`);
  assert.ok(!classTokens(singleTrigger).includes("rounded-full"));

  const range = await renderElement(
    React.createElement(UnderverseConfigProvider, { config }, React.createElement(LunarDateRangePicker, { onChange: () => {} })),
  );
  const rangeTrigger = range.container.querySelector('[role="combobox"]');
  assert.ok(classTokens(rangeTrigger).includes("rounded"), `range trigger classes: ${rangeTrigger.className}`);
  assert.ok(!classTokens(rangeTrigger).includes("rounded-full"));

  await act(async () => {
    fireEvent.click(rangeTrigger);
  });
  const panelClasses = classTokens(getPanel());
  assert.ok(panelClasses.includes("rounded"), `range panel classes: ${panelClasses.join(" ")}`);
  assert.ok(!panelClasses.includes("rounded-2xl"));
});

test("LunarDateRangePicker keeps today selectable with disablePastDates in a negative UTC offset", async () => {
  const previousTz = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const { LunarDateRangePicker } = await loadLunar();
    const { solarToLunar } = await importTsModule(path.join(srcRoot, "utils/lunar.ts"));
    const now = new Date();
    const todayLunar = solarToLunar(new Date(now.getFullYear(), now.getMonth(), now.getDate()));

    const view = await renderElement(React.createElement(LunarDateRangePicker, { onChange: () => {}, disablePastDates: true }));
    await act(async () => {
      fireEvent.click(view.container.querySelector('[role="combobox"]'));
    });

    const panel = within(getPanel());
    assert.equal(panel.getByRole("button", { name: String(todayLunar.day) }).disabled, false, "today must stay selectable");
    assert.equal(panel.getByRole("button", { name: "Today" }).disabled, false, "Today action must stay enabled");
  } finally {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  }
});

test("Lunar pickers move several months for a large wheel delta", async () => {
  const { LunarDatePicker, LunarDateRangePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });

  const range = await renderElement(
    React.createElement(LunarDateRangePicker, { startDate: lunar(3, 1, 2026), endDate: lunar(12, 1, 2026), onChange: () => {} }),
  );
  await act(async () => {
    await user.click(range.container.querySelector('[role="combobox"]'));
  });
  await wheel(within(getPanel()).getByRole("button", { name: "10" }), 210);
  assert.ok(within(getPanel()).getByRole("button", { name: "Month 4" }), "3 wheel notches should move 3 months");

  await act(async () => {
    await user.keyboard("{Escape}");
  });
  cleanup();

  const single = await renderElement(React.createElement(LunarDatePicker, { value: lunar(3, 1, 2026), onChange: () => {} }));
  await act(async () => {
    fireEvent.focus(single.container.querySelector('input[type="text"]'));
  });
  await wheel(within(getPanel()).getByRole("button", { name: "10" }), -210);
  assert.ok(within(getPanel()).getByRole("button", { name: "Month 10" }), "3 wheel notches back from month 1 should reach month 10");
});

test("DatePicker supports mouse wheel month navigation like the other pickers", async () => {
  const { DatePicker } = await loadSolar();

  const view = await renderElement(React.createElement(DatePicker, { value: new Date(2026, 2, 15), onChange: () => {} }));
  await act(async () => {
    fireEvent.focus(view.container.querySelector('input[type="text"]'));
  });

  await wheel(within(getPanel()).getByRole("button", { name: "10" }), 100);
  assert.ok(within(getPanel()).getByRole("button", { name: "April" }));
});

test("DatePicker next-month navigation does not skip short months from the 31st", async () => {
  const { DatePicker } = await loadSolar();

  const view = await renderElement(React.createElement(DatePicker, { value: new Date(2026, 0, 31), onChange: () => {} }));
  await act(async () => {
    fireEvent.focus(view.container.querySelector('input[type="text"]'));
  });

  const headerButtons = getPanel().querySelectorAll("button");
  await act(async () => {
    fireEvent.click(headerButtons[3]);
  });
  assert.ok(within(getPanel()).getByRole("button", { name: "February" }), "Jan 31 + 1 month should show February, not March");
});
