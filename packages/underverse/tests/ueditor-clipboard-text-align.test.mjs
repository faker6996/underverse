import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

function clipboardData({ html = "", text = "" } = {}) {
  return {
    files: [],
    items: [],
    types: ["text/html", "text/plain"],
    getData: (type) => {
      if (type === "text/html") return html;
      if (type === "text/plain") return text;
      return "";
    },
  };
}

function cellText(cell) {
  return (cell?.content ?? [])
    .map((paragraph) => (paragraph.content ?? []).map((node) => node.text ?? "").join(""))
    .join("\n");
}

// Shape of an Excel / OnlyOffice invoice copied to the clipboard: alignment arrives through
// CSS classes, inline styles, the legacy `align` attribute, and inherited row styles.
const SPREADSHEET_INVOICE_HTML = [
  "<html><head><style><!--",
  "td { mso-number-format:General; }",
  ".xl65 { text-align:right; background:#D9E1F2; border:.5pt solid windowtext; }",
  ".xl66 { text-align:center; }",
  ".xl67 { text-align:general; }",
  "--></style></head><body>",
  "<!--StartFragment-->",
  "<table><tbody>",
  '<tr><td class="xl65" colspan="2">CONSTRUCTION &amp; INTERIOR</td><td class="xl66">Mã</td></tr>',
  '<tr><td>Mặt hàng</td><td class="xl66">SL</td><td align="right">Đơn giá</td></tr>',
  '<tr><td style="text-align:right;background-color:#FFF2CC" colspan="2">Tổng lần mua này</td><td class="xl67" align="right">1,250,000</td></tr>',
  '<tr><td data-text-align="center">data-attr</td><td><p style="text-align:right">p-right</p></td><td style="text-align: RIGHT !important">important</td></tr>',
  '<tr style="text-align:center"><td>row-inherit</td><td style="text-align:left">own-left</td><td rowspan="2" style="text-align:right">merged-right</td></tr>',
  '<tr align="right"><td>tr-align</td><td class="xl67">general</td></tr>',
  "</tbody></table>",
  "<!--EndFragment-->",
  "</body></html>",
].join("");

const SPREADSHEET_INVOICE_TEXT = "CONSTRUCTION & INTERIOR\t\tMã\nMặt hàng\tSL\tĐơn giá";

test("clipboard HTML table parser keeps per-cell alignment from styles, classes, align and data attributes", async () => {
  const { getClipboardTableContent } = await importTsModule(path.join(componentsRoot, "UEditor/clipboard-tables.ts"));
  const table = getClipboardTableContent(clipboardData({ html: SPREADSHEET_INVOICE_HTML }));
  assert.equal(table?.type, "table");

  const rows = table.content ?? [];
  const cell = (row, column) => rows[row]?.content?.[column];

  // Merged title cell keeps alignment, colspan, background and border from its CSS class.
  assert.equal(cellText(cell(0, 0)), "CONSTRUCTION & INTERIOR");
  assert.equal(cell(0, 0)?.attrs?.textAlign, "right");
  assert.equal(cell(0, 0)?.attrs?.colspan, 2);
  assert.equal(cell(0, 0)?.attrs?.backgroundColor, "#D9E1F2");
  assert.equal(cell(0, 0)?.attrs?.borderStyle, "solid");
  assert.equal(cell(0, 1)?.attrs?.textAlign, "center");

  // Unaligned cells stay unaligned: nothing is forced across the table.
  assert.equal(cell(1, 0)?.attrs?.textAlign, undefined);
  assert.equal(cell(1, 1)?.attrs?.textAlign, "center");
  assert.equal(cell(1, 2)?.attrs?.textAlign, "right");

  assert.equal(cellText(cell(2, 0)), "Tổng lần mua này");
  assert.equal(cell(2, 0)?.attrs?.textAlign, "right");
  assert.equal(cell(2, 0)?.attrs?.colspan, 2);
  assert.equal(cell(2, 0)?.attrs?.backgroundColor, "#FFF2CC");
  // Excel's `general` alignment defers to the `align` attribute it emits for numbers.
  assert.equal(cellText(cell(2, 1)), "1,250,000");
  assert.equal(cell(2, 1)?.attrs?.textAlign, "right");

  assert.equal(cell(3, 0)?.attrs?.textAlign, "center");
  assert.equal(cell(3, 1)?.attrs?.textAlign, "right");
  assert.equal(cell(3, 2)?.attrs?.textAlign, "right");

  // Row-level alignment is inherited, but a cell's own alignment wins.
  assert.equal(cell(4, 0)?.attrs?.textAlign, "center");
  assert.equal(cell(4, 1)?.attrs?.textAlign, "left");
  assert.equal(cell(4, 2)?.attrs?.textAlign, "right");
  assert.equal(cell(4, 2)?.attrs?.rowspan, 2);
  assert.equal(cell(5, 0)?.attrs?.textAlign, "right");
  assert.equal(cell(5, 1)?.attrs?.textAlign, "right");
});

