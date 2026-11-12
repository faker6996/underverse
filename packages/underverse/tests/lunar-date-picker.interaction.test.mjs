import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React, { createRoot } from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, waitFor, within } from "@testing-library/react";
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

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");
const loadLunar = () => importTsModule(path.join(componentsRoot, "LunarDatePicker.tsx"));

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

async function clickWithAct(user, target) {
  await act(async () => {
    await user.click(target);
  });
}

function lunar(day, month, year, isLeap = false) {
  return { day, month, year, is_leap_month: isLeap };
}

function stripLunar(value) {
  return value ? { day: value.day, month: value.month, year: value.year, is_leap_month: value.is_leap_month } : value;
}

function getPanel() {
  const panel = window.document.querySelector('[id$="-panel"]');
  assert.ok(panel, "expected calendar panel");
  return within(panel);
}

function createSingleHarness(LunarDatePicker, initial, changes, extraProps = {}) {
  return function Harness() {
    const [value, setValue] = React.useState(initial);
    return React.createElement(LunarDatePicker, {
      value,
      onChange: (next) => {
        changes.push(stripLunar(next));
        setValue(next);
      },
      ...extraProps,
    });
  };
}

function createRangeHarness(LunarDateRangePicker, initial, changes) {
  return function Harness() {
    const [range, setRange] = React.useState(initial);
    return React.createElement(LunarDateRangePicker, {
      startDate: range.start,
      endDate: range.end,
      placeholder: "Pick lunar range",
      onChange: (start, end) => {
        changes.push({ start: stripLunar(start), end: stripLunar(end) });
        setRange({ start, end });
      },
    });
  };
}

test("LunarDatePicker selects a day from the calendar grid", async () => {
  const { LunarDatePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });
  const changes = [];

  const view = await renderElement(React.createElement(createSingleHarness(LunarDatePicker, lunar(15, 8, 2026), changes)));
  const input = view.container.querySelector('input[type="text"]');

  await act(async () => {
    fireEvent.focus(input);
  });
  await clickWithAct(user, getPanel().getByRole("button", { name: "20" }));

  assert.deepEqual(changes.at(-1), lunar(20, 8, 2026));
  await waitFor(() => assert.equal(window.document.querySelector('[id$="-panel"]'), null));
});

test("LunarDatePicker switches month and year through the quick selectors", async () => {
  const { LunarDatePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });
  const changes = [];

  const view = await renderElement(React.createElement(createSingleHarness(LunarDatePicker, lunar(15, 8, 2026), changes)));

  await act(async () => {
    fireEvent.focus(view.container.querySelector('input[type="text"]'));
  });
  await clickWithAct(user, getPanel().getByRole("button", { name: "2026" }));
  await clickWithAct(user, await getPanel().findByRole("button", { name: "2027" }));
  await clickWithAct(user, await getPanel().findByRole("button", { name: "Mar" }));

  await waitFor(() => {
    assert.ok(getPanel().getByRole("button", { name: "Month 3" }));
    assert.ok(getPanel().getByRole("button", { name: "2027" }));
  });

  await clickWithAct(user, getPanel().getByRole("button", { name: "4" }));
  assert.deepEqual(changes.at(-1), lunar(4, 3, 2027));
});

test("LunarDatePicker leap toggle selects a day in the leap month", async () => {
  const { LunarDatePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });
  const changes = [];

  // Lunar year 2025 has a leap 6th month.
  const view = await renderElement(React.createElement(createSingleHarness(LunarDatePicker, lunar(10, 6, 2025), changes)));

  await act(async () => {
    fireEvent.focus(view.container.querySelector('input[type="text"]'));
  });
  await clickWithAct(user, getPanel().getByRole("button", { name: "Leap" }));
  await clickWithAct(user, getPanel().getByRole("button", { name: "2" }));

  assert.deepEqual(changes.at(-1), lunar(2, 6, 2025, true));
});

test("LunarDatePicker accepts typed dd/mm/yyyy input", async () => {
  const { LunarDatePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });
  const changes = [];

  const view = await renderElement(React.createElement(createSingleHarness(LunarDatePicker, undefined, changes)));
  const input = view.container.querySelector('input[type="text"]');

  await clickWithAct(user, input);
  await act(async () => {
    await user.type(input, "10/03/2026");
  });

  assert.deepEqual(changes.at(-1), lunar(10, 3, 2026));
});

