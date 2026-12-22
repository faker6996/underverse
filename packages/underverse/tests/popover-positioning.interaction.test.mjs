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

async function loadPopover() {
  return importTsModule(path.join(componentsRoot, "Popover.tsx"));
}

function rect({ left = 40, top = 400, width = 120, height = 40 } = {}) {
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

function createPopup({ innerWidth = 800, innerHeight = 800 } = {}) {
  const popup = new JSDOM(
    "<!doctype html><html><body><div id=\"scroll-container\"><div id=\"root\"></div></div></body></html>",
    { url: "http://popup.local/", pretendToBeVisual: true },
  );
  Object.defineProperty(popup.window, "innerWidth", { configurable: true, value: innerWidth });
  Object.defineProperty(popup.window, "innerHeight", { configurable: true, value: innerHeight });

  class PopupResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  popup.window.ResizeObserver = PopupResizeObserver;

  return popup;
}

function installPopoverMeasurements(popupWindow, { renderedWidth, renderedHeight, scrollHeight }) {
  Object.defineProperty(popupWindow.HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return this.matches?.("[data-popover]") ? renderedWidth : 0;
    },
  });
  Object.defineProperty(popupWindow.HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get() {
      return this.matches?.("[data-popover]") ? renderedHeight : 0;
    },
  });
  Object.defineProperty(popupWindow.HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get() {
      return this.matches?.("[data-testid='scroll-content']") ? renderedHeight : 0;
    },
  });
  Object.defineProperty(popupWindow.HTMLElement.prototype, "scrollHeight", {
    configurable: true,
    get() {
      return this.matches?.("[data-testid='scroll-content']") ? scrollHeight : 0;
    },
  });
}

async function renderOpenPopover({
  popup,
  triggerRect,
  renderedWidth = 220,
  renderedHeight,
  scrollHeight = renderedHeight,
  placement = "bottom-start",
}) {
  const { Popover } = await loadPopover();
  const popupDocument = popup.window.document;
  const root = popupDocument.getElementById("root");
  let currentTriggerRect = triggerRect;

  installPopoverMeasurements(popup.window, { renderedWidth, renderedHeight, scrollHeight });

  render(
    React.createElement(
      Popover,
      {
        open: true,
        onOpenChange: () => {},
        placement,
        getPortalContainer: () => popupDocument.body,
        trigger: React.createElement("button", { type: "button" }, "Open popover"),
        contentProps: {
          "data-testid": "scroll-content",
          style: { maxHeight: `${renderedHeight}px`, overflowY: "auto" },
        },
      },
      React.createElement("div", { style: { height: `${scrollHeight}px` } }, "Popover content"),
    ),
    { container: root, baseElement: popupDocument.body },
  );

  const trigger = within(root).getByRole("button", { name: "Open popover" });
  trigger.getBoundingClientRect = () => currentTriggerRect;
  const positioner = await waitFor(() => {
    const element = popupDocument.querySelector("[data-popover]");
    assert.ok(element);
    assert.equal(element.style.visibility, "visible");
    return element;
  });

  return {
    popupDocument,
    positioner,
    scrollContainer: popupDocument.getElementById("scroll-container"),
    scrollContent: within(popupDocument.body).getByTestId("scroll-content"),
    setTriggerRect(nextRect) {
      currentTriggerRect = nextRect;
    },
  };
}

test("positions a 320px rendered scroll panel from its rendered height, not its 800px scrollHeight", async () => {
  const popup = createPopup();
  try {
    const rendered = await renderOpenPopover({
      popup,
      triggerRect: rect({ top: 400 }),
      renderedHeight: 320,
      scrollHeight: 800,
    });

    await waitFor(() => {
      assert.equal(rendered.positioner.dataset.side, "bottom");
      assert.equal(rendered.positioner.style.transform, "translate3d(40px, 444px, 0px)");
    });
  } finally {
    cleanup();
    popup.window.close();
  }
});

test("follows the trigger by the same delta after nested scrolling in a secondary document", async () => {
  const popup = createPopup();
  try {
    const rendered = await renderOpenPopover({
      popup,
      triggerRect: rect({ top: 400 }),
      renderedHeight: 320,
      scrollHeight: 800,
    });
    await waitFor(() => assert.equal(rendered.positioner.style.transform, "translate3d(40px, 444px, 0px)"));

    rendered.setTriggerRect(rect({ top: 340 }));
    fireEvent.scroll(rendered.scrollContainer);

    await waitFor(() => {
      assert.equal(rendered.positioner.style.transform, "translate3d(40px, 384px, 0px)");
    });
  } finally {
    cleanup();
    popup.window.close();
  }
});

test("keeps long popover content internally scrollable", async () => {
  const popup = createPopup();
  try {
    const rendered = await renderOpenPopover({
      popup,
      triggerRect: rect({ top: 200 }),
      renderedHeight: 320,
      scrollHeight: 800,
    });

    assert.equal(rendered.scrollContent.clientHeight, 320);
    assert.equal(rendered.scrollContent.scrollHeight, 800);
    assert.equal(rendered.scrollContent.style.overflowY, "auto");
    fireEvent.scroll(rendered.scrollContent, { target: { scrollTop: 180 } });
    assert.equal(rendered.scrollContent.scrollTop, 180);
  } finally {
    cleanup();
    popup.window.close();
  }
});

test("preserves short popover flip and viewport clamp behavior", async () => {
  const popup = createPopup();
  try {
    const rendered = await renderOpenPopover({
      popup,
      triggerRect: rect({ left: 740, top: 700 }),
      renderedHeight: 160,
      scrollHeight: 160,
    });

    await waitFor(() => {
      assert.equal(rendered.positioner.dataset.side, "top");
      assert.equal(rendered.positioner.style.transform, "translate3d(572px, 536px, 0px)");
    });
  } finally {
    cleanup();
    popup.window.close();
  }
});
