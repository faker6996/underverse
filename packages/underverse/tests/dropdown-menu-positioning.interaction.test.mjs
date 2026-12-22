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
  for (const entry of mountedRoots.splice(0).reverse()) {
    await act(async () => {
      entry.root.unmount();
    });
  }
  for (const realm of popupRealms.splice(0)) realm.popup.window.close();
});

async function loadDropdownComponents() {
  const [dropdownModule, portalModule] = await Promise.all([
    importTsModule(path.join(componentsRoot, "DropdownMenu.tsx")),
    importTsModule(path.join(componentsRoot, "overlay-portal-context.tsx")),
  ]);
  return {
    DropdownMenu: dropdownModule.default,
    UEditorPortalProvider: portalModule.UEditorPortalProvider,
  };
}

function rect({ left = 80, top = 100, width = 120, height = 30 } = {}) {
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

function trackListeners(target, eventTypes) {
  const active = new Map(eventTypes.map((type) => [type, new Set()]));
  const originalAdd = target.addEventListener.bind(target);
  const originalRemove = target.removeEventListener.bind(target);

  target.addEventListener = (type, listener, options) => {
    active.get(type)?.add(listener);
    originalAdd(type, listener, options);
  };
  target.removeEventListener = (type, listener, options) => {
    active.get(type)?.delete(listener);
    originalRemove(type, listener, options);
  };

  return {
    count(type) {
      return active.get(type)?.size ?? 0;
    },
  };
}

function createPopupRealm({ zoom = "1", pageXOffset = 0, pageYOffset = 0 } = {}) {
  const popup = new JSDOM(
    "<!doctype html><html><body><div id=\"scroll-container\"><div id=\"root\"></div></div></body></html>",
    { url: "http://popup.local/", pretendToBeVisual: true },
  );
  const popupWindow = popup.window;
  const popupDocument = popupWindow.document;
  const scrollContainer = popupDocument.getElementById("scroll-container");
  const rootContainer = popupDocument.getElementById("root");
  scrollContainer.style.overflow = "auto";
  scrollContainer.style.height = "240px";
  scrollContainer.style.zoom = zoom;

  Object.defineProperty(popupWindow, "innerWidth", { configurable: true, writable: true, value: 900 });
  Object.defineProperty(popupWindow, "innerHeight", { configurable: true, writable: true, value: 700 });
  Object.defineProperty(popupWindow, "pageXOffset", { configurable: true, value: pageXOffset });
  Object.defineProperty(popupWindow, "pageYOffset", { configurable: true, value: pageYOffset });

  Object.defineProperty(popupWindow.HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return this.matches?.("[data-popover]") ? 180 : 0;
    },
  });
  Object.defineProperty(popupWindow.HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get() {
      return this.matches?.("[data-popover]") ? 120 : 0;
    },
  });

  let nextFrameId = 1;
  let requestedFrameCount = 0;
  let cancelledFrameCount = 0;
  const frames = new Map();
  popupWindow.requestAnimationFrame = (callback) => {
    const frameId = nextFrameId++;
    requestedFrameCount += 1;
    frames.set(frameId, callback);
    return frameId;
  };
  popupWindow.cancelAnimationFrame = (frameId) => {
    cancelledFrameCount += 1;
    frames.delete(frameId);
  };

  const resizeObservers = [];
  class TrackingResizeObserver {
    constructor(callback) {
      this.callback = callback;
      this.observed = new Set();
      this.disconnected = false;
      resizeObservers.push(this);
    }
    observe(element) {
      this.observed.add(element);
    }
    unobserve(element) {
      this.observed.delete(element);
    }
    disconnect() {
      this.disconnected = true;
      this.observed.clear();
    }
    notify() {
      this.callback([], this);
    }
  }
  popupWindow.ResizeObserver = TrackingResizeObserver;

  const NativeMutationObserver = popupWindow.MutationObserver;
  const mutationObservers = [];
  class TrackingMutationObserver {
    constructor(callback) {
      this.nativeObserver = new NativeMutationObserver(callback);
      this.disconnected = false;
      mutationObservers.push(this);
    }
    observe(...args) {
      this.nativeObserver.observe(...args);
    }
    takeRecords() {
      return this.nativeObserver.takeRecords();
    }
    disconnect() {
      this.disconnected = true;
      this.nativeObserver.disconnect();
    }
  }
  popupWindow.MutationObserver = TrackingMutationObserver;

  const windowListeners = trackListeners(popupWindow, ["scroll", "resize"]);
  const documentListeners = trackListeners(popupDocument, ["scroll"]);
  const ancestorListeners = trackListeners(scrollContainer, ["scroll"]);

  const realm = {
    popup,
    popupWindow,
    popupDocument,
    scrollContainer,
    rootContainer,
    resizeObservers,
    mutationObservers,
    windowListeners,
    documentListeners,
    ancestorListeners,
    get requestedFrameCount() {
      return requestedFrameCount;
    },
    get cancelledFrameCount() {
      return cancelledFrameCount;
    },
    get pendingFrameCount() {
      return frames.size;
    },
    flushFrames() {
      const pending = [...frames.entries()];
      frames.clear();
      for (const [, callback] of pending) callback(0);
    },
  };
  popupRealms.push(realm);
  return realm;
}