test("clipboard HTML table parser inherits table-level text-align but ignores the table position align attribute", async () => {
  const { getClipboardTableContent } = await importTsModule(path.join(componentsRoot, "UEditor/clipboard-tables.ts"));

  const styled = getClipboardTableContent(clipboardData({
    html: '<table style="text-align:right"><tbody><tr><td>A</td><td style="text-align:left">B</td></tr></tbody></table>',
  }));
  assert.equal(styled.content[0].content[0].attrs?.textAlign, "right");
  assert.equal(styled.content[0].content[1].attrs?.textAlign, "left");

  const positioned = getClipboardTableContent(clipboardData({
    html: '<table align="center"><tbody><tr><td>A</td><td>B</td></tr></tbody></table>',
  }));
  assert.equal(positioned.content[0].content[0].attrs?.textAlign, undefined);
  assert.equal(positioned.content[0].content[1].attrs?.textAlign, undefined);
});

test("clipboard HTML table parser keeps mixed paragraph alignment inside one cell", async () => {
  const { getClipboardTableContent } = await importTsModule(path.join(componentsRoot, "UEditor/clipboard-tables.ts"));
  const table = getClipboardTableContent(clipboardData({
    html: [
      "<table><tbody><tr>",
      '<td><p style="text-align:left">Left line</p><p style="text-align:right">Right line</p></td>',
      '<td style="text-align:center"><p>Inherited</p><p style="text-align:right">Own right</p></td>',
      '<td><div style="text-align:center">One</div><div style="text-align:center">Two</div></td>',
      "</tr></tbody></table>",
    ].join(""),
  }));

  const [mixed, cellWithOverride, uniform] = table.content[0].content;
  assert.equal(mixed.attrs?.textAlign, undefined);
  assert.deepEqual(mixed.content.map((paragraph) => paragraph.attrs?.textAlign), ["left", "right"]);
  assert.equal(cellText(mixed), "Left line\nRight line");

  assert.equal(cellWithOverride.attrs?.textAlign, undefined);
  assert.deepEqual(cellWithOverride.content.map((paragraph) => paragraph.attrs?.textAlign), ["center", "right"]);

  // Uniform block alignment is promoted to the cell so table alignment tools keep working.
  assert.equal(uniform.attrs?.textAlign, "center");
  assert.deepEqual(uniform.content.map((paragraph) => paragraph.attrs?.textAlign), [undefined, undefined]);
});

async function renderEditor(props) {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const UEditor = mod.default;
  const ref = React.createRef();
  const view = render(
    React.createElement(UEditor, {
      ref,
      showToolbar: false,
      showBubbleMenu: false,
      showFloatingMenu: false,
      showCharacterCount: false,
      ...props,
    }),
  );
  const editorElement = await waitFor(() => {
    const element = view.container.querySelector(".ProseMirror");
    assert.ok(element);
    assert.ok(ref.current?.editor);
    return element;
  });
  return { view, ref, editor: ref.current.editor, editorElement };
}

function findTextPosition(editor, text) {
  let found = null;
  editor.state.doc.descendants((node, pos) => {
    if (found != null) return false;
    if (!node.isText) return true;
    const index = node.text?.indexOf(text) ?? -1;
    if (index >= 0) found = pos + index;
    return true;
  });
  assert.notEqual(found, null, `text "${text}" not found`);
  return found;
}

function getRenderedCells(container) {
  return Array.from(container.querySelectorAll("tr")).map((row) => Array.from(row.querySelectorAll("td, th")));
}

