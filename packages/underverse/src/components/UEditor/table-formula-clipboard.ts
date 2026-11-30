import { Extension } from "@tiptap/core";
import { Plugin, type Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import type { Editor, JSONContent } from "@tiptap/core";
import { Fragment, Slice, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import * as prosemirrorTables from "@tiptap/pm/tables";
import { CellSelection, isInTable, selectionCell, TableMap } from "@tiptap/pm/tables";
import { recalculateActiveTableFormulas } from "./table-formula-commands";
import { shiftFormulaReferences } from "./table-formula-references";
import { getClipboardTableContent } from "./clipboard-tables";

export type CopiedTableCell = {
  formula?: string | null;
  numberFormat?: string | null;
  computedValue?: string | null;
  /** Cell text alignment. `undefined` (grids from older versions) keeps the target cell's alignment. */
  textAlign?: string | null;
  text: string;
};

export type CopiedTableGrid = {
  sourceCol: number;
  sourceRow: number;
  colCount: number;
  rowCount: number;
  cells: CopiedTableCell[][];
  plainText: string;
};

let lastCopiedTableGrid: CopiedTableGrid | null = null;

export function getLastCopiedTableGrid() {
  return lastCopiedTableGrid;
}

export function setLastCopiedTableGrid(grid: CopiedTableGrid | null) {
  lastCopiedTableGrid = grid;
}

function getCellText(cellNode: ProseMirrorNode) {
  return cellNode.textBetween(0, cellNode.content.size, "\n").trim();
}

const COPIED_TEXT_ALIGNS = new Set(["left", "center", "right", "justify"]);

function getCopiedTextAlign(value: unknown) {
  return typeof value === "string" && COPIED_TEXT_ALIGNS.has(value) ? value : null;
}

function getCopiedTextAlignAttr(textAlign: string | null | undefined) {
  const align = getCopiedTextAlign(textAlign);
  return align ? ` data-text-align="${align}" style="text-align: ${align}"` : "";
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function serializeTableGridToHtml(grid: CopiedTableGrid): string {
  const htmlRows: string[] = [];

  for (let r = 0; r < grid.rowCount; r += 1) {
    const htmlCells: string[] = [];
    for (let c = 0; c < grid.colCount; c += 1) {
      const cell = grid.cells[r]?.[c];
      const colIdx = grid.sourceCol + c;
      const rowIdx = grid.sourceRow + r;
      const formulaAttr = cell?.formula ? ` data-formula="${escapeHtml(cell.formula)}"` : "";
      const formatAttr = cell?.numberFormat ? ` data-number-format="${escapeHtml(cell.numberFormat)}"` : "";
      const valueAttr = cell?.computedValue ? ` data-computed-value="${escapeHtml(cell.computedValue)}"` : "";
      const alignAttr = getCopiedTextAlignAttr(cell?.textAlign);
      const text = cell?.text ?? "";
      htmlCells.push(
        `<td data-source-col="${colIdx}" data-source-row="${rowIdx}"${formulaAttr}${formatAttr}${valueAttr}${alignAttr}><p>${escapeHtml(text)}</p></td>`,
      );
    }
    htmlRows.push(`<tr>${htmlCells.join("")}</tr>`);
  }

  return `<table data-source-col="${grid.sourceCol}" data-source-row="${grid.sourceRow}"><tbody>${htmlRows.join("")}</tbody></table>`;
}

export function parseTableGridFromHtml(html: string): CopiedTableGrid | null {
  if (!/<table|<td|<th/i.test(html)) return null;
  if (typeof DOMParser === "undefined") return null;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    // External spreadsheet tables are pasted by `pasteRichClipboardTable`; this grid path reads
    // UEditor's own copied cells, which carry their alignment as `data-text-align`.
    const getCellTextAlign = (cellEl: Element) => getCopiedTextAlign(cellEl.getAttribute("data-text-align"));
    const tableEl = doc.querySelector("table");
    const rowEls = Array.from(doc.querySelectorAll("tr"));
    if (rowEls.length === 0) {
      const cellEls = Array.from(doc.querySelectorAll("td, th"));
      if (cellEls.length === 0) return null;
      const firstCell = cellEls[0];
      const formula = firstCell.getAttribute("data-formula");
      const sourceCol = Number.parseInt(firstCell.getAttribute("data-source-col") ?? "0", 10);
      const sourceRow = Number.parseInt(firstCell.getAttribute("data-source-row") ?? "0", 10);
      return {
        sourceCol: Number.isFinite(sourceCol) ? sourceCol : 0,
        sourceRow: Number.isFinite(sourceRow) ? sourceRow : 0,
        colCount: 1,
        rowCount: 1,
        cells: [[{
          formula: formula ? formula.trim() : null,
          numberFormat: firstCell.getAttribute("data-number-format") || null,
          computedValue: firstCell.getAttribute("data-computed-value") || null,
          textAlign: getCellTextAlign(firstCell),
          text: firstCell.textContent?.trim() ?? "",
        }]],
        plainText: firstCell.textContent?.trim() ?? "",
      };
    }

    const tableSourceColAttr = tableEl?.getAttribute("data-source-col");
    const tableSourceRowAttr = tableEl?.getAttribute("data-source-row");
    let baseSourceCol = tableSourceColAttr != null ? Number.parseInt(tableSourceColAttr, 10) : null;
    let baseSourceRow = tableSourceRowAttr != null ? Number.parseInt(tableSourceRowAttr, 10) : null;

    const cells: CopiedTableCell[][] = [];
    const plainRows: string[] = [];
    let maxColCount = 0;

    for (const rowEl of rowEls) {
      const rowCells: CopiedTableCell[] = [];
      const rowTexts: string[] = [];
      const cellEls = Array.from(rowEl.querySelectorAll("td, th"));
      if (cellEls.length > maxColCount) maxColCount = cellEls.length;

      for (const cellEl of cellEls) {
        if (baseSourceCol == null && cellEl.getAttribute("data-source-col") != null) {
          baseSourceCol = Number.parseInt(cellEl.getAttribute("data-source-col")!, 10);
        }
        if (baseSourceRow == null && cellEl.getAttribute("data-source-row") != null) {
          baseSourceRow = Number.parseInt(cellEl.getAttribute("data-source-row")!, 10);
        }

        const formula = cellEl.getAttribute("data-formula");
        const numberFormat = cellEl.getAttribute("data-number-format");
        const computedValue = cellEl.getAttribute("data-computed-value");
        const text = cellEl.textContent?.trim() ?? "";

        rowCells.push({
          formula: formula ? formula.trim() : null,
          numberFormat: numberFormat || null,
          computedValue: computedValue || null,
          textAlign: getCellTextAlign(cellEl),
          text,
        });
        rowTexts.push(text);
      }

      if (rowCells.length > 0) {
        cells.push(rowCells);
        plainRows.push(rowTexts.join("\t"));
      }
    }

    if (cells.length === 0 || maxColCount === 0) return null;

    return {
      sourceCol: Number.isFinite(baseSourceCol) && baseSourceCol != null ? baseSourceCol : 0,
      sourceRow: Number.isFinite(baseSourceRow) && baseSourceRow != null ? baseSourceRow : 0,
      colCount: maxColCount,
      rowCount: cells.length,
      cells,
      plainText: plainRows.join("\n"),
    };
  } catch {
    return null;
  }
}

export function copyTableSelection(view: EditorView, event: ClipboardEvent, isCut = false): boolean {
  const { state } = view;
  if (!isInTable(state)) return false;

  const sel = state.selection;
  let sourceCol = 0;
  let sourceRow = 0;
  let colCount = 1;
  let rowCount = 1;
  let tableNode: ProseMirrorNode;
  let tableStart = 0;

  if (sel instanceof CellSelection) {
    tableNode = sel.$anchorCell.node(-1);
    tableStart = sel.$anchorCell.start(-1);
    const map = TableMap.get(tableNode);
    const rect = map.rectBetween(sel.$anchorCell.pos - tableStart, sel.$headCell.pos - tableStart);
    sourceCol = rect.left;
    sourceRow = rect.top;
    colCount = Math.max(1, rect.right - rect.left);
    rowCount = Math.max(1, rect.bottom - rect.top);
  } else {
    const $cell = selectionCell(state);
    if (!$cell) return false;
    tableNode = $cell.node(-1);
    tableStart = $cell.start(-1);
    const map = TableMap.get(tableNode);
    const rect = map.findCell($cell.pos - tableStart);
    sourceCol = rect.left;
    sourceRow = rect.top;
    colCount = 1;
    rowCount = 1;

    const cellNode = tableNode.nodeAt($cell.pos - tableStart);
    const hasFormula = Boolean(cellNode?.attrs.formula);
    // If the cell does not have a formula and user selected text inside it, let default text copy handle it
    if (!hasFormula && !sel.empty) {
      return false;
    }
  }

  const map = TableMap.get(tableNode);
  const gridCells: CopiedTableCell[][] = [];
  const plainTextRows: string[] = [];
  const htmlRows: string[] = [];

  for (let r = 0; r < rowCount; r += 1) {
    const rowCells: CopiedTableCell[] = [];
    const plainRow: string[] = [];
    const htmlCells: string[] = [];

    for (let c = 0; c < colCount; c += 1) {
      const colIdx = sourceCol + c;
      const rowIdx = sourceRow + r;
      if (colIdx >= map.width || rowIdx >= map.height) continue;
      const relativeCellPos = map.map[rowIdx * map.width + colIdx];
      const node = tableNode.nodeAt(relativeCellPos);
      if (!node) continue;

      const formula = node.attrs.formula ? String(node.attrs.formula).trim() : null;
      const numberFormat = node.attrs.numberFormat ? String(node.attrs.numberFormat) : null;
      const computedValue = node.attrs.computedValue ? String(node.attrs.computedValue) : null;
      const textAlign = getCopiedTextAlign(node.attrs.textAlign);
      const text = getCellText(node) || computedValue || "";

      rowCells.push({
        formula,
        numberFormat,
        computedValue,
        textAlign,
        text,
      });

      plainRow.push(text);

      const formulaAttr = formula ? ` data-formula="${escapeHtml(formula)}"` : "";
      const formatAttr = numberFormat ? ` data-number-format="${escapeHtml(numberFormat)}"` : "";
      const valueAttr = computedValue ? ` data-computed-value="${escapeHtml(computedValue)}"` : "";
      const alignAttr = getCopiedTextAlignAttr(textAlign);
      htmlCells.push(
        `<td data-source-col="${colIdx}" data-source-row="${rowIdx}"${formulaAttr}${formatAttr}${valueAttr}${alignAttr}><p>${escapeHtml(text)}</p></td>`,
      );
    }
    gridCells.push(rowCells);
    plainTextRows.push(plainRow.join("\t"));
    htmlRows.push(`<tr>${htmlCells.join("")}</tr>`);
  }

  const plainText = plainTextRows.join("\n");
  const htmlTable = `<table data-source-col="${sourceCol}" data-source-row="${sourceRow}"><tbody>${htmlRows.join("")}</tbody></table>`;

  const grid: CopiedTableGrid = {
    sourceCol,
    sourceRow,
    colCount,
    rowCount,
    cells: gridCells,
    plainText,
  };

  setLastCopiedTableGrid(grid);

  if (event.clipboardData) {
    event.clipboardData.clearData();
    event.clipboardData.setData("text/plain", plainText);
    event.clipboardData.setData("text/html", htmlTable);
    try {
      event.clipboardData.setData("application/x-underverse-table-cells", JSON.stringify(grid));
    } catch {
      // Ignore
    }
    event.preventDefault();
  }

  if (isCut) {
    let tr = state.tr;
    for (let r = 0; r < rowCount; r += 1) {
      for (let c = 0; c < colCount; c += 1) {
        const colIdx = sourceCol + c;
        const rowIdx = sourceRow + r;
        if (colIdx >= map.width || rowIdx >= map.height) continue;
        const relativeCellPos = map.map[rowIdx * map.width + colIdx];
        const cellPos = tableStart + relativeCellPos;
        const node = tr.doc.nodeAt(cellPos);
        if (!node) continue;
        tr = tr.setNodeMarkup(cellPos, undefined, {
          ...node.attrs,
          formula: null,
          computedValue: null,
        });
        const pType = node.type.schema.nodes.paragraph;
        if (pType) {
          tr = tr.replaceWith(cellPos + 1, cellPos + node.nodeSize - 1, pType.create());
        }
      }
    }
    view.dispatch(tr);
  }

  return true;
}

function stripColumnWidths(json: JSONContent): JSONContent {
  if (json.type === "tableCell" || json.type === "tableHeader") {
    const { colwidth: _colwidth, ...attrs } = json.attrs ?? {};
    return { ...json, attrs };
  }
  return json.content ? { ...json, content: json.content.map(stripColumnWidths) } : json;
}

/** Visits each cell of a table once with its position and column range. */
function forEachTableCell(table: ProseMirrorNode, visit: (cell: ProseMirrorNode, relativePos: number, left: number, right: number) => void) {
  const map = TableMap.get(table);
  for (const relativePos of new Set(map.map)) {
    const cell = table.nodeAt(relativePos);
    const { left, right } = map.findCell(relativePos);
    if (cell) visit(cell, relativePos, left, right);
  }
}

function getTableColumnWidths(table: ProseMirrorNode) {
  const widths: Array<number | null> = Array.from({ length: TableMap.get(table).width }, () => null);
  forEachTableCell(table, (cell, _pos, left) => {
    const colwidth = cell.attrs.colwidth;
    if (!Array.isArray(colwidth)) return;
    colwidth.forEach((width, offset) => {
      if (typeof width === "number" && width > 0) widths[left + offset] ??= width;
    });
  });
  return widths;
}

/** Re-applies the target table's column widths to cells that the paste replaced. */
function restoreTableColumnWidths(tr: Transaction, tableStart: number, widths: Array<number | null>) {
  const table = tr.doc.nodeAt(tableStart - 1);
  if (!table) return;

  forEachTableCell(table, (cell, relativePos, left, right) => {
    const desired = widths.slice(left, right);
    if (desired.length !== right - left || desired.includes(null)) return;
    if (String(cell.attrs.colwidth) === String(desired)) return;
    tr.setNodeMarkup(tableStart + relativePos, undefined, { ...cell.attrs, colwidth: desired });
  });
}

/**
 * Pastes a spreadsheet/document table (Excel, Google Sheets, OnlyOffice, Word…) into an existing table
 * with its formatting: cell colors, borders, alignment, merged cells and rich text. Like a spreadsheet,
 * the target grows when the copied block is larger, and a cell selection is filled with the pattern.
 * The target table keeps its own column widths.
 */
function pasteRichClipboardTable(view: EditorView, event: ClipboardEvent, editor: Editor): boolean {
  const clipboardData = event.clipboardData;
  if (!clipboardData) return false;

  const html = clipboardData.getData("text/html");
  // UEditor's own copied grids go through the formula-aware path.
  if (!html || /data-source-(?:col|row)=/i.test(html)) return false;

  const tableJson = getClipboardTableContent(clipboardData);
  if (!tableJson) return false;

  // prosemirror-tables' own cell paste helpers (exported with a `__` prefix). Older versions may lack
  // them; the text-only grid paste below still works there.
  const { __pastedCells: pastedCells, __clipCells: clipCells, __insertCells: insertCells } = prosemirrorTables;
  if (typeof pastedCells !== "function" || typeof clipCells !== "function" || typeof insertCells !== "function") {
    return false;
  }

  const { state } = view;
  let tableNode: ProseMirrorNode;
  try {
    tableNode = state.schema.nodeFromJSON(stripColumnWidths(tableJson));
    tableNode.check();
  } catch {
    return false;
  }

  let cells = pastedCells(new Slice(Fragment.from(tableNode), 0, 0));
  if (!cells) return false;

  const selection = state.selection;
  let tableStart: number;
  let rect: { left: number; top: number; right: number; bottom: number };
  if (selection instanceof CellSelection) {
    const table = selection.$anchorCell.node(-1);
    tableStart = selection.$anchorCell.start(-1);
    rect = TableMap.get(table).rectBetween(selection.$anchorCell.pos - tableStart, selection.$headCell.pos - tableStart);
    const isSingleCellSelection = rect.right - rect.left === 1 && rect.bottom - rect.top === 1;
    if (!isSingleCellSelection) cells = clipCells(cells, rect.right - rect.left, rect.bottom - rect.top);
  } else {
    const $cell = selectionCell(state);
    if (!$cell) return false;
    tableStart = $cell.start(-1);
    rect = TableMap.get($cell.node(-1)).findCell($cell.pos - tableStart);
  }

  const targetTable = state.doc.nodeAt(tableStart - 1);
  const columnWidths = targetTable ? getTableColumnWidths(targetTable) : [];

  event.preventDefault();
  insertCells(state, (tr: Transaction) => {
    restoreTableColumnWidths(tr, tableStart, columnWidths);
    view.dispatch(tr);
  }, tableStart, rect, cells);
  recalculateActiveTableFormulas(editor);
  return true;
}

export function pasteTableSelection(view: EditorView, event: ClipboardEvent, editor: Editor): boolean {
  const { state } = view;
  if (!isInTable(state) || !event.clipboardData) return false;

  let grid: CopiedTableGrid | null = null;

  const customJson = event.clipboardData.getData("application/x-underverse-table-cells");
  if (customJson) {
    try {
      grid = JSON.parse(customJson);
    } catch {
      grid = null;
    }
  }

  if (!grid && lastCopiedTableGrid) {
    const clipboardPlain = event.clipboardData.getData("text/plain");
    if (clipboardPlain && clipboardPlain.trim() === lastCopiedTableGrid.plainText.trim()) {
      grid = lastCopiedTableGrid;
    }
  }

  if (!grid && pasteRichClipboardTable(view, event, editor)) return true;

  if (!grid) {
    const clipboardHtml = event.clipboardData.getData("text/html");
    if (clipboardHtml) {
      grid = parseTableGridFromHtml(clipboardHtml);
    }
  }

  // If no table grid could be parsed, check if target has a formula and plain text is being pasted
  if (!grid) {
    const $cell = selectionCell(state);
    if ($cell) {
      const tableNode = $cell.node(-1);
      const tableStart = $cell.start(-1);
      const cellNode = tableNode.nodeAt($cell.pos - tableStart);
      if (cellNode?.attrs.formula) {
        // Clear formula so regular paste doesn't conflict
        const tr = state.tr.setNodeMarkup($cell.pos, undefined, {
          ...cellNode.attrs,
          formula: null,
          computedValue: null,
        });
        view.dispatch(tr);
      }
    }
    return false;
  }

  const sel = state.selection;
  let targetCol = 0;
  let targetRow = 0;
  let targetWidth = 1;
  let targetHeight = 1;
  let tableNode: ProseMirrorNode;
  let tableStart = 0;

  if (sel instanceof CellSelection) {
    tableNode = sel.$anchorCell.node(-1);
    tableStart = sel.$anchorCell.start(-1);
    const map = TableMap.get(tableNode);
    const rect = map.rectBetween(sel.$anchorCell.pos - tableStart, sel.$headCell.pos - tableStart);
    targetCol = rect.left;
    targetRow = rect.top;
    targetWidth = Math.max(1, rect.right - rect.left);
    targetHeight = Math.max(1, rect.bottom - rect.top);
  } else {
    const $cell = selectionCell(state);
    if (!$cell) return false;
    tableNode = $cell.node(-1);
    tableStart = $cell.start(-1);
    const map = TableMap.get(tableNode);
    const rect = map.findCell($cell.pos - tableStart);
    targetCol = rect.left;
    targetRow = rect.top;
    targetWidth = 1;
    targetHeight = 1;
  }

  const map = TableMap.get(tableNode);
  const pasteCols = targetWidth > 1 ? targetWidth : grid.colCount;
  const pasteRows = targetHeight > 1 ? targetHeight : grid.rowCount;

  let tr = state.tr;
  let hasAnyChange = false;

  for (let r = 0; r < pasteRows; r += 1) {
    const rowIdx = targetRow + r;
    if (rowIdx >= map.height) break;

    for (let c = 0; c < pasteCols; c += 1) {
      const colIdx = targetCol + c;
      if (colIdx >= map.width) break;

      const sourceCell = grid.cells[r % grid.rowCount]?.[c % grid.colCount];
      if (!sourceCell) continue;

      const relativeCellPos = map.map[rowIdx * map.width + colIdx];
      // Earlier cells in this transaction may have changed length; map the original position.
      const cellPos = tr.mapping.map(tableStart + relativeCellPos);
      const targetCellNode = tr.doc.nodeAt(cellPos);
      if (!targetCellNode) continue;
      const textAlign = sourceCell.textAlign === undefined
        ? targetCellNode.attrs.textAlign
        : getCopiedTextAlign(sourceCell.textAlign);

      let deltaCol: number;
      let deltaRow: number;

      if (grid.colCount === 1 && grid.rowCount === 1) {
        deltaCol = colIdx - grid.sourceCol;
        deltaRow = rowIdx - grid.sourceRow;
      } else {
        deltaCol = targetCol - grid.sourceCol;
        deltaRow = targetRow - grid.sourceRow;
      }

      if (sourceCell.formula) {
        const shiftedFormula = shiftFormulaReferences(sourceCell.formula, deltaCol, deltaRow);
        tr = tr.setNodeMarkup(cellPos, undefined, {
          ...targetCellNode.attrs,
          formula: shiftedFormula,
          computedValue: null,
          numberFormat: sourceCell.numberFormat ?? targetCellNode.attrs.numberFormat ?? "number",
          textAlign,
        });
        hasAnyChange = true;
      } else {
        tr = tr.setNodeMarkup(cellPos, undefined, {
          ...targetCellNode.attrs,
          formula: null,
          computedValue: null,
          numberFormat: sourceCell.numberFormat ?? null,
          textAlign,
        });
        const pType = targetCellNode.type.schema.nodes.paragraph;
        if (pType) {
          const content = sourceCell.text ? pType.create(null, targetCellNode.type.schema.text(sourceCell.text)) : pType.create();
          tr = tr.replaceWith(cellPos + 1, cellPos + targetCellNode.nodeSize - 1, content);
        }
        hasAnyChange = true;
      }
    }
  }

  if (hasAnyChange) {
    event.preventDefault();
    view.dispatch(tr);
    recalculateActiveTableFormulas(editor);
    return true;
  }

  return false;
}

export const TableFormulaClipboard = Extension.create({
  name: "tableFormulaClipboard",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            copy: (view, event) => {
              if (event && "clipboardData" in event && event.clipboardData) {
                return copyTableSelection(view, event as unknown as ClipboardEvent, false);
              }
              return false;
            },
            cut: (view, event) => {
              if (event && "clipboardData" in event && event.clipboardData) {
                return copyTableSelection(view, event as unknown as ClipboardEvent, true);
              }
              return false;
            },
          },
          handlePaste: (view, event) => {
            if (event && "clipboardData" in event && event.clipboardData) {
              return pasteTableSelection(view, event as unknown as ClipboardEvent, this.editor);
            }
            return false;
          },
        },
      }),
    ];
  },
});
