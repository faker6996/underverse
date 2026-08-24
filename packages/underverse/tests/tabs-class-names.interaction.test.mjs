import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(() => cleanup());

const tabsModulePath = path.resolve(import.meta.dirname, "../src/components/Tab.tsx");

test("Tabs applies consumer classes to triggers by active state and to the underline indicator", async () => {
  const { Tabs } = await importTsModule(tabsModulePath);
  const user = userEvent.setup({ document: window.document });

  render(
    React.createElement(Tabs, {
      tabs: [
        { label: "Overview", value: "overview", content: "Overview content" },
        { label: "Details", value: "details", content: "Details content" },
      ],
      variant: "underline",
      tabClassName: "tabs-trigger px-8",
      activeTabClassName: "tabs-trigger-active text-brand-light-blue-500",
      inactiveTabClassName: "tabs-trigger-inactive opacity-40",
      indicatorClassName: "tabs-indicator h-1 bg-brand-light-blue-500",
    }),
  );

  const body = within(window.document.body);
  const overviewTab = body.getByRole("tab", { name: "Overview" });
  const detailsTab = body.getByRole("tab", { name: "Details" });
  const indicator = window.document.querySelector(".tabs-indicator");

  assert.ok(overviewTab.classList.contains("tabs-trigger"));
  assert.ok(detailsTab.classList.contains("tabs-trigger"));
  assert.ok(overviewTab.classList.contains("tabs-trigger-active"));
  assert.ok(detailsTab.classList.contains("tabs-trigger-inactive"));
  assert.ok(overviewTab.classList.contains("px-8"));
  assert.equal(overviewTab.classList.contains("px-4"), false);
  assert.ok(overviewTab.classList.contains("text-brand-light-blue-500"));
  assert.equal(overviewTab.classList.contains("text-primary"), false);
  assert.ok(indicator?.classList.contains("h-1"));
  assert.equal(indicator?.classList.contains("h-0.5"), false);
  assert.ok(indicator?.classList.contains("bg-brand-light-blue-500"));
  assert.equal(indicator?.classList.contains("bg-primary"), false);

  await user.click(detailsTab);

  assert.ok(overviewTab.classList.contains("tabs-trigger-inactive"));
  assert.equal(overviewTab.classList.contains("tabs-trigger-active"), false);
  assert.ok(detailsTab.classList.contains("tabs-trigger-active"));
  assert.equal(detailsTab.classList.contains("tabs-trigger-inactive"), false);
});
