// Components that keep local state next to props: the local state must follow the props,
// reset on close, and survive StrictMode and hydration.
import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { act, cleanup, render, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("lang");
});

const srcRoot = path.resolve(import.meta.dirname, "../src");
const h = React.createElement;
const load = (file) => importTsModule(path.join(srcRoot, file));
const body = () => within(document.body);
const sleep = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const noop = () => {};

for (const strict of [false, true]) {
  const mode = strict ? " (StrictMode)" : "";
  const wrap = (element) => (strict ? h(React.StrictMode, null, element) : element);

  test(`Modal enters, exits after its transition, and can reopen while closing${mode}`, async () => {
    const { default: Modal } = await load("components/Modal.tsx");
    const modal = (isOpen) => wrap(h(Modal, { isOpen, onClose: noop, title: "Dialog title" }, "Body"));
    const view = render(modal(false));
    assert.equal(body().queryByRole("dialog"), null);

    view.rerender(modal(true));
    assert.equal(body().getByRole("dialog").style.opacity, "0");
    await waitFor(() => assert.equal(body().getByRole("dialog").style.opacity, "1"));

    view.rerender(modal(false));
    assert.equal(body().getByRole("dialog").style.opacity, "0");
    await sleep(60);
    assert.ok(body().queryByRole("dialog"), "stays mounted during the exit transition");

    view.rerender(modal(true));
    await waitFor(() => assert.equal(body().getByRole("dialog").style.opacity, "1"));
    await sleep(260);
    assert.ok(body().queryByRole("dialog"), "the cancelled exit must not unmount the reopened dialog");

    view.rerender(modal(false));
    await waitFor(() => assert.equal(body().queryByRole("dialog"), null));
    assert.notEqual(document.body.style.overflow, "hidden");
  });

  test(`Modal mounted open becomes visible and takes focus${mode}`, async () => {
    const { default: Modal } = await load("components/Modal.tsx");
    render(wrap(h(Modal, { isOpen: true, onClose: noop, title: "Dialog title" }, "Body")));
    await waitFor(() => assert.equal(body().getByRole("dialog").style.opacity, "1"));
    await waitFor(() => assert.equal(document.activeElement, body().getByRole("dialog")));
  });

  test(`Sheet enters, exits after its transition, and can reopen while closing${mode}`, async () => {
    const { Sheet } = await load("components/Sheet.tsx");
    const sheet = (open) => wrap(h(Sheet, { open, onOpenChange: noop, title: "Sheet title" }, "Body"));
    const panel = () => body().queryByText("Sheet title")?.closest("[style*='transform']");
    const view = render(sheet(false));
    assert.equal(body().queryByText("Sheet title"), null);

    view.rerender(sheet(true));
    assert.equal(panel().style.transform, "translateX(100%)");
    await waitFor(() => assert.match(panel().style.transform, /^translate\(0/));

    view.rerender(sheet(false));
    assert.equal(panel().style.transform, "translateX(100%)");
    await sleep(80);
    assert.ok(panel(), "stays mounted during the exit transition");

    view.rerender(sheet(true));
    await waitFor(() => assert.match(panel().style.transform, /^translate\(0/));
    await sleep(360);
    assert.ok(panel(), "the cancelled exit must not unmount the reopened sheet");

    view.rerender(sheet(false));
    await waitFor(() => assert.equal(body().queryByText("Sheet title"), null));
  });

  test(`Sheet mounted open resolves a portal container held in a parent ref${mode}`, async () => {
    const { Sheet } = await load("components/Sheet.tsx");
    function Host() {
      const ref = React.useRef(null);
      return h("section", { ref, "data-host": "" }, h(Sheet, { open: true, onOpenChange: noop, title: "Sheet title", getPortalContainer: () => ref.current }, "Body"));
    }
    render(wrap(h(Host)));
    await waitFor(() => assert.ok(within(document.querySelector("[data-host]")).getByText("Sheet title")));
  });

  test(`DatePicker follows its value and resets the month view after closing${mode}`, async () => {
    const { DatePicker } = await load("components/DatePicker.tsx");
    const user = userEvent.setup({ document });
    const picker = (value) => wrap(h("div", null, h(DatePicker, { value, onChange: noop, label: "Date" }), h("button", null, "outside")));
    const view = render(picker(new Date(2024, 0, 15)));
    const input = view.container.querySelector("input[type=text]");

    await user.click(input);
    assert.match(input.value, /2024/);
    await waitFor(() => assert.match(document.body.textContent, /January/));

    view.rerender(picker(new Date(2025, 5, 20)));
    assert.match(input.value, /2025/);
    await waitFor(() => assert.match(document.body.textContent, /June/));

    view.rerender(picker(undefined));
    const today = new Date().toLocaleDateString("en-US", { month: "long" });
    await waitFor(() => assert.match(document.body.textContent, new RegExp(today)));

    view.rerender(picker(new Date(2025, 5, 20)));
    await user.click(await body().findByRole("button", { name: /June/ }));
    await waitFor(() => assert.ok(body().getByText(/^Oct/)));
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(body().queryByText(/^Oct/), null));
    await user.click(body().getByText("outside"));
    await user.click(input);
    await waitFor(() => assert.ok(body().getByRole("button", { name: /June/ })));
    assert.equal(body().queryByText(/^Oct/), null);
  });

  test(`TimePicker, MonthYearPicker and ColorPicker follow a controlled value${mode}`, async () => {
    const [{ default: TimePicker }, { default: MonthYearPicker }, { default: ColorPicker }] = await Promise.all([
      load("components/TimePicker.tsx"), load("components/MonthYearPicker.tsx"), load("components/ColorPicker.tsx"),
    ]);
    const fields = (time, month, color) => wrap(h("div", null,
      h("div", { "data-testid": "time" }, h(TimePicker, { value: time, onChange: noop })),
      h("div", { "data-testid": "month" }, h(MonthYearPicker, { value: month, onChange: noop })),
      h("div", { "data-testid": "color" }, h(ColorPicker, { value: color, onChange: noop })),
    ));
    const view = render(fields("09:15", { month: 0, year: 2024 }, "#ff0000"));
    const text = (id) => body().getByTestId(id).textContent;
    assert.match(text("time"), /09:15/);
    assert.match(text("month"), /Jan\w* ?2024/);
    assert.match(text("color"), /#ff0000/i);

    view.rerender(fields("17:45", { month: 6, year: 2026 }, "#00ff00"));
    assert.match(text("time"), /17:45/);
    assert.match(text("month"), /Jul\w* ?2026/);
    assert.match(text("color"), /#00ff00/i);
  });

  test(`FallingIcons renders one particle per count${mode}`, async () => {
    const { default: FallingIcons } = await load("components/FallingIcons.tsx");
    const icons = (count) => wrap(h(FallingIcons, { count, sizeRange: [10, 12] }));
    const view = render(icons(4));
    const particles = () => view.container.querySelectorAll(".uv-falling-particle");
    await waitFor(() => assert.equal(particles().length, 4));
    view.rerender(icons(7));
    await waitFor(() => assert.equal(particles().length, 7));
    view.rerender(icons(0));
    await waitFor(() => assert.equal(particles().length, 0));
  });

  test(`CalendarTimeline closes the event sheet once when the selected event disappears${mode}`, async () => {
    const { default: CalendarTimeline } = await load("components/CalendarTimeline.tsx");
    const calls = [];
    const event = (id) => ({ id, resourceId: "r1", start: "2026-03-07T09:00:00Z", end: "2026-03-07T10:00:00Z", title: `Event ${id}` });
    const timeline = (events) => wrap(h(CalendarTimeline, {
      resources: [{ id: "r1", label: "Room A" }], events, defaultView: "month", defaultDate: new Date("2026-03-07T00:00:00Z"),
      locale: "en", timeZone: "UTC", enableEventSheet: true, defaultSelectedEventId: "e1", defaultEventSheetOpen: true,
      renderEventSheet: ({ event: selected }) => h("p", null, `Sheet for ${selected.id}`),
      onEventSheetOpenChange: (open) => calls.push(["open", open]), onSelectedEventIdChange: (id) => calls.push(["selected", id]),
    }));
    const view = render(timeline([event("e1"), event("e2")]));
    await waitFor(() => assert.ok(body().getByText("Sheet for e1")));
    assert.deepEqual(calls, []);

    view.rerender(timeline([event("e2")]));
    await waitFor(() => assert.equal(body().queryByText("Sheet for e1"), null));
    assert.deepEqual(calls, [["open", false], ["selected", null]]);

    view.rerender(timeline([event("e1"), event("e2")]));
    await sleep(20);
    assert.equal(body().queryByText("Sheet for e1"), null, "a returning event must not reopen the sheet");
    assert.equal(calls.length, 2);
  });
}

test("CalendarTimeline asks a controlling parent to close the sheet when the selected event disappears", async () => {
  const { default: CalendarTimeline } = await load("components/CalendarTimeline.tsx");
  const calls = [];
  function Host({ events }) {
    const [open, setOpen] = React.useState(true);
    const [selected, setSelected] = React.useState("e1");
    return h(CalendarTimeline, {
      resources: [{ id: "r1", label: "Room A" }], events, defaultView: "month", defaultDate: new Date("2026-03-07T00:00:00Z"),
      locale: "en", timeZone: "UTC", enableEventSheet: true, selectedEventId: selected, eventSheetOpen: open,
      renderEventSheet: ({ event }) => h("p", null, `Sheet for ${event.id}`),
      onEventSheetOpenChange: (next) => { calls.push(["open", next]); setOpen(next); },
      onSelectedEventIdChange: (id) => { calls.push(["selected", id]); setSelected(id); },
    });
  }
  const event = { id: "e1", resourceId: "r1", start: "2026-03-07T09:00:00Z", end: "2026-03-07T10:00:00Z", title: "One" };
  const view = render(h(Host, { events: [event] }));
  await waitFor(() => assert.ok(body().getByText("Sheet for e1")));
  view.rerender(h(Host, { events: [] }));
  await waitFor(() => assert.deepEqual(calls, [["open", false], ["selected", null]]));
});

test("CalendarTimeline reports a selected event that is missing from the first render", async () => {
  const { default: CalendarTimeline } = await load("components/CalendarTimeline.tsx");
  const calls = [];
  render(h(CalendarTimeline, {
    resources: [{ id: "r1", label: "Room A" }], events: [], defaultView: "month", defaultDate: new Date("2026-03-07T00:00:00Z"),
    locale: "en", timeZone: "UTC", enableEventSheet: true, defaultSelectedEventId: "gone", defaultEventSheetOpen: true,
    onEventSheetOpenChange: (open) => calls.push(open),
  }));
  await waitFor(() => assert.deepEqual(calls, [false]));
});

test("CalendarTimeline falls back to an available view and follows default size changes", async () => {
  const { default: CalendarTimeline } = await load("components/CalendarTimeline.tsx");
  const timeline = (props) => h(CalendarTimeline, {
    resources: [{ id: "r1", label: "Room A" }], events: [], defaultDate: new Date("2026-03-07T00:00:00Z"), locale: "en", timeZone: "UTC", ...props,
  });
  const view = render(timeline({ view: ["month", "week"], defaultView: "week", defaultRowHeight: 50, defaultResourceColumnWidth: 200 }));
  assert.match(view.container.innerHTML, /200px/);
  view.rerender(timeline({ view: ["month", "day"], defaultRowHeight: 90, defaultResourceColumnWidth: 300, defaultRowHeights: { r1: 111 } }));
  await waitFor(() => assert.match(view.container.innerHTML, /300px/));
  assert.match(view.container.innerHTML, /111px/);
  assert.equal(body().queryByRole("button", { name: "Week" }), null);
});

test("DateTimePicker discards an unconfirmed date when it closes", async () => {
  const { DateTimePicker } = await load("components/DateTimePicker.tsx");
  const user = userEvent.setup({ document });
  const changes = [];
  render(h(DateTimePicker, { value: new Date(2024, 0, 15, 9, 30), onChange: (date) => changes.push(date), label: "When" }));
  const trigger = body().getByRole("combobox");
  await user.click(trigger);
  await user.click((await body().findAllByText("20"))[0]);
  await user.keyboard("{Escape}");
  await user.click(trigger);
  await user.click(await body().findByRole("button", { name: "Done" }));
  await waitFor(() => assert.equal(changes.length, 1));
  assert.equal(changes[0].getDate(), 15);
});

test("DateRangePicker text follows its range while focused", async () => {
  const { DateRangePicker } = await load("components/DatePicker.tsx");
  const user = userEvent.setup({ document });
  const range = (startDate, endDate) => h(DateRangePicker, { startDate, endDate, onChange: noop, label: "Range" });
  const view = render(range(new Date(2024, 0, 5), new Date(2024, 0, 9)));
  const input = view.container.querySelector("input[type=text]");
  await user.click(input);
  const before = input.value;
  assert.match(before, /2024.* - .*2024/);
  view.rerender(range(new Date(2025, 2, 5), new Date(2025, 2, 9)));
  await waitFor(() => assert.match(input.value, /2025.* - .*2025/));
});

test("DataTable follows the page and size props", async () => {
  const { default: DataTable } = await load("components/DataTable/index.ts");
  const data = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: `Row ${i + 1}` }));
  const table = (page) => h(DataTable, { columns: [{ key: "name", title: "Name", dataIndex: "name" }], data, rowKey: "id", page, pageSize: 3 });
  const view = render(table(1));
  assert.ok(body().getByText("Row 1"));
  view.rerender(table(3));
  await waitFor(() => assert.ok(body().getByText("Row 7")));
  assert.equal(body().queryByText("Row 1"), null);
});

