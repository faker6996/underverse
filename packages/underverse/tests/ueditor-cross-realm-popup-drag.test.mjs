import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import { JSDOM } from "jsdom";
import React, { createRoot } from "./helpers/workspace-react.mjs";
import { createPortal } from "react-dom";
import { cleanup, waitFor } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const { act } = React;

const restoreDom = installJSDOM();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
after(() => restoreDom());
let mountedRoots = [];
let activePopupDom = null;

afterEach(async () => {
  cleanup();
  for (const entry of mountedRoots) {
    await act(async () => {
      entry.root.unmount();
    });
    entry.container.remove();
  }
  mountedRoots = [];
  // @tiptap/react destroys the editor in a 1ms timeout after unmount and that destroy touches the
  // global window. Let it run before closing the popup and before `after` removes the jsdom globals.
  await new Promise((resolve) => setTimeout(resolve, 20));
  if (activePopupDom) {
    activePopupDom.window.close();
    activePopupDom = null;
  }
});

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

test("UEditor cross-realm popup document updates EditorView.root and handles column resizing without instanceof failures", async () => {
  const ueditorMod = await importTsModule(
    path.join(path.resolve(import.meta.dirname, "../src/components/UEditor"), "UEditor.tsx")
  );
  const UEditor = ueditorMod.UEditor || ueditorMod.default;

  // Create a genuine cross-realm Window instance using JSDOM
  activePopupDom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const popupWin = activePopupDom.window;
  const popupDoc = popupWin.document;
  const popupBody = popupDoc.body;

  const raf = (cb) => popupWin.setTimeout(() => cb(Date.now()), 0);
  const caf = (id) => popupWin.clearTimeout(id);
  popupWin.requestAnimationFrame = raf;
  popupWin.cancelAnimationFrame = caf;
  if (!popupDoc.elementFromPoint) {
    popupDoc.elementFromPoint = () => popupDoc.activeElement ?? popupDoc.body;
  }
  popupWin.HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      x: 0,
      y: 0,
      width: 100,
      height: 30,
      top: 0,
      right: 100,
      bottom: 30,
      left: 0,
      toJSON() { return this; },
    };
  };

  let editorRef = null;

  function PopupHarness() {
    return createPortal(
      React.createElement(UEditor, {
        ref: (inst) => {
          if (inst) editorRef = inst.editor;
        },
        getPortalContainer: () => popupBody,
        content: `
          <table>
            <colgroup>
              <col style="width: 100px" />
              <col style="width: 100px" />
            </colgroup>
            <tbody>
              <tr>
                <td>Cell A</td>
                <td>Cell B</td>
              </tr>
            </tbody>
          </table>
        `,
      }),
      popupBody
    );
  }

  await renderElement(React.createElement(PopupHarness));

  await waitFor(() => {
    assert.ok(editorRef, "Editor instance should be ready");
  });

  const editor = editorRef;

  // 1. Verify EditorView.root is correctly updated to popupDoc
  assert.equal(
    editor.view.root,
    popupDoc,
    "EditorView.root must match the popup document root when rendered inside a popup window"
  );

  // 2. Verify table DOM structure inside popup document
  const table = popupBody.querySelector("table");
  assert.ok(table, "Table element should exist in popup document");
  assert.equal(table.ownerDocument, popupDoc, "Table ownerDocument should be popupDoc");

  const cellA = popupBody.querySelector("td");
  assert.ok(cellA, "Cell A element should exist");

  // 3. Simulate column resize mouse events in popup window
  await act(async () => {
    // Hover on right border of cellA to activate column resize handle
    const rect = cellA.getBoundingClientRect();
    const hoverEvent = new popupWin.MouseEvent("mousemove", {
      bubbles: true,
      cancelable: true,
      clientX: rect.right - 1,
      clientY: rect.top + 10,
    });
    cellA.dispatchEvent(hoverEvent);

    // Mouse down to begin column drag
    const mouseDownEvent = new popupWin.MouseEvent("mousedown", {
      button: 0,
      bubbles: true,
      cancelable: true,
      clientX: rect.right - 1,
      clientY: rect.top + 10,
    });
    cellA.dispatchEvent(mouseDownEvent);

    // Mouse move to drag column wider (+50px)
    const mouseMoveEvent = new popupWin.MouseEvent("mousemove", {
      button: 0,
      buttons: 1,
      bubbles: true,
      cancelable: true,
      clientX: rect.right + 50,
      clientY: rect.top + 10,
    });
    popupWin.dispatchEvent(mouseMoveEvent);

    // Mouse up to complete drag
    const mouseUpEvent = new popupWin.MouseEvent("mouseup", {
      button: 0,
      bubbles: true,
      cancelable: true,
      clientX: rect.right + 50,
      clientY: rect.top + 10,
    });
    popupWin.dispatchEvent(mouseUpEvent);
  });

  // Verify editor remains functional and responsive without throwing cross-realm errors
  assert.ok(!editor.isDestroyed, "Editor should remain healthy and active");
});
