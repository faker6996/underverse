import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(() => cleanup());

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

function getBodyTexts(body) {
  return body.getAllByRole("row").slice(1).map((row) => row.textContent || "");
}

test("DataTable supports client-side sort, filter, and pagination interactions", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name", sortable: true },
        { key: "status", title: "Status", dataIndex: "status", filter: { type: "text" } },
      ],
      data: [
        { id: "1", name: "Charlie", status: "archived" },
        { id: "2", name: "Alpha", status: "active" },
        { id: "3", name: "Bravo", status: "draft" },
      ],
      rowKey: "id",
      pageSize: 2,
      pageSizeOptions: [2, 5],
      size: "md",
      stickyHeader: false,
    }),
  );
  const body = within(window.document.body);

  assert.deepEqual(getBodyTexts(body).map((text) => text.trim()), ["Charliearchived", "Alphaactive"]);

  const sortButton = view.getByRole("button", { name: "Sort by Name" });
  assert.equal(sortButton.getAttribute("title"), "Sort by Name");
  fireEvent.focus(sortButton);
  assert.equal((await body.findByRole("tooltip")).textContent?.trim(), "Sort by Name");

  await user.click(sortButton);
  await waitFor(() => {
    assert.deepEqual(getBodyTexts(body).map((text) => text.trim()), ["Alphaactive", "Bravodraft"]);
  });

  await user.click(body.getByRole("button", { name: "2" }));
  await waitFor(() => {
    assert.deepEqual(getBodyTexts(body).map((text) => text.trim()), ["Charliearchived"]);
  });

  await user.click(body.getByRole("button", { name: "1" }));
  await user.click(view.getByTitle("Filter by Status"));
  const filterInput = await body.findByPlaceholderText("Search Status");
  await user.type(filterInput, "draft");

  await waitFor(() => {
    assert.deepEqual(getBodyTexts(body).map((text) => text.trim()), ["Bravodraft"]);
  });
});

test("DataTable keeps page size selector visible when the current page size fits all items", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name" },
      ],
      data: Array.from({ length: 20 }, (_, index) => ({
        id: String(index + 1),
        name: `Row ${index + 1}`,
      })),
      rowKey: "id",
      pageSize: 20,
      pageSizeOptions: [10, 20],
      size: "md",
      stickyHeader: false,
    }),
  );

  const body = within(window.document.body);

  assert.ok(body.getByRole("combobox"));
  assert.equal(body.queryByRole("button", { name: "2" }), null);

  await user.click(body.getByRole("combobox"));
  await user.click(await body.findByRole("option", { name: "10" }));

  await waitFor(() => {
    assert.equal(getBodyTexts(body).length, 10);
    assert.ok(body.getByRole("button", { name: "2" }));
  });
});

test("DataTable expands pagination edges by default and accepts paginationRange", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const rows = Array.from({ length: 200 }, (_, index) => ({ id: String(index + 1), name: `Item ${index + 1}` }));
  const props = {
    columns: [{ key: "name", title: "Name", dataIndex: "name" }],
    data: rows,
    rowKey: "id",
    pageSize: 10,
    stickyHeader: false,
  };

  const view = render(React.createElement(DataTable, props));
  const body = within(window.document.body);

  assert.ok(body.getByRole("button", { name: "5" }));
  assert.ok(body.getByRole("button", { name: "16" }));
  assert.equal(body.queryByRole("button", { name: "6" }), null);

  view.rerender(React.createElement(DataTable, { ...props, paginationRange: 2 }));
  assert.ok(body.getByRole("button", { name: "2" }));
  assert.ok(body.getByRole("button", { name: "19" }));
  assert.equal(body.queryByRole("button", { name: "3" }), null);

  view.rerender(React.createElement(DataTable, { ...props, data: rows.slice(0, 100) }));
  assert.ok(body.getByRole("button", { name: "3" }));
  assert.ok(body.getByRole("button", { name: "8" }));
  assert.equal(body.queryByRole("button", { name: "4" }), null);
});

