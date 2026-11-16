import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import { JSDOM } from "jsdom";
import React from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(() => cleanup());

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

async function loadCombobox() {
  return importTsModule(path.join(componentsRoot, "Combobox.tsx"));
}

function createPopup({ innerHeight = 600, menuHeight = 240 } = {}) {
  const popup = new JSDOM("<!doctype html><html><body><div id=\"root\"></div></body></html>", {
    url: "http://popup.local/",
    pretendToBeVisual: true,
  });
  const popupWindow = popup.window;
  Object.defineProperty(popupWindow, "innerWidth", { configurable: true, writable: true, value: 800 });
  Object.defineProperty(popupWindow, "innerHeight", { configurable: true, writable: true, value: innerHeight });

  class PopupResizeObserver {
    constructor() {
      popupWindow.__resizeObserverCreated = (popupWindow.__resizeObserverCreated ?? 0) + 1;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  popupWindow.ResizeObserver = PopupResizeObserver;

  Object.defineProperty(popupWindow.HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return this.matches?.("[data-popover]") ? 220 : 0;
    },
  });
  Object.defineProperty(popupWindow.HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get() {
      return this.matches?.("[data-popover]") ? menuHeight : 0;
    },
  });

  return popup;
}

function closePopup(popup) {
  cleanup();
  popup.window.close();
}

function rect({ left = 20, top = 100, width = 220, height = 40 } = {}) {
  return {
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON() { return this; },
  };
}

async function renderPopupCombobox({ popup, triggerRect = rect(), props = {} }) {
  const { Combobox } = await loadCombobox();
  const popupDocument = popup.window.document;
  const root = popupDocument.getElementById("root");
  let changedValue = null;

  render(
    React.createElement(Combobox, {
      options: ["Alpha", "Beta", "Gamma"],
      value: null,
      onChange: (value) => {
        changedValue = value;
      },
      usePortal: true,
      getPortalContainer: () => popupDocument.body,
      ...props,
    }),
    { container: root, baseElement: popupDocument.body },
  );

  const trigger = within(root).getByRole("combobox");
  let currentRect = triggerRect;
  trigger.getBoundingClientRect = () => currentRect;

  fireEvent.click(trigger);
  await waitFor(() => assert.ok(popupDocument.querySelector("[data-popover]")));

  return {
    popupDocument,
    popupWindow: popup.window,
    root,
    trigger,
    getChangedValue: () => changedValue,
    setTriggerRect: (nextRect) => {
      currentRect = nextRect;
    },
  };
}

test("Combobox without getPortalContainer still portals into the current document.body", async () => {
  const { Combobox } = await loadCombobox();
  const root = document.createElement("div");
  document.body.appendChild(root);

  render(
    React.createElement(Combobox, {
      options: ["Alpha"],
      value: null,
      onChange: () => {},
    }),
    { container: root },
  );

  fireEvent.click(within(root).getByRole("combobox"));
  await waitFor(() => assert.ok(document.body.querySelector("[data-popover]")));
  assert.equal(root.querySelector("[data-popover]"), null);
  root.remove();
});

test("Combobox portals into a secondary document, selects an option, and closes", async () => {
  const popup = createPopup();
  try {
    const rendered = await renderPopupCombobox({ popup });
    assert.ok(rendered.popupDocument.querySelector("[data-popover]"));
    assert.equal(document.querySelector("[data-popover]"), null, "menu must not appear in the opener document");
    await waitFor(() => assert.ok(rendered.popupWindow.__resizeObserverCreated > 0));

    fireEvent.click(within(rendered.popupDocument.body).getByRole("option", { name: "Beta" }));
    await waitFor(() => assert.equal(rendered.popupDocument.querySelector("[data-popover]"), null));
    assert.equal(rendered.getChangedValue(), "Beta");
    assert.equal(rendered.popupDocument.activeElement, rendered.trigger);
  } finally {
    closePopup(popup);
  }
});

test("explicit portal getter takes priority, then a null result falls back to portal context", async () => {
  const popup = createPopup();
  try {
    const [{ Combobox }, { UEditorPortalProvider }] = await Promise.all([
      loadCombobox(),
      importTsModule(path.join(componentsRoot, "overlay-portal-context.tsx")),
    ]);
    const popupDocument = popup.window.document;
    const root = popupDocument.getElementById("root");

    render(
      React.createElement(
        "div",
        null,
        React.createElement(
          UEditorPortalProvider,
          { getPortalContainer: () => document.body },
          React.createElement(Combobox, {
            label: "Explicit",
            options: ["Alpha"],
            value: null,
            onChange: () => {},
            getPortalContainer: () => popupDocument.body,
          }),
        ),
        React.createElement(
          UEditorPortalProvider,
          { getPortalContainer: () => popupDocument.body },
          React.createElement(Combobox, {
            label: "Context fallback",
            options: ["Beta"],
            value: null,
            onChange: () => {},
            getPortalContainer: () => null,
          }),
        ),
      ),
      { container: root, baseElement: popupDocument.body },
    );

    fireEvent.click(within(root).getByRole("combobox", { name: "Explicit" }));
    await waitFor(() => assert.ok(within(popupDocument.body).getByRole("option", { name: "Alpha" })));
    assert.equal(document.querySelector("[data-popover]"), null);

    fireEvent.click(within(root).getByRole("combobox", { name: "Context fallback" }));
    await waitFor(() => assert.ok(within(popupDocument.body).getByRole("option", { name: "Beta" })));
    assert.equal(document.querySelector("[data-popover]"), null);
  } finally {
    closePopup(popup);
  }
});

