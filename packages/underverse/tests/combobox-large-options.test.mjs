import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(() => cleanup());

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

const largeOptions = Array.from({ length: 1000 }, (_, index) => ({
  label: `User ${index + 1}`,
  value: `user-${index + 1}`,
}));

test("Combobox virtualized rendering does not render every large-list option", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "Combobox.tsx"));
  const user = userEvent.setup({ document: window.document });
  let renderCount = 0;

  render(
    React.createElement(mod.Combobox, {
      options: largeOptions,
      value: null,
      onChange: () => {},
      label: "User",
      usePortal: false,
      virtualized: true,
      maxHeight: 120,
      estimatedItemHeight: 40,
      overscan: 2,
      renderOption: (option) => {
        renderCount += 1;
        return React.createElement("span", null, option.label);
      },
    }),
  );

  await user.click(within(window.document.body).getByRole("combobox", { name: /user/i }));

  assert.ok(renderCount > 0, "Expected visible options to render");
  assert.ok(renderCount < 40, `Expected virtualized rendering to avoid all options, got ${renderCount}`);
});

test("Combobox manual search can prompt before minimum query length", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "Combobox.tsx"));
  const user = userEvent.setup({ document: window.document });
  const queries = [];

  render(
    React.createElement(mod.Combobox, {
      options: largeOptions,
      value: null,
      onChange: () => {},
      label: "Assignee",
      usePortal: false,
      searchMode: "manual",
      onSearchChange: (query) => queries.push(query),
      minSearchLength: 2,
      showSearchPromptWhenEmptyQuery: true,
      renderOption: (option) => React.createElement("span", null, option.label),
    }),
  );

  await user.click(within(window.document.body).getByRole("combobox", { name: /assignee/i }));

  assert.ok(within(window.document.body).getByText("Type at least 2 characters to search"));
  assert.equal(window.document.body.textContent.includes("User 1"), false);

  await user.type(within(window.document.body).getByPlaceholderText("Search…"), "ab");

  assert.ok(queries.includes("ab"));
});

test("Combobox enableSearch=false hides search UI and shows all options", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "Combobox.tsx"));
  const user = userEvent.setup({ document: window.document });
  const queries = [];
  const options = Array.from({ length: 12 }, (_, index) => `Option ${index + 1}`);
  let changedValue = null;

  render(
    React.createElement(mod.Combobox, {
      options,
      value: "Option 2",
      onChange: (value) => {
        changedValue = value;
      },
      allowClear: true,
      onSearchChange: (query) => queries.push(query),
      minSearchLength: 2,
      maxInitialOptions: 3,
      enableSearch: false,
      usePortal: false,
    }),
  );

  const trigger = within(window.document.body).getByRole("combobox");
  await user.click(trigger);

  assert.equal(within(window.document.body).queryByPlaceholderText("Search…"), null);
  assert.equal(window.document.body.querySelector(".lucide-search"), null);
  assert.equal(within(window.document.body).getAllByRole("option").length, options.length);
  assert.deepEqual(queries, []);

  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  fireEvent.keyDown(trigger, { key: "Enter" });
  assert.equal(changedValue, "Option 1");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  await user.click(within(window.document.body).getByRole("button", { name: /clear selection/i }));
  assert.equal(changedValue, null);
});

test("Combobox enableSearch=true always shows search input for small option lists", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "Combobox.tsx"));
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement(mod.Combobox, {
      options: ["Alpha", "Beta"],
      value: null,
      onChange: () => {},
      enableSearch: true,
      usePortal: false,
    }),
  );

  await user.click(within(window.document.body).getByRole("combobox"));
  assert.ok(within(window.document.body).getByPlaceholderText("Search…"));
});

test("Combobox keeps automatic search behavior when enableSearch is omitted", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "Combobox.tsx"));
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement("div", null,
      React.createElement(mod.Combobox, {
        id: "small-options",
        options: ["Alpha", "Beta"],
        value: null,
        onChange: () => {},
        usePortal: false,
      }),
      React.createElement(mod.Combobox, {
        id: "large-options",
        options: Array.from({ length: 11 }, (_, index) => `Option ${index + 1}`),
        value: null,
        onChange: () => {},
        usePortal: false,
      }),
    ),
  );

  await user.click(window.document.getElementById("small-options"));
  assert.equal(within(window.document.body).queryByPlaceholderText("Search…"), null);

  await user.click(window.document.getElementById("large-options"));
  assert.ok(within(window.document.body).getByPlaceholderText("Search…"));
});

test("Combobox uses selectedOption only when it matches value", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "Combobox.tsx"));

  render(
    React.createElement("div", null,
      React.createElement(mod.Combobox, {
        id: "selected-from-options",
        options: [{ label: "Correct User", value: "user-1" }],
        selectedOption: { label: "Wrong User", value: "user-2" },
        value: "user-1",
        onChange: () => {},
      }),
      React.createElement(mod.Combobox, {
        id: "selected-from-fallback",
        options: [],
        selectedOption: { label: "Fallback User", value: "user-3" },
        value: "user-3",
        onChange: () => {},
      }),
    ),
  );

  assert.ok(window.document.body.textContent.includes("Correct User"));
  assert.ok(window.document.body.textContent.includes("Fallback User"));
  assert.equal(window.document.body.textContent.includes("Wrong User"), false);
});