test("DataTable hides the toolbar row when showToolbar is false", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;

  const view = render(
    React.createElement(DataTable, {
      columns: [{ key: "name", title: "Name", dataIndex: "name" }],
      data: [{ id: "1", name: "Ada Lovelace" }],
      rowKey: "id",
      caption: "People",
      toolbar: React.createElement("button", null, "Custom action"),
      showToolbar: false,
      stickyHeader: false,
    }),
  );

  assert.equal(view.queryByText("People"), null);
  assert.equal(view.queryByRole("button", { name: "Density" }), null);
  assert.equal(view.queryByRole("button", { name: "Columns" }), null);
  assert.equal(view.queryByRole("button", { name: "Custom action" }), null);
});

test("DataTable uppercases all header levels when uppercaseHeader is enabled", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;

  const view = render(
    React.createElement(DataTable, {
      columns: [
        {
          key: "profile",
          title: "Profile details",
          children: [
            { key: "name", title: "Full name", dataIndex: "name" },
          ],
        },
      ],
      data: [{ id: "1", name: "Ada Lovelace" }],
      rowKey: "id",
      uppercaseHeader: true,
      stickyHeader: false,
    }),
  );

  const headerCells = view.container.querySelectorAll("th");
  assert.equal(headerCells.length, 2);
  headerCells.forEach((headerCell) => {
    assert.equal(headerCell.classList.contains("uppercase"), true);
  });
});

test("DataTable applies colorTag background to fixed leaf headers", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name", fixed: "left", colorTag: "#19386e" },
        { key: "status", title: "Status", dataIndex: "status" },
      ],
      data: [{ id: "1", name: "Alpha", status: "active" }],
      rowKey: "id",
      pageSize: 10,
      stickyHeader: false,
    }),
  );

  const headerCell = await waitFor(() => {
    const element = view.container.querySelector('th[data-underverse-column-key="name"]');
    assert.ok(element);
    return element;
  });

  assert.match(headerCell.style.backgroundColor, /25,\s*56,\s*110/);
});

test("DataTable groups column visibility items by colorTag", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name", colorTag: "#19386e" },
        { key: "email", title: "Email", dataIndex: "email", colorTag: "#19386e" },
        { key: "status", title: "Status", dataIndex: "status" },
      ],
      data: [{ id: "1", name: "Alpha", email: "alpha@example.com", status: "active" }],
      rowKey: "id",
      pageSize: 10,
      stickyHeader: false,
      columnColorGroups: {
        "#19386e": { label: "Personal" },
      },
      labels: {
        columns: "Columns",
      },
    }),
  );

  const body = within(window.document.body);
  await user.click(body.getByRole("button", { name: "Columns" }));
  const menu = body.getByRole("menu");
  const menuScope = within(menu);

  assert.ok(await body.findByText("Personal"));
  assert.ok(body.getByText("Other"));
  assert.ok(menuScope.getByRole("menuitem", { name: "Name" }));
  assert.ok(menuScope.getByRole("menuitem", { name: "Email" }));
  assert.ok(menuScope.getByRole("menuitem", { name: "Status" }));
});

test("DataTable updates header alignment from the toolbar toggle", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name" },
      ],
      data: [{ id: "1", name: "Alpha" }],
      rowKey: "id",
      pageSize: 10,
      stickyHeader: false,
      enableHeaderAlignToggle: true,
      labels: {
        headerAlign: "Header Align",
        alignRight: "Right",
      },
    }),
  );

  const body = within(window.document.body);
  const getHeaderCell = () => {
    const element = view.container.querySelector('th[data-underverse-column-key="name"]');
    assert.ok(element);
    return element;
  };

  assert.ok(getHeaderCell().className.includes("text-center"));

  await user.click(body.getByRole("button", { name: "Header Align" }));
  await user.click(body.getByRole("menuitem", { name: "Right" }));

  await waitFor(() => {
    assert.ok(getHeaderCell().className.includes("text-right"));
  });
});

