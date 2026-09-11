import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, render, waitFor } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

function findTableNode(editor) {
  let table = null;
  editor.state.doc.descendants((node) => {
    if (table === null && node.type.name === "table") {
      table = node;
      return false;
    }
    return true;
  });
  assert.ok(table, "Table node should exist");
  return table;
}

function findFirstCellPos(editor) {
  let firstCellPos = null;
  editor.state.doc.descendants((node, pos) => {
    if (firstCellPos === null && (node.type.name === "tableCell" || node.type.name === "tableHeader")) {
      firstCellPos = pos;
      return false;
    }
    return true;
  });
  assert.ok(firstCellPos !== null, "First cell position should exist");
  return firstCellPos;
}

test("distributeTableColumnsEqually distributes column widths evenly for fixed-width tables", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/index.ts"));
  const tableCellCmds = await importTsModule(path.join(componentsRoot, "UEditor/table-cell-commands.ts"));
  const UEditor = mod.default;
  const ref = React.createRef();

  const initialHtml = `<table data-table-width-mode="fixed" style="width: 300px;">
    <tbody>
      <tr>
        <td colwidth="50"><p>Cell 1</p></td>
        <td colwidth="100"><p>Cell 2</p></td>
        <td colwidth="150"><p>Cell 3</p></td>
      </tr>
    </tbody>
  </table>`;

  render(React.createElement(UEditor, {
    ref,
    content: initialHtml,
    showToolbar: false,
    showBubbleMenu: false,
    showFloatingMenu: false,
  }));

  await waitFor(() => assert.ok(ref.current?.editor));
  const editor = ref.current.editor;
  const firstCellPos = findFirstCellPos(editor);

  const result = tableCellCmds.distributeTableColumnsEqually(editor, firstCellPos);
  assert.equal(result, true);

  const tableNode = findTableNode(editor);
  const rowNode = tableNode.firstChild;
  assert.ok(rowNode);

  const colwidths = [];
  rowNode.forEach((cell) => {
    colwidths.push(cell.attrs.colwidth?.[0]);
  });

  // Total width 300 / 3 = 100px each
  assert.deepEqual(colwidths, [100, 100, 100]);
});

test("distributeTableColumnsEqually distributes column ratios evenly for responsive tables", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/index.ts"));
  const tableCellCmds = await importTsModule(path.join(componentsRoot, "UEditor/table-cell-commands.ts"));
  const UEditor = mod.default;
  const ref = React.createRef();

  const initialHtml = `<table data-table-width-mode="responsive" data-table-column-ratios="2000,3000,5000">
    <tbody>
      <tr>
        <td><p>A</p></td>
        <td><p>B</p></td>
        <td><p>C</p></td>
      </tr>
    </tbody>
  </table>`;

  render(React.createElement(UEditor, {
    ref,
    content: initialHtml,
    showToolbar: false,
    showBubbleMenu: false,
    showFloatingMenu: false,
  }));

  await waitFor(() => assert.ok(ref.current?.editor));
  const editor = ref.current.editor;
  const firstCellPos = findFirstCellPos(editor);

  const result = tableCellCmds.distributeTableColumnsEqually(editor, firstCellPos);
  assert.equal(result, true);

  const tableNode = findTableNode(editor);
  assert.equal(tableNode.attrs.widthMode, "responsive");
  assert.ok(Array.isArray(tableNode.attrs.columnRatios));

  const sumRatios = tableNode.attrs.columnRatios.reduce((sum, val) => sum + val, 0);
  assert.equal(sumRatios, 10000);
  tableNode.attrs.columnRatios.forEach((ratio) => {
    assert.ok(ratio >= 3333 && ratio <= 3334);
  });
});