function assertInvoiceAlignment(container) {
  const cells = getRenderedCells(container);
  const align = (row, column) => cells[row]?.[column]?.getAttribute("data-text-align") ?? null;

  assert.equal(cells[0][0].textContent, "CONSTRUCTION & INTERIOR");
  assert.equal(cells[0][0].getAttribute("colspan"), "2");
  assert.match(cells[0][0].getAttribute("style") ?? "", /text-align:\s*right/);
  // The color survives a save/reopen round-trip, though the browser normalizes it to rgb().
  assert.match(cells[0][0].getAttribute("data-background-color") ?? "", /^(?:#D9E1F2|rgb\(217, 225, 242\))$/i);
  assert.equal(align(0, 0), "right");
  assert.equal(align(0, 1), "center");
  assert.equal(align(1, 0), null);
  assert.equal(align(1, 1), "center");
  assert.equal(align(1, 2), "right");
  assert.equal(cells[2][0].textContent, "Tổng lần mua này");
  assert.equal(align(2, 0), "right");
  assert.equal(cells[2][1].textContent, "1,250,000");
  assert.equal(align(2, 1), "right");
  assert.equal(align(4, 0), "center");
  assert.equal(align(4, 1), "left");
  assert.equal(align(4, 2), "right");
  assert.equal(cells[4][2].getAttribute("rowspan"), "2");
}

test("UEditor keeps spreadsheet cell alignment when pasting a new table and after saving and reopening", async () => {
  const { view, editor, editorElement } = await renderEditor({ content: "<p>Paste target</p>" });

  editor.commands.setTextSelection(findTextPosition(editor, "target") + "target".length);
  fireEvent.paste(editorElement, {
    clipboardData: clipboardData({ html: SPREADSHEET_INVOICE_HTML, text: SPREADSHEET_INVOICE_TEXT }),
  });

  await waitFor(() => assert.equal(view.container.querySelectorAll("table").length, 1));
  assertInvoiceAlignment(view.container);

  const savedHtml = editor.getHTML();
  assert.match(savedHtml, /<td[^>]*data-text-align="right"[^>]*text-align: right[^>]*>(?:<[^>]+>)*CONSTRUCTION &amp; INTERIOR/);
  cleanup();

  const reopened = await renderEditor({ content: savedHtml });
  await waitFor(() => assert.equal(reopened.view.container.querySelectorAll("table").length, 1));
  assertInvoiceAlignment(reopened.view.container);
  const alignments = (html) => Array.from(html.matchAll(/<t[dh][^>]*>/g), ([tag]) => tag.match(/data-text-align="([^"]+)"/)?.[1] ?? null);
  assert.deepEqual(alignments(reopened.editor.getHTML()), alignments(savedHtml));
});

test("UEditor applies spreadsheet cell alignment when pasting into an existing table", async () => {
  const { view, editor, editorElement } = await renderEditor({
    content: [
      "<table><tbody>",
      "<tr><td><p>a1</p></td><td><p>b1</p></td><td><p>c1</p></td></tr>",
      "<tr><td><p>a2</p></td><td><p>b2</p></td><td><p>c2</p></td></tr>",
      "</tbody></table>",
    ].join(""),
  });

  editor.commands.setTextSelection(findTextPosition(editor, "a1") + 1);
  fireEvent.paste(editorElement, {
    clipboardData: clipboardData({
      html: [
        "<html><head><style>.xl65 { text-align:right; } .xl66 { text-align:center; }</style></head><body>",
        "<!--StartFragment-->",
        "<table><tbody>",
        '<tr><td class="xl65">Tổng lần mua này</td><td>plain</td><td align="right">1,250,000</td></tr>',
        '<tr><td class="xl66">SL</td><td style="text-align:right">right</td><td>tail</td></tr>',
        "</tbody></table>",
        "<!--EndFragment-->",
        "</body></html>",
      ].join(""),
      text: "Tổng lần mua này\tplain\t1,250,000\nSL\tright\ttail",
    }),
  });

  await waitFor(() => {
    const cells = getRenderedCells(view.container);
    assert.equal(cells[0]?.[0]?.textContent, "Tổng lần mua này");
  });

  const cells = getRenderedCells(view.container);
  const align = (row, column) => cells[row]?.[column]?.getAttribute("data-text-align") ?? null;
  assert.equal(view.container.querySelectorAll("table").length, 1);
  assert.equal(cells[0][2].textContent, "1,250,000");
  assert.equal(align(0, 0), "right");
  assert.equal(align(0, 1), null);
  assert.equal(align(0, 2), "right");
  assert.equal(align(1, 0), "center");
  assert.equal(align(1, 1), "right");
  assert.equal(align(1, 2), null);

  const savedHtml = editor.getHTML();
  cleanup();
  const reopened = await renderEditor({ content: savedHtml });
  const reopenedCells = getRenderedCells(reopened.view.container);
  assert.equal(reopenedCells[0][0].getAttribute("data-text-align"), "right");
  assert.equal(reopenedCells[0][2].getAttribute("data-text-align"), "right");
  assert.equal(reopenedCells[1][0].getAttribute("data-text-align"), "center");
  assert.equal(reopenedCells[1][1].getAttribute("data-text-align"), "right");
});

test("UEditor table grid clipboard round-trips cell alignment between UEditor tables", async () => {
  const { parseTableGridFromHtml, serializeTableGridToHtml } = await importTsModule(
    path.join(componentsRoot, "UEditor/table-formula-clipboard.ts"),
  );
  const html = serializeTableGridToHtml({
    sourceCol: 0,
    sourceRow: 0,
    colCount: 2,
    rowCount: 1,
    cells: [[{ text: "1,250,000", textAlign: "right" }, { text: "plain", textAlign: null }]],
    plainText: "1,250,000\tplain",
  });
  const grid = parseTableGridFromHtml(html);
  assert.deepEqual(grid.cells[0].map((cell) => cell.textAlign), ["right", null]);
});