test("Calendar and OverlayControls follow their props", async () => {
  const [{ default: Calendar }, { default: OverlayControls }] = await Promise.all([
    load("components/Calendar.tsx"), load("components/OverlayControls.tsx"),
  ]);
  const all = (month, value) => h("div", null,
    h(Calendar, { month }), h(OverlayControls, { mode: "review", value, max: 100, onChange: noop }));
  const view = render(all(new Date(2024, 0, 1), 20));
  assert.match(document.body.textContent, /January 2024/);
  const slider = () => view.container.querySelector("input[type=range], [role=slider]");
  assert.equal(slider().value ?? slider().getAttribute("aria-valuenow"), "20");

  view.rerender(all(new Date(2025, 5, 1), 70));
  await waitFor(() => assert.match(document.body.textContent, /June 2025/));
  assert.equal(slider().value ?? slider().getAttribute("aria-valuenow"), "70");
});

test("Breadcrumb collapses long trails, expands on click, and collapses again for a longer trail", async () => {
  const { default: Breadcrumb } = await load("components/Breadcrumb.tsx");
  const user = userEvent.setup({ document });
  const items = (n) => Array.from({ length: n }, (_, i) => ({ label: `Level ${i + 1}`, href: `/${i + 1}` }));
  const view = render(h(Breadcrumb, { items: items(8), maxItems: 4 }));
  assert.equal(body().queryByText("Level 4"), null);
  await user.click(body().getByRole("button", { name: "Show all breadcrumb items" }));
  assert.ok(body().getByText("Level 4"));
  view.rerender(h(Breadcrumb, { items: items(9), maxItems: 4 }));
  await waitFor(() => assert.equal(body().queryByText("Level 4"), null));
});