test("DataTable left-aligns body cells by default and supports per-column alignment", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name" },
        { key: "amount", title: "Amount", dataIndex: "amount", align: "right" },
      ],
      data: [{ id: "1", name: "Alpha", amount: "100" }],
      rowKey: "id",
      pageSize: 10,
      stickyHeader: false,
    }),
  );

  const nameCell = view.container.querySelector('td[data-underverse-column-key="name"]');
  const amountCell = view.container.querySelector('td[data-underverse-column-key="amount"]');
  assert.ok(nameCell?.className.includes("text-left"));
  assert.ok(amountCell?.className.includes("text-right"));

  const amountHeader = view.container.querySelector('th[data-underverse-column-key="amount"]');
  assert.ok(amountHeader?.className.includes("text-center"));
});

test("DataTable keeps sortable header titles centered independently from end-positioned sort controls", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name", sortable: true },
      ],
      data: [{ id: "1", name: "Alpha" }],
      rowKey: "id",
      pageSize: 10,
      stickyHeader: false,
    }),
  );

  const headerCell = view.container.querySelector('th[data-underverse-column-key="name"]');
  const headerContent = view.container.querySelector('[data-underverse-datatable-header-content="name"]');
  const sortButton = headerCell?.querySelector('button[aria-label="Sort by Name"]');

  assert.ok(headerCell?.className.includes("text-center"));
  assert.ok(headerContent?.className.includes("grid-cols-[1fr_auto_1fr]"));
  assert.ok(sortButton?.className.includes("justify-self-end"));
});

test("DataTable persists page size with storageKey across remounts", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });
  const rows = Array.from({ length: 25 }, (_, index) => ({
    id: String(index + 1),
    name: `Row ${index + 1}`,
  }));

  window.localStorage.clear();

  const firstView = render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name" },
      ],
      data: rows,
      rowKey: "id",
      pageSize: 10,
      pageSizeOptions: [10, 20],
      stickyHeader: false,
      storageKey: "datatable-page-size-persist",
    }),
  );

  let body = within(window.document.body);
  await user.click(body.getByRole("combobox"));
  await user.click(await body.findByRole("option", { name: "20" }));

  await waitFor(() => {
    assert.equal(window.localStorage.getItem("datatable_datatable-page-size-persist_pageSize"), "20");
    assert.equal(getBodyTexts(body).length, 20);
  });

  firstView.unmount();

  render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name" },
      ],
      data: rows,
      rowKey: "id",
      pageSize: 10,
      pageSizeOptions: [10, 20],
      stickyHeader: false,
      storageKey: "datatable-page-size-persist",
    }),
  );

  body = within(window.document.body);
  await waitFor(() => {
    assert.equal(getBodyTexts(body).length, 20);
  });
});

test("DataTable derives accessible labels from JSX column titles", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement(DataTable, {
      columns: [
        {
          key: "status",
          title: React.createElement("span", null, "Status", React.createElement("strong", null, " Label")),
          dataIndex: "status",
          sortable: true,
          filter: { type: "text" },
        },
      ],
      data: [{ id: "1", status: "active" }],
      rowKey: "id",
      pageSize: 10,
      size: "md",
      stickyHeader: false,
    }),
  );

  const body = within(window.document.body);
  const sortButton = body.getByRole("button", { name: "Sort by Status Label" });
  const filterButton = body.getByRole("button", { name: "Filter by Status Label" });

  await user.click(filterButton);
  await body.findByPlaceholderText("Search Status Label");
  assert.equal(sortButton.getAttribute("title"), "Sort by Status Label");
  assert.equal(filterButton.getAttribute("title"), "Filter by Status Label");
});