test("distributeTableRowsEqually distributes row heights evenly", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/index.ts"));
  const tableCellCmds = await importTsModule(path.join(componentsRoot, "UEditor/table-cell-commands.ts"));
  const UEditor = mod.default;
  const ref = React.createRef();

  const initialHtml = `<table>
    <tbody>
      <tr data-row-height="30"><td><p>Row 1</p></td></tr>
      <tr data-row-height="60"><td><p>Row 2</p></td></tr>
      <tr data-row-height="90"><td><p>Row 3</p></td></tr>
    </tbody>
  </table>`;

  render(React.createElement(UEditor, {
    ref,
    content: initialHtml,
    showToolbar: false,
    showBubbleMenu: false,
    showFloatingMenu: false,
  }));

  await waitFor(() => assert.ok(ref.current?.editor));
  const editor = ref.current.editor;
  const firstCellPos = findFirstCellPos(editor);

  const result = tableCellCmds.distributeTableRowsEqually(editor, firstCellPos);
  assert.equal(result, true);

  const tableNode = findTableNode(editor);
  const rowHeights = [];
  tableNode.forEach((row) => {
    rowHeights.push(row.attrs.rowHeight);
  });

  // Total height 30+60+90 = 180 / 3 = 60px each
  assert.deepEqual(rowHeights, [60, 60, 60]);
});

test("distributeTableRowsAndColumnsEqually distributes both columns and rows evenly", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/index.ts"));
  const tableCellCmds = await importTsModule(path.join(componentsRoot, "UEditor/table-cell-commands.ts"));
  const UEditor = mod.default;
  const ref = React.createRef();

  const initialHtml = `<table data-table-width-mode="fixed" style="width: 200px;">
    <tbody>
      <tr data-row-height="40">
        <td colwidth="50"><p>1</p></td>
        <td colwidth="150"><p>2</p></td>
      </tr>
      <tr data-row-height="80">
        <td colwidth="50"><p>3</p></td>
        <td colwidth="150"><p>4</p></td>
      </tr>
    </tbody>
  </table>`;

  render(React.createElement(UEditor, {
    ref,
    content: initialHtml,
    showToolbar: false,
    showBubbleMenu: false,
    showFloatingMenu: false,
  }));

  await waitFor(() => assert.ok(ref.current?.editor));
  const editor = ref.current.editor;
  const firstCellPos = findFirstCellPos(editor);

  const result = tableCellCmds.distributeTableRowsAndColumnsEqually(editor, firstCellPos);
  assert.equal(result, true);

  const tableNode = findTableNode(editor);
  const rowHeights = [];
  tableNode.forEach((row) => {
    rowHeights.push(row.attrs.rowHeight);
  });
  assert.deepEqual(rowHeights, [60, 60]);

  const firstRow = tableNode.firstChild;
  const colwidths = [];
  firstRow.forEach((cell) => {
    colwidths.push(cell.attrs.colwidth?.[0]);
  });
  assert.deepEqual(colwidths, [100, 100]);
});

test("distributeTableRowsEqually is idempotent and does not grow table height on repeated calls", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/index.ts"));
  const tableCellCmds = await importTsModule(path.join(componentsRoot, "UEditor/table-cell-commands.ts"));
  const UEditor = mod.default;
  const ref = React.createRef();

  const initialHtml = `<table>
    <tbody>
      <tr data-row-height="50"><td><p>Row 1</p></td></tr>
      <tr data-row-height="50"><td><p>Row 2</p></td></tr>
      <tr data-row-height="50"><td><p>Row 3</p></td></tr>
    </tbody>
  </table>`;

  render(React.createElement(UEditor, {
    ref,
    content: initialHtml,
    showToolbar: false,
    showBubbleMenu: false,
    showFloatingMenu: false,
  }));

  await waitFor(() => assert.ok(ref.current?.editor));
  const editor = ref.current.editor;
  const firstCellPos = findFirstCellPos(editor);

  // First call
  tableCellCmds.distributeTableRowsEqually(editor, firstCellPos);
  const table1 = findTableNode(editor);
  const heights1 = [];
  table1.forEach((row) => heights1.push(row.attrs.rowHeight));

  // Second call
  tableCellCmds.distributeTableRowsEqually(editor, firstCellPos);
  const table2 = findTableNode(editor);
  const heights2 = [];
  table2.forEach((row) => heights2.push(row.attrs.rowHeight));

  assert.deepEqual(heights1, heights2);
});