test("Default labels use the document language when no provider is mounted", async () => {
  const { useSmartLocale, useSmartTranslations } = await load("hooks/useSmartTranslations.tsx");
  const { TranslationProvider } = await load("contexts/TranslationContext.tsx");
  document.documentElement.lang = "vi";
  function Probe() {
    return h("output", null, `${useSmartLocale()}|${useSmartTranslations("DatePicker")("clear")}`);
  }
  const view = render(h(Probe));
  await waitFor(() => assert.match(view.container.textContent, /^vi\|/));
  assert.notEqual(view.container.textContent, "vi|Clear");
  view.rerender(h(TranslationProvider, { locale: "ko" }, h(Probe)));
  await waitFor(() => assert.match(view.container.textContent, /^ko\|/));
});

test("Stateful components hydrate without a mismatch", async () => {
  const { renderToString } = await import("react-dom/server");
  const { hydrateRoot } = await import("react-dom/client");
  const [{ default: Modal }, { Sheet }, { default: Breadcrumb }, { default: FallingIcons }, { DatePicker, DateRangePicker }] = await Promise.all([
    load("components/Modal.tsx"), load("components/Sheet.tsx"), load("components/Breadcrumb.tsx"),
    load("components/FallingIcons.tsx"), load("components/DatePicker.tsx"),
  ]);
  const app = () => h("main", null,
    h(Modal, { isOpen: true, onClose: noop, title: "Hydrated modal" }, "Body"),
    h(Sheet, { open: true, onOpenChange: noop, title: "Hydrated sheet" }, "Body"),
    h(Breadcrumb, { items: Array.from({ length: 8 }, (_, i) => ({ label: `L${i}`, href: `/${i}` })) }),
    h(FallingIcons, { count: 3 }),
    h(DatePicker, { value: new Date(2024, 0, 15), onChange: noop }),
    h(DateRangePicker, { startDate: new Date(2024, 0, 15), endDate: new Date(2024, 0, 18), onChange: noop }),
  );
  const { document: savedDocument, window: savedWindow } = globalThis;
  let html;
  try {
    globalThis.document = undefined;
    globalThis.window = undefined;
    html = renderToString(app());
  } finally {
    globalThis.document = savedDocument;
    globalThis.window = savedWindow;
  }
  document.documentElement.lang = "vi";
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);
  const errors = [];
  let root;
  await act(async () => { root = hydrateRoot(container, app(), { onRecoverableError: (error) => errors.push(error) }); });
  await waitFor(() => assert.ok(body().getByText("Hydrated modal") && body().getByText("Hydrated sheet")));
  assert.equal(container.querySelectorAll(".uv-falling-particle").length, 3);
  assert.deepEqual(errors, []);
  await act(async () => root.unmount());
  container.remove();
});