test("DataTable supports density and column visibility controls", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "name", title: "Name", dataIndex: "name" },
        { key: "status", title: "Status", dataIndex: "status" },
        { key: "role", title: "Role", dataIndex: "role" },
      ],
      data: [{ id: "1", name: "Alpha", status: "active", role: "admin" }],
      rowKey: "id",
      pageSize: 10,
      size: "md",
      stickyHeader: false,
    }),
  );
  const body = within(window.document.body);

  const getFirstDataRow = () => body.getAllByRole("row")[1];
  assert.match(getFirstDataRow().className, /\bh-12\b/);

  await user.click(body.getByRole("button", { name: /density/i }));
  await user.click(body.getByRole("menuitem", { name: /comfortable/i }));
  await waitFor(() => {
    assert.match(getFirstDataRow().className, /\bh-14\b/);
  });

  await user.click(body.getByRole("button", { name: /columns/i }));
  const columnsMenu = body.getByRole("menu");
  await user.click(within(columnsMenu).getByRole("menuitem", { name: "Status" }));
  await waitFor(() => {
    assert.equal(body.queryByRole("columnheader", { name: /status/i }), null);
    assert.equal(view.queryByText("active"), null);
    assert.deepEqual(getBodyTexts(body).map((text) => text.trim()), ["Alphaadmin"]);
  });
  await user.click(window.document.body);
});

test("DataTable shows full cell text on hover and focus for overflowing plain-text cells", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });
  const body = within(window.document.body);

  render(
    React.createElement(DataTable, {
      columns: [
        { key: "hash", title: "Password_hash", dataIndex: "hash", width: 160 },
      ],
      data: [
        { id: "1", hash: "$2a$11$9w9RjWXhGswmlZKSDA8A9JqjvT7L9r4u9o1e2t3u4v5w6x7y8z9" },
      ],
      rowKey: "id",
      pageSize: 10,
      size: "md",
      stickyHeader: false,
    }),
  );

  const cellTrigger = await body.findByRole("button", { name: /\$2a\$11\$9w9Rj/i });
  Object.defineProperty(cellTrigger, "clientWidth", { configurable: true, value: 120 });
  Object.defineProperty(cellTrigger, "scrollWidth", { configurable: true, value: 520 });

  await user.hover(cellTrigger);

  await user.unhover(cellTrigger);
  await user.click(cellTrigger);
  assert.equal(window.document.activeElement, cellTrigger);
  assert.equal(cellTrigger.getAttribute("title"), null);
});

test("DataTable auto-fits a leaf column on header double click", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "email", title: "Email", dataIndex: "email", width: 120 },
      ],
      data: [
        { id: "1", email: "avery.long.email.alias.for.autofit@example-enterprise.com" },
      ],
      rowKey: "id",
      pageSize: 10,
      size: "md",
      stickyHeader: false,
    }),
  );

  const headerCell = await waitFor(() => {
    const element = view.container.querySelector('th[data-underverse-column-key="email"]');
    assert.ok(element);
    return element;
  });

  const bodyCell = await waitFor(() => {
    const element = view.container.querySelector('td[data-underverse-column-key="email"]');
    assert.ok(element);
    return element;
  });

  const bodyContent = bodyCell.querySelector("button");
  assert.ok(bodyContent);

  Object.defineProperty(headerCell, "scrollWidth", { configurable: true, value: 160 });
  Object.defineProperty(bodyCell, "scrollWidth", { configurable: true, value: 340 });
  Object.defineProperty(bodyContent, "scrollWidth", { configurable: true, value: 340 });
  Object.defineProperty(headerCell, "clientWidth", { configurable: true, value: 120 });
  Object.defineProperty(bodyCell, "clientWidth", { configurable: true, value: 120 });
  Object.defineProperty(bodyContent, "clientWidth", { configurable: true, value: 120 });
  headerCell.getBoundingClientRect = () => ({ width: 120, height: 48, top: 0, left: 0, right: 120, bottom: 48, x: 0, y: 0, toJSON() {} });
  bodyCell.getBoundingClientRect = () => ({ width: 120, height: 48, top: 0, left: 0, right: 120, bottom: 48, x: 0, y: 0, toJSON() {} });
  bodyContent.getBoundingClientRect = () => ({ width: 120, height: 24, top: 0, left: 0, right: 120, bottom: 24, x: 0, y: 0, toJSON() {} });

  const autoFitHandle = within(headerCell).getByRole("button", { name: "Auto fit Email" });

  fireEvent.doubleClick(autoFitHandle);

  const widthAfterFit = Number.parseFloat(headerCell.style.width);
  await waitFor(() => {
    assert.ok(Number.isFinite(Number.parseFloat(headerCell.style.width)));
    assert.ok(Number.parseFloat(headerCell.style.width) > 120);
  });

  fireEvent.doubleClick(headerCell);

  await waitFor(() => {
    assert.equal(Number.parseFloat(headerCell.style.width), widthAfterFit);
  });

  fireEvent.doubleClick(autoFitHandle);

  await waitFor(() => {
    assert.equal(Number.parseFloat(headerCell.style.width), widthAfterFit);
  });
});