test("LunarDatePicker footer Today and Clear actions", async () => {
  const { LunarDatePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });
  const changes = [];

  const view = await renderElement(React.createElement(createSingleHarness(LunarDatePicker, undefined, changes)));
  const input = view.container.querySelector('input[type="text"]');

  await act(async () => {
    fireEvent.focus(input);
  });
  await clickWithAct(user, getPanel().getByRole("button", { name: "Today" }));
  const today = changes.at(-1);
  assert.ok(today && today.day >= 1 && today.month >= 1, "Today should select the current lunar date");

  await act(async () => {
    fireEvent.focus(input);
  });
  await clickWithAct(user, getPanel().getByRole("button", { name: "Clear" }));
  assert.equal(changes.at(-1), undefined);
});

test("LunarDatePicker blocks days outside minDate", async () => {
  const { LunarDatePicker } = await loadLunar();
  const changes = [];

  const view = await renderElement(
    React.createElement(createSingleHarness(LunarDatePicker, lunar(15, 8, 2026), changes, { minDate: lunar(10, 8, 2026) })),
  );

  await act(async () => {
    fireEvent.focus(view.container.querySelector('input[type="text"]'));
  });
  assert.equal(getPanel().getByRole("button", { name: "9" }).disabled, true);
  assert.equal(getPanel().getByRole("button", { name: "10" }).disabled, false);
});

test("LunarDateRangePicker selects start then end and closes", async () => {
  const { LunarDateRangePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });
  const changes = [];

  await renderElement(
    React.createElement(createRangeHarness(LunarDateRangePicker, { start: lunar(1, 1, 2026), end: lunar(2, 1, 2026) }, changes)),
  );
  const body = within(window.document.body);

  await clickWithAct(user, body.getByRole("combobox"));
  await clickWithAct(user, getPanel().getByRole("button", { name: "12" }));
  assert.deepEqual(changes.at(-1), { start: lunar(12, 1, 2026), end: null });

  // Picking an earlier day restarts the range from that day.
  await clickWithAct(user, getPanel().getByRole("button", { name: "5" }));
  assert.deepEqual(changes.at(-1), { start: lunar(5, 1, 2026), end: null });

  await clickWithAct(user, getPanel().getByRole("button", { name: "20" }));
  assert.deepEqual(changes.at(-1), { start: lunar(5, 1, 2026), end: lunar(20, 1, 2026) });
  await waitFor(() => assert.equal(window.document.querySelector('[id$="-panel"]'), null));
});

test("LunarDateRangePicker footer Today and Clear actions", async () => {
  const { LunarDateRangePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });
  const changes = [];

  await renderElement(React.createElement(createRangeHarness(LunarDateRangePicker, { start: undefined, end: undefined }, changes)));
  const body = within(window.document.body);

  await clickWithAct(user, body.getByRole("combobox", { name: "Pick lunar range" }));
  await clickWithAct(user, getPanel().getByRole("button", { name: "Today" }));
  const last = changes.at(-1);
  assert.ok(last.start, "Today should set a start date");
  assert.deepEqual(last.start, last.end);

  await clickWithAct(user, body.getByRole("combobox"));
  await clickWithAct(user, getPanel().getByRole("button", { name: "Clear" }));
  assert.deepEqual(changes.at(-1), { start: undefined, end: undefined });
});

test("LunarDateRangePicker mouse wheel moves the calendar by one month per notch", async () => {
  const { LunarDateRangePicker } = await loadLunar();
  const user = userEvent.setup({ document: window.document });

  await renderElement(
    React.createElement(createRangeHarness(LunarDateRangePicker, { start: lunar(3, 1, 2026), end: lunar(12, 1, 2026) }, [])),
  );

  await clickWithAct(user, within(window.document.body).getByRole("combobox"));
  const dayButton = getPanel().getByRole("button", { name: "10" });

  await act(async () => {
    fireEvent.wheel(dayButton, { deltaY: 100 });
  });
  assert.ok(getPanel().getByRole("button", { name: "Month 2" }));

  await act(async () => {
    fireEvent.wheel(getPanel().getByRole("button", { name: "10" }), { deltaY: -140 });
  });
  assert.ok(getPanel().getByRole("button", { name: "Month 1" }));
});