test("click outside and Escape in the secondary document close the menu", async () => {
  const popup = createPopup();
  try {
    const rendered = await renderPopupCombobox({ popup });
    fireEvent.mouseDown(rendered.popupDocument.body);
    await waitFor(() => assert.equal(rendered.popupDocument.querySelector("[data-popover]"), null));

    fireEvent.click(rendered.trigger);
    await waitFor(() => assert.ok(rendered.popupDocument.querySelector("[data-popover]")));
    fireEvent.keyDown(rendered.popupDocument, { key: "Escape" });
    await waitFor(() => assert.equal(rendered.popupDocument.querySelector("[data-popover]"), null));
  } finally {
    closePopup(popup);
  }
});

test("secondary window scroll and resize reposition from the trigger element", async () => {
  const popup = createPopup();
  try {
    const rendered = await renderPopupCombobox({ popup, triggerRect: rect({ left: 20, top: 100 }) });
    const positioner = rendered.popupDocument.querySelector("[data-popover]");
    await waitFor(() => assert.match(positioner.style.transform, /translate3d\(20px,/));

    rendered.setTriggerRect(rect({ left: 70, top: 120 }));
    fireEvent.scroll(rendered.popupDocument);
    await waitFor(() => assert.match(positioner.style.transform, /translate3d\(70px,/));

    rendered.setTriggerRect(rect({ left: 110, top: 140 }));
    fireEvent.resize(rendered.popupWindow);
    await waitFor(() => assert.match(positioner.style.transform, /translate3d\(110px,/));
  } finally {
    closePopup(popup);
  }
});

test("menu opens downward when the popup viewport has enough room below", async () => {
  const popup = createPopup({ innerHeight: 600, menuHeight: 240 });
  try {
    const rendered = await renderPopupCombobox({ popup, triggerRect: rect({ top: 100 }) });
    const positioner = rendered.popupDocument.querySelector("[data-popover]");
    await waitFor(() => assert.equal(positioner.dataset.side, "bottom"));
    assert.equal(positioner.style.getPropertyValue("--underverse-popover-available-height"), "448px");
  } finally {
    closePopup(popup);
  }
});

test("menu flips upward only when below is insufficient and above has more room", async () => {
  const popup = createPopup({ innerHeight: 400, menuHeight: 240 });
  try {
    const rendered = await renderPopupCombobox({ popup, triggerRect: rect({ top: 300 }) });
    const positioner = rendered.popupDocument.querySelector("[data-popover]");
    await waitFor(() => assert.equal(positioner.dataset.side, "top"));
    assert.equal(positioner.style.getPropertyValue("--underverse-popover-available-height"), "288px");
  } finally {
    closePopup(popup);
  }
});

test("when neither side fits, menu chooses more room and limits its height", async () => {
  const popup = createPopup({ innerHeight: 300, menuHeight: 240 });
  try {
    const rendered = await renderPopupCombobox({ popup, triggerRect: rect({ top: 170 }) });
    const positioner = rendered.popupDocument.querySelector("[data-popover]");
    await waitFor(() => assert.equal(positioner.dataset.side, "top"));
    assert.equal(positioner.style.getPropertyValue("--underverse-popover-available-height"), "158px");
    assert.equal(
      rendered.popupDocument.querySelector("[data-combobox-dropdown]").style.maxHeight,
      "var(--underverse-popover-available-height)",
    );
  } finally {
    closePopup(popup);
  }
});

test("usePortal=false keeps rendering the Combobox menu inline", async () => {
  const { Combobox } = await loadCombobox();
  const root = document.createElement("div");
  document.body.appendChild(root);
  render(
    React.createElement(Combobox, {
      options: ["Alpha"],
      value: null,
      onChange: () => {},
      usePortal: false,
      getPortalContainer: () => document.body,
    }),
    { container: root },
  );

  fireEvent.click(within(root).getByRole("combobox"));
  assert.ok(root.querySelector('[role="listbox"]'));
  assert.equal(document.querySelector("[data-popover]"), null);
  root.remove();
});
