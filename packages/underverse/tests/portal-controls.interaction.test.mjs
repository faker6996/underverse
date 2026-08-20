import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import { JSDOM } from "jsdom";
import React, { createRoot } from "./helpers/workspace-react.mjs";
import { act, fireEvent, waitFor, within } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");
const mountedRoots = [];
const popupRealms = [];

afterEach(async () => {
  for (const root of mountedRoots.splice(0).reverse()) {
    await act(async () => root.unmount());
  }
  for (const popup of popupRealms.splice(0)) popup.window.close();
});

function createPopupRoot() {
  const popup = new JSDOM("<!doctype html><html><body><div id=\"root\"></div></body></html>", {
    url: "http://popup.local/",
    pretendToBeVisual: true,
  });
  popupRealms.push(popup);
  return { popup, container: popup.window.document.getElementById("root") };
}

async function renderInto(container, element) {
  const root = createRoot(container);
  mountedRoots.push(root);
  await act(async () => {
    root.render(element);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

test("Sheet portals and handles Escape in the configured secondary document", async () => {
  const { Sheet } = await importTsModule(path.join(componentsRoot, "Sheet.tsx"));
  const { popup, container } = createPopupRoot();
  let closeRequested = false;

  await renderInto(container, React.createElement(Sheet, {
    open: true,
    onOpenChange: (open) => { closeRequested = !open; },
    getPortalContainer: () => popup.window.document.body,
  }, "Popup sheet content"));

  await waitFor(() => assert.ok(within(popup.window.document.body).getByText("Popup sheet content")));
  assert.equal(document.body.textContent.includes("Popup sheet content"), false);

  fireEvent.keyDown(popup.window.document, { key: "Escape" });
  assert.equal(closeRequested, true);
});

for (const control of [
  {
    name: "LanguageSwitcher",
    module: "LanguageSwitcherHeadless.tsx",
    props: {
      locales: [{ code: "en", name: "English" }, { code: "vi", name: "Vietnamese" }],
      currentLocale: "en",
      onSwitch: () => {},
    },
    triggerName: "Language",
  },
  {
    name: "ThemeToggle",
    module: "ThemeToggleHeadless.tsx",
    props: { theme: "system", onChange: () => {} },
    triggerName: "Theme",
  },
]) {
  test(`${control.name} portals its menu into the trigger window`, async () => {
    const importedModule = await importTsModule(path.join(componentsRoot, control.module));
    const Component = importedModule.default;
    const { popup, container } = createPopupRoot();
    let getterCalls = 0;

    await renderInto(container, React.createElement(Component, {
      ...control.props,
      getPortalContainer: () => {
        getterCalls += 1;
        return popup.window.document.body;
      },
    }));

    const popupBody = within(popup.window.document.body);
    await act(async () => fireEvent.click(popupBody.getByRole("button", { name: control.triggerName })));

    assert.ok(popupBody.getByRole("menu"));
    assert.ok(getterCalls > 0);
    assert.equal(document.body.querySelector('[role="menu"]'), null);
  });
}