test("DataTable skips auto-fit when a column is already wide enough", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "email", title: "Email", dataIndex: "email", width: 420 },
      ],
      data: [
        { id: "1", email: "already.roomy.column@example-enterprise.com" },
      ],
      rowKey: "id",
      pageSize: 10,
      size: "md",
      stickyHeader: false,
    }),
  );

  const headerCell = await waitFor(() => {
    const element = view.container.querySelector('th[data-underverse-column-key="email"]');
    assert.ok(element);
    return element;
  });

  const bodyCell = await waitFor(() => {
    const element = view.container.querySelector('td[data-underverse-column-key="email"]');
    assert.ok(element);
    return element;
  });

  const bodyContent = bodyCell.querySelector("button");
  assert.ok(bodyContent);

  Object.defineProperty(headerCell, "scrollWidth", { configurable: true, value: 160 });
  Object.defineProperty(bodyCell, "scrollWidth", { configurable: true, value: 342 });
  Object.defineProperty(bodyContent, "scrollWidth", { configurable: true, value: 342 });
  Object.defineProperty(headerCell, "clientWidth", { configurable: true, value: 420 });
  Object.defineProperty(bodyCell, "clientWidth", { configurable: true, value: 420 });
  Object.defineProperty(bodyContent, "clientWidth", { configurable: true, value: 342 });
  headerCell.getBoundingClientRect = () => ({ width: 420, height: 48, top: 0, left: 0, right: 420, bottom: 48, x: 0, y: 0, toJSON() {} });
  bodyCell.getBoundingClientRect = () => ({ width: 420, height: 48, top: 0, left: 0, right: 420, bottom: 48, x: 0, y: 0, toJSON() {} });
  bodyContent.getBoundingClientRect = () => ({ width: 342, height: 24, top: 0, left: 0, right: 342, bottom: 24, x: 0, y: 0, toJSON() {} });

  const autoFitHandle = within(headerCell).getByRole("button", { name: "Auto fit Email" });
  fireEvent.doubleClick(autoFitHandle);

  await waitFor(() => {
    assert.equal(headerCell.style.width, "420px");
  });
});

test("DataTable can virtualize large body row sets", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  let renderCount = 0;
  const data = Array.from({ length: 1000 }, (_, index) => ({
    id: String(index + 1),
    name: `Row ${index + 1}`,
  }));

  const view = render(
    React.createElement(DataTable, {
      columns: [
        {
          key: "name",
          title: "Name",
          dataIndex: "name",
          render: (value) => {
            renderCount += 1;
            return React.createElement("span", null, value);
          },
        },
      ],
      data,
      rowKey: "id",
      pageSize: 1000,
      stickyHeader: true,
      maxHeight: 160,
      virtualizedRows: true,
      estimatedRowHeight: 40,
      overscan: 2,
      useOverlayScrollbar: true,
    }),
  );

  const viewport = view.container.querySelector("[data-os-ignore]");
  assert.ok(viewport, "Virtualized table viewport should ignore OverlayScrollbars");
  assert.ok(renderCount > 0, "Expected visible rows to render");
  assert.ok(renderCount < 80, `Expected virtualized rendering to avoid all rows, got ${renderCount}`);
  assert.equal(view.container.textContent.includes("Row 1000"), false);
});

