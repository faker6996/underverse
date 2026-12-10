import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { columnResizingPluginKey } from "@tiptap/pm/tables";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

// Regression: TipTap >= 3.32.1 always registers its pixel-based TableView through
// Table.addNodeView(), which overrode UEditor's responsive node view and rewrote
// `width: 100%` into the summed colwidths (e.g. 79 + 77 + 100 = 256px).
async function renderEditor(content, props = {}) {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const UEditor = mod.default;
  const ref = React.createRef();
  const view = render(
    React.createElement(UEditor, {
      ref,
      content,
      showToolbar: false,
      showBubbleMenu: false,
      showFloatingMenu: false,
      showCharacterCount: false,
      ...props,
    }),
  );
  await waitFor(() => assert.ok(ref.current?.editor));
  const table = await waitFor(() => {
    const element = view.container.querySelector(".ProseMirror table");
    assert.ok(element);
    return element;
  });
  return { view, editor: ref.current.editor, table };
}

function findFirstCellPos(editor) {
  let cellPos = null;
  editor.state.doc.descendants((node, pos) => {
    if (cellPos === null && (node.type.name === "tableCell" || node.type.name === "tableHeader")) {
      cellPos = pos;
      return false;
    }
    return true;
  });
  assert.ok(cellPos !== null);
  return cellPos;
}

function columnWidths(table) {
  return Array.from(table.querySelectorAll("colgroup > col")).map((col) => col.style.width);
}

test("runs against a TipTap version that registers its own table node view", () => {
  const manifest = path.resolve(import.meta.dirname, "../node_modules/@tiptap/extension-table/package.json");
  const { version } = JSON.parse(readFileSync(manifest, "utf8"));
  const [major, minor, patch] = version.split(".").map(Number);
  assert.ok(major > 3 || (major === 3 && (minor > 32 || (minor === 32 && patch >= 1))), `got ${version}`);
});

test("responsive 100% table keeps width: 100% instead of summed pixel colwidths", async () => {
  const { table } = await renderEditor([
    '<table data-table-width-mode="responsive" data-table-width-bp="10000" style="width: 100%">',
    "<tbody><tr>",
    '<td colwidth="79"><p>A</p></td>',
    '<td colwidth="77"><p>B</p></td>',
    '<td colwidth="100"><p>C</p></td>',
    "</tr></tbody></table>",
  ].join(""));

  assert.equal(table.getAttribute("data-table-width-mode"), "responsive");
  assert.equal(table.style.width, "100%");
  assert.notEqual(table.style.width, "256px");
  assert.equal(table.closest(".tableWrapper") !== null, true);
  for (const width of columnWidths(table)) {
    assert.match(width, /%$/, `column width should be a percentage, got ${width}`);
  }
});

test("responsive 75% table keeps its width and 25%/75% column ratios", async () => {
  const { editor, table } = await renderEditor([
    '<table data-table-width-mode="responsive" data-table-width-bp="7500" data-table-offset-bp="0"',
    ' data-table-column-ratios="2500,7500">',
    "<tbody><tr><td><p>A</p></td><td><p>B</p></td></tr></tbody></table>",
  ].join(""));

  assert.equal(table.style.width, "75%");
  assert.equal(table.getAttribute("data-table-width-bp"), "7500");
  assert.deepEqual(columnWidths(table), ["25%", "75%"]);

  const html = editor.getHTML();
  assert.match(html, /data-table-width-mode="responsive"/);
  assert.match(html, /data-table-width-bp="7500"/);
  assert.match(html, /data-table-column-ratios="2500,7500"/);
});

test("column resize on a responsive table updates ratios and keeps responsive metadata in HTML", async () => {
  const { view, editor, table } = await renderEditor([
    '<table data-table-width-mode="responsive" data-table-width-bp="7500" data-table-offset-bp="0"',
    ' data-table-column-ratios="2500,7500">',
    "<tbody><tr><td><p>A</p></td><td><p>B</p></td></tr></tbody></table>",
  ].join(""));

  table.getBoundingClientRect = () => ({
    width: 600, height: 40, left: 0, top: 0, right: 600, bottom: 40, x: 0, y: 0, toJSON() {},
  });

  // The UEditor resize plugin must be active (it owns the table node view while editable).
  const pmView = editor.view;
  assert.ok(columnResizingPluginKey.getState(pmView.state), "column resize plugin should be registered");
  pmView.dispatch(pmView.state.tr.setMeta(columnResizingPluginKey, { setHandle: findFirstCellPos(editor) }));
  await waitFor(() => assert.ok(view.container.querySelector(".column-resize-handle")));

  // 600px rendered width with 25/75 ratios -> 150px | 450px. Drag the divider to 300px.
  fireEvent.mouseDown(pmView.dom, { button: 0, buttons: 1, clientX: 150, clientY: 10 });
  fireEvent.mouseMove(window, { buttons: 1, clientX: 300, clientY: 10 });
  fireEvent.mouseUp(window, { button: 0, buttons: 0, clientX: 300, clientY: 10 });

  await waitFor(() => {
    assert.equal(table.getAttribute("data-table-column-ratios"), "5000,5000");
    assert.deepEqual(columnWidths(table), ["50%", "50%"]);
  });
  assert.equal(table.style.width, "75%");

  const html = editor.getHTML();
  assert.match(html, /data-table-width-mode="responsive"/);
  assert.match(html, /data-table-width-bp="7500"/);
  assert.match(html, /data-table-column-ratios="5000,5000"/);
  assert.doesNotMatch(html, /<table[^>]*style="(?:[^"]*;\s*)?width:\s*\d+px/);
});

test("read-only editor still renders responsive tables through TipTap's node view", async () => {
  const { table } = await renderEditor([
    '<table data-table-width-mode="responsive" data-table-width-bp="7500"',
    ' data-table-column-ratios="2500,7500">',
    "<tbody><tr><td><p>A</p></td><td><p>B</p></td></tr></tbody></table>",
  ].join(""), { editable: false });

  assert.ok(table.querySelector("td"));
});