async function renderPopupDropdown(realm, { onOpenChange } = {}) {
  const { DropdownMenu, UEditorPortalProvider } = await loadDropdownComponents();
  const root = createRoot(realm.rootContainer);
  mountedRoots.push({ root });

  await act(async () => {
    root.render(
      React.createElement(
        UEditorPortalProvider,
        { getPortalContainer: () => realm.popupDocument.body },
        React.createElement(DropdownMenu, {
          trigger: React.createElement("button", { type: "button" }, "Font family"),
          items: [{ label: "Inter", onClick: () => {} }],
          onOpenChange,
        }),
      ),
    );
  });

  const trigger = within(realm.rootContainer).getByRole("button", { name: "Font family" });
  let triggerRect = rect();
  trigger.getBoundingClientRect = () => triggerRect;

  await act(async () => {
    fireEvent.click(trigger);
  });
  await waitFor(() => assert.ok(realm.popupDocument.querySelector("[data-popover]")));

  return {
    trigger,
    positioner: realm.popupDocument.querySelector("[data-popover]"),
    setTriggerRect(nextRect) {
      triggerRect = nextRect;
    },
  };
}

async function flushRealmFrames(realm) {
  await act(async () => {
    realm.flushFrames();
  });
}

test("DropdownMenu follows its trigger when a nested overflow ancestor scrolls", async () => {
  const realm = createPopupRealm();
  const rendered = await renderPopupDropdown(realm);
  await flushRealmFrames(realm);

  rendered.setTriggerRect(rect({ left: 42.4, top: 66.6 }));
  await act(async () => {
    fireEvent.scroll(realm.scrollContainer);
    fireEvent.scroll(realm.scrollContainer);
    fireEvent.scroll(realm.scrollContainer);
  });

  assert.equal(realm.pendingFrameCount, 1, "scroll bursts must share one RAF");
  await flushRealmFrames(realm);
  assert.equal(rendered.positioner.style.transform, "translate3d(42px, 101px, 0px)");
});

test("fixed positioning uses zoomed trigger viewport coordinates without page offsets", async () => {
  const realm = createPopupRealm({ zoom: "1.25", pageXOffset: 350, pageYOffset: 480 });
  const rendered = await renderPopupDropdown(realm);
  rendered.setTriggerRect(rect({ left: 55.5, top: 90.25, width: 140, height: 28.5 }));

  await act(async () => {
    fireEvent.scroll(realm.scrollContainer);
  });
  await flushRealmFrames(realm);

  assert.equal(realm.scrollContainer.style.zoom, "1.25");
  assert.equal(rendered.positioner.style.position, "fixed");
  assert.equal(rendered.positioner.style.transform, "translate3d(56px, 123px, 0px)");
});

