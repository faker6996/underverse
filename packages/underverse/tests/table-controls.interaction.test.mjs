import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

function getEditorSurface(view) {
  const surface = view.container.querySelector(".relative.flex-1.overflow-y-auto");
  assert.ok(surface);
  return surface;
}

function activateTableCell(cell) {
  fireEvent.mouseOver(cell);
  fireEvent.mouseDown(cell);
  fireEvent.mouseUp(cell);
  fireEvent.click(cell);
}

test("Table axis color menu keeps the selected tab when the table controls re-render", async () => {
  const UEditor = (await importTsModule(path.join(componentsRoot, "UEditor.tsx"))).default;
  const body = within(window.document.body);

  const view = render(
    React.createElement(UEditor, {
      content: "<table><tbody><tr><td>Alice</td><td>10</td></tr><tr><td>Bob</td><td>20</td></tr></tbody></table>",
      showToolbar: true,
      showMenuBar: false,
    }),
  );

  activateTableCell(view.container.querySelector("td"));
  fireEvent.mouseMove(getEditorSurface(view), { clientX: 80, clientY: -10 });
  fireEvent.click(await body.findByRole("button", { name: "Drag Column 1" }));
  fireEvent.mouseEnter(await body.findByRole("menuitem", { name: "Color" }));

  fireEvent.click(await body.findByRole("tab", { name: /Text/ }));
  await waitFor(() => assert.equal(body.getByRole("tab", { name: /Text/ }).getAttribute("aria-selected"), "true"));

  // A window resize recomputes the table layout, which re-renders TableControls.
  fireEvent(window, new window.Event("resize"));
  await new Promise((resolve) => setTimeout(resolve, 50));

  assert.equal(
    body.getByRole("tab", { name: /Text/ }).getAttribute("aria-selected"),
    "true",
    "the Text tab must stay selected instead of resetting to Cell background",
  );
});