test("Combobox listbox id and option ids are scoped per instance", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "Combobox.tsx"));
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement("div", null,
      React.createElement(mod.Combobox, {
        id: "first-combobox",
        options: ["Alpha"],
        value: null,
        onChange: () => {},
        label: "First",
        usePortal: false,
      }),
      React.createElement(mod.Combobox, {
        id: "second-combobox",
        options: ["Alpha"],
        value: null,
        onChange: () => {},
        label: "Second",
        usePortal: false,
      }),
    ),
  );

  const body = within(window.document.body);
  const firstTrigger = body.getByRole("combobox", { name: /first/i });
  const secondTrigger = body.getByRole("combobox", { name: /second/i });

  await user.click(firstTrigger);
  await user.click(secondTrigger);

  assert.equal(firstTrigger.getAttribute("aria-controls"), "first-combobox-listbox");
  assert.equal(secondTrigger.getAttribute("aria-controls"), "second-combobox-listbox");
  assert.equal(window.document.getElementById("first-combobox-listbox")?.getAttribute("role"), "listbox");
  assert.equal(window.document.getElementById("second-combobox-listbox")?.getAttribute("role"), "listbox");
  assert.ok(window.document.getElementById("first-combobox-item-0"));
  assert.ok(window.document.getElementById("second-combobox-item-0"));
  assert.equal(window.document.querySelectorAll("#combobox-item-0").length, 0);
});

test("MultiCombobox virtualized rendering does not render every large-list option", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "MultiCombobox.tsx"));
  const user = userEvent.setup({ document: window.document });
  let renderCount = 0;

  render(
    React.createElement(mod.MultiCombobox, {
      options: largeOptions,
      value: [],
      onChange: () => {},
      label: "Users",
      virtualized: true,
      maxHeight: 120,
      estimatedItemHeight: 40,
      overscan: 2,
      renderOption: (option) => {
        renderCount += 1;
        return React.createElement("span", null, option.label);
      },
    }),
  );

  await user.click(within(window.document.body).getByRole("combobox", { name: /users/i }));
  fireEvent.scroll(within(window.document.body).getByRole("listbox"), { target: { scrollTop: 200 } });

  const listbox = within(window.document.body).getByRole("listbox");
  assert.equal(listbox.hasAttribute("data-os-ignore"), true);

  assert.ok(renderCount > 0, "Expected visible options to render");
  assert.ok(renderCount < 80, `Expected virtualized rendering to avoid all options, got ${renderCount}`);
});

test("MultiCombobox aligns its placeholder to the left", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "MultiCombobox.tsx"));

  render(
    React.createElement(mod.MultiCombobox, {
      options: ["Alpha"],
      value: [],
      onChange: () => {},
      placeholder: "Choose items",
    }),
  );

  const placeholder = within(window.document.body).getByText("Choose items");
  assert.ok(placeholder.classList.contains("text-left"));
});

test("MultiCombobox enableSearch=false hides search UI and shows all options", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "MultiCombobox.tsx"));
  const user = userEvent.setup({ document: window.document });
  const options = Array.from({ length: 12 }, (_, index) => `Option ${index + 1}`);
  const queries = [];
  let changedValue = null;

  render(
    React.createElement(mod.MultiCombobox, {
      options,
      value: ["Option 2"],
      onChange: (value) => {
        changedValue = value;
      },
      onSearchChange: (query) => queries.push(query),
      minSearchLength: 2,
      maxInitialOptions: 3,
      enableSearch: false,
    }),
  );

  const trigger = within(window.document.body).getByRole("combobox");
  await user.click(trigger);

  assert.equal(within(window.document.body).queryByPlaceholderText("Search..."), null);
  assert.equal(window.document.body.querySelector(".lucide-search"), null);
  assert.equal(within(window.document.body).getAllByRole("option").length, options.length);
  assert.deepEqual(queries, []);

  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  fireEvent.keyDown(trigger, { key: "Enter" });
  assert.deepEqual(changedValue, ["Option 2", "Option 1"]);
  assert.equal(trigger.getAttribute("aria-activedescendant"), `${trigger.id}-option-0`);
});

test("MultiCombobox enableSearch=true always shows search input for small option lists", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "MultiCombobox.tsx"));
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement(mod.MultiCombobox, {
      options: ["Alpha", "Beta"],
      value: [],
      onChange: () => {},
      enableSearch: true,
    }),
  );

  await user.click(within(window.document.body).getByRole("combobox"));
  assert.ok(within(window.document.body).getByPlaceholderText("Search..."));
});

test("MultiCombobox keeps automatic search behavior when enableSearch is omitted", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "MultiCombobox.tsx"));
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement("div", null,
      React.createElement(mod.MultiCombobox, {
        id: "small-multi-options",
        options: ["Alpha", "Beta"],
        value: [],
        onChange: () => {},
      }),
      React.createElement(mod.MultiCombobox, {
        id: "large-multi-options",
        options: Array.from({ length: 11 }, (_, index) => `Option ${index + 1}`),
        value: [],
        onChange: () => {},
      }),
    ),
  );

  await user.click(window.document.getElementById("small-multi-options"));
  assert.equal(within(window.document.body).queryByPlaceholderText("Search..."), null);

  await user.click(window.document.getElementById("large-multi-options"));
  assert.ok(within(window.document.body).getByPlaceholderText("Search..."));
});