test("DataTable sortable header tooltips support Vietnamese (vi), Korean (ko), and English (en) without mixed-language fallbacks", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const translationMod = await importTsModule(path.join(componentsRoot, "../contexts/TranslationContext.tsx"));
  const TranslationProvider = translationMod.TranslationProvider;

  // 1. Vietnamese locale
  const viView = render(
    React.createElement(
      TranslationProvider,
      { locale: "vi" },
      React.createElement(DataTable, {
        columns: [{ key: "holiday", title: "Tên ngày nghỉ", sortable: true }],
        data: [{ holiday: "Tết Nguyên Đán" }],
        rowKey: "holiday",
      }),
    ),
  );
  const viSortButton = viView.getByRole("button", { name: "Sắp xếp theo Tên ngày nghỉ" });
  assert.equal(viSortButton.getAttribute("aria-label"), "Sắp xếp theo Tên ngày nghỉ");
  assert.equal(viSortButton.getAttribute("title"), "Sắp xếp theo Tên ngày nghỉ");
  assert.equal(viView.container.textContent.includes("Sort by"), false, "Vietnamese header must not contain 'Sort by'");
  viView.unmount();

  // 2. Korean locale
  const koView = render(
    React.createElement(
      TranslationProvider,
      { locale: "ko" },
      React.createElement(DataTable, {
        columns: [{ key: "holiday", title: "휴일명", sortable: true }],
        data: [{ holiday: "설날" }],
        rowKey: "holiday",
      }),
    ),
  );
  const koSortButton = koView.getByRole("button", { name: "정렬 기준 휴일명" });
  assert.equal(koSortButton.getAttribute("aria-label"), "정렬 기준 휴일명");
  assert.equal(koSortButton.getAttribute("title"), "정렬 기준 휴일명");
  assert.equal(koView.container.textContent.includes("Sort by"), false, "Korean header must not contain 'Sort by'");
  koView.unmount();

  // 3. English locale
  const enView = render(
    React.createElement(
      TranslationProvider,
      { locale: "en" },
      React.createElement(DataTable, {
        columns: [{ key: "holiday", title: "Holiday Name", sortable: true }],
        data: [{ holiday: "New Year" }],
        rowKey: "holiday",
      }),
    ),
  );
  const enSortButton = enView.getByRole("button", { name: "Sort by Holiday Name" });
  assert.equal(enSortButton.getAttribute("aria-label"), "Sort by Holiday Name");
  assert.equal(enSortButton.getAttribute("title"), "Sort by Holiday Name");
  enView.unmount();
});

test("DataTable sortable header tooltips support sortByLabel prop override and no-translation omission", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const translationMod = await importTsModule(path.join(componentsRoot, "../contexts/TranslationContext.tsx"));
  const TranslationProvider = translationMod.TranslationProvider;
  const user = userEvent.setup({ document: window.document });

  // Custom sortByLabel override
  const customView = render(
    React.createElement(DataTable, {
      columns: [{ key: "name", title: "Tên ngày nghỉ", dataIndex: "name", sortable: true }],
      data: [{ name: "Charlie" }],
      rowKey: "name",
      sortByLabel: "Sắp xếp theo",
    }),
  );
  const customSortButton = customView.getByRole("button", { name: "Sắp xếp theo Tên ngày nghỉ" });
  assert.equal(customSortButton.getAttribute("title"), "Sắp xếp theo Tên ngày nghỉ");
  customView.unmount();

  // Omitted translation: no sortBy text provided in context or prop
  const noTransView = render(
    React.createElement(
      TranslationProvider,
      {
        locale: "vi",
        translations: { vi: { Common: { sortBy: "" } } },
        i18n: { sortBy: "" },
      },
      React.createElement(DataTable, {
        columns: [{ key: "name", title: "Tên ngày nghỉ", dataIndex: "name", sortable: true }],
        data: [{ id: "2", name: "Bravo" }, { id: "1", name: "Alpha" }],
        rowKey: "id",
      }),
    ),
  );
  const noTransButton = noTransView.container.querySelector('[data-underverse-datatable-header-content="name"] button');
  assert.ok(noTransButton, "Sort button should exist when column is sortable");
  assert.equal(noTransButton.getAttribute("aria-label"), "Tên ngày nghỉ");
  assert.equal(noTransButton.getAttribute("title"), null);

  // Sorting functionality still works
  await user.click(noTransButton);
  const body = within(window.document.body);
  await waitFor(() => {
    assert.deepEqual(getBodyTexts(body).map((t) => t.trim()), ["Alpha", "Bravo"]);
  });
  noTransView.unmount();
});