test("DropdownMenu portals and schedules work in trigger.ownerDocument.defaultView", async () => {
  const realm = createPopupRealm();
  let openerFrameCalls = 0;
  const originalOpenerRaf = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => {
    openerFrameCalls += 1;
    return originalOpenerRaf(callback);
  };

  try {
    await renderPopupDropdown(realm);
    assert.ok(realm.popupDocument.querySelector("[data-popover]"));
    assert.equal(document.querySelector("[data-popover]"), null, "menu must not appear in the opener document");
    assert.ok(realm.requestedFrameCount > 0, "popup RAF must be used");
    assert.equal(openerFrameCalls, 0, "opener RAF must not be used");
    assert.ok(realm.resizeObservers.length > 0, "popup ResizeObserver must be used");
    assert.ok(realm.windowListeners.count("resize") > 0, "popup resize listener must be installed");
  } finally {
    window.requestAnimationFrame = originalOpenerRaf;
  }
});

test("trigger/menu ResizeObserver and popup viewport resize schedule repositioning", async () => {
  const realm = createPopupRealm();
  const rendered = await renderPopupDropdown(realm);
  await flushRealmFrames(realm);

  rendered.setTriggerRect(rect({ left: 130, top: 140 }));
  await act(async () => {
    realm.resizeObservers[0].notify();
  });
  await flushRealmFrames(realm);
  assert.equal(rendered.positioner.style.transform, "translate3d(130px, 174px, 0px)");

  rendered.setTriggerRect(rect({ left: 180, top: 170 }));
  await act(async () => {
    fireEvent.resize(realm.popupWindow);
  });
  await flushRealmFrames(realm);
  assert.equal(rendered.positioner.style.transform, "translate3d(180px, 204px, 0px)");
});

test("removing the trigger closes the DropdownMenu and removes the portal", async () => {
  const realm = createPopupRealm();
  const openChanges = [];
  const rendered = await renderPopupDropdown(realm, {
    onOpenChange: (open) => openChanges.push(open),
  });

  try {
    await act(async () => {
      rendered.trigger.remove();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await waitFor(() => assert.equal(realm.popupDocument.querySelector("[data-popover]"), null));
    assert.equal(openChanges.at(-1), false);
  } finally {
    // Restore React's managed node so root cleanup is not treated as an external DOM mutation.
    realm.rootContainer.appendChild(rendered.trigger);
  }
});

test("closing DropdownMenu cleans scroll/resize listeners, observers, and pending RAF", async () => {
  const realm = createPopupRealm();
  const rendered = await renderPopupDropdown(realm);
  await flushRealmFrames(realm);

  assert.ok(realm.ancestorListeners.count("scroll") > 0);
  assert.ok(realm.documentListeners.count("scroll") > 0);
  assert.ok(realm.windowListeners.count("scroll") > 0);
  assert.ok(realm.windowListeners.count("resize") > 0);

  await act(async () => {
    fireEvent.scroll(realm.scrollContainer);
  });
  assert.equal(realm.pendingFrameCount, 1);

  await act(async () => {
    fireEvent.click(rendered.trigger);
  });
  await waitFor(() => assert.equal(realm.popupDocument.querySelector("[data-popover]"), null));

  assert.equal(realm.pendingFrameCount, 0);
  assert.ok(realm.cancelledFrameCount > 0);
  assert.equal(realm.ancestorListeners.count("scroll"), 0);
  assert.equal(realm.documentListeners.count("scroll"), 0);
  assert.equal(realm.windowListeners.count("scroll"), 0);
  assert.equal(realm.windowListeners.count("resize"), 0);
  assert.ok(realm.resizeObservers.every((observer) => observer.disconnected));
  assert.ok(realm.mutationObservers.every((observer) => observer.disconnected));
});