test("DataTable supports multi-column sorting where the first sorted column remains prioritized", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "DataTable/index.ts"));
  const DataTable = mod.default;
  const user = userEvent.setup({ document: window.document });

  const data = [
    { id: "1", role: "user", name: "Charlie" },
    { id: "2", role: "admin", name: "Bob" },
    { id: "3", role: "admin", name: "Alice" },
    { id: "4", role: "user", name: "Alpha" },
  ];

  const view = render(
    React.createElement(DataTable, {
      columns: [
        { key: "role", title: "Role", dataIndex: "role", sortable: true },
        { key: "name", title: "Name", dataIndex: "name", sortable: true },
      ],
      data,
      rowKey: "id",
      pageSize: 10,
    }),
  );

  const roleSortButton = view.getByRole("button", { name: "Sort by Role" });
  const nameSortButton = view.getByRole("button", { name: "Sort by Name" });
  const body = within(window.document.body);

  // 1. Sort by Role (ASC): admin rows first, then user rows
  await user.click(roleSortButton);
  await waitFor(() => {
    assert.deepEqual(
      getBodyTexts(body).map((t) => t.trim()),
      ["adminBob", "adminAlice", "userCharlie", "userAlpha"],
    );
  });

  // 2. Click Name to sort by Name (ASC) as secondary criteria
  // Role remains Priority 1 (ASC), Name becomes Priority 2 (ASC).
  // For admin: Alice comes before Bob. For user: Alpha comes before Charlie.
  await user.click(nameSortButton);
  await waitFor(() => {
    assert.deepEqual(
      getBodyTexts(body).map((t) => t.trim()),
      ["adminAlice", "adminBob", "userAlpha", "userCharlie"],
    );
  });

  // Priority indicator badges (1 for role, 2 for name) should be rendered
  assert.equal(roleSortButton.textContent?.trim(), "1");
  assert.equal(nameSortButton.textContent?.trim(), "2");

  // 3. Toggle Name to DESC:
  // Role remains Priority 1 (ASC), Name is Priority 2 (DESC).
  // For admin: Bob before Alice. For user: Charlie before Alpha.
  await user.click(nameSortButton);
  await waitFor(() => {
    assert.deepEqual(
      getBodyTexts(body).map((t) => t.trim()),
      ["adminBob", "adminAlice", "userCharlie", "userAlpha"],
    );
  });
  assert.equal(roleSortButton.textContent?.trim(), "1");
  assert.equal(nameSortButton.textContent?.trim(), "2");

  // 4. Toggle Role to DESC:
  // Role remains Priority 1 (DESC), Name is Priority 2 (DESC).
  // user comes before admin. For user: Charlie before Alpha. For admin: Bob before Alice.
  await user.click(roleSortButton);
  await waitFor(() => {
    assert.deepEqual(
      getBodyTexts(body).map((t) => t.trim()),
      ["userCharlie", "userAlpha", "adminBob", "adminAlice"],
    );
  });
  assert.equal(roleSortButton.textContent?.trim(), "1");
  assert.equal(nameSortButton.textContent?.trim(), "2");

  // 5. Click Name again to remove it from sort:
  // Only Role remains (DESC, Priority 1), priority badge disappears
  await user.click(nameSortButton);
  await waitFor(() => {
    assert.equal(roleSortButton.textContent?.trim(), "");
    assert.equal(nameSortButton.textContent?.trim(), "");
  });

  view.unmount();
});


