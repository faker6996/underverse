import type { ChainedCommands, Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { selectedRect, TableMap } from "@tiptap/pm/tables";
import { MIN_TABLE_ROW_HEIGHT, UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, isCrossRealmHTMLElement, isCrossRealmTable } from "./table-dom-utils";
import { MIN_RESIZED_TABLE_COLUMN_WIDTH } from "./table-column-resize";
import { createTableSizeSnapshot, normalizeWeightsToTotal } from "./table-size-utils";
import {
  getResponsiveTableWidthBp,
  getTableColumnRatios,
  insertResponsiveColumnLayout,
  normalizeColumnRatios,
  normalizeTableWidthMode,
  resolveResponsiveTableOffsetBp,
} from "./table-width-model";
import {
  rewriteTableNodeFormulaReferencesForInsertion,
  shiftCopiedTableNodeFormulaReferences,
} from "./table-formula-references";

type TableRectInfo = ReturnType<typeof selectedRect>;

function getCellSelectionPositions(selection: unknown): { anchor: number; head: number } | null {
  const value = selection as {
    $anchorCell?: { pos?: unknown };
    $headCell?: { pos?: unknown };
  };
  const anchor = value.$anchorCell?.pos;
  const head = value.$headCell?.pos;
  return typeof anchor === "number" && typeof head === "number" ? { anchor, head } : null;
}

function getSelectedTableAnchorCellPos(editor: Editor): number | null {
  const selection = editor.state.selection;
  const cellSelection = getCellSelectionPositions(selection);
  if (cellSelection) {
    return cellSelection.anchor;
  }
  const { from } = selection;
  const $pos = editor.state.doc.resolve(from);
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      return $pos.before(depth);
    }
  }
  return null;
}

function findTableInfoFromCellPos(editor: Editor, cellPos: number) {
  const $pos = editor.state.doc.resolve(cellPos);

  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (node.type.name === "table") {
      return {
        table: node,
        tablePos: $pos.before(depth),
        tableStart: $pos.start(depth),
      };
    }
  }

  return null;
}

function getFocusableCellPos(editor: Editor, cellPos: number) {
  const cellNode = editor.state.doc.nodeAt(cellPos);
  if (!cellNode) return cellPos + 1;

  let offset = cellPos + 1;
  let node = cellNode.firstChild ?? null;

  while (node && !node.isTextblock) {
    offset += 1;
    node = node.firstChild ?? null;
  }

  return node?.isTextblock ? offset + 1 : cellPos + 1;
}

function focusCell(editor: Editor, cellPos: number) {
  const selection = TextSelection.near(editor.state.doc.resolve(getFocusableCellPos(editor, cellPos)));
  editor.view.dispatch(editor.state.tr.setSelection(selection));
  editor.view.focus();
}

function collectChildren(node: ProseMirrorNode) {
  const children: ProseMirrorNode[] = [];
  node.forEach((child) => children.push(child));
  return children;
}

function createEmptyCellNode(cellNode: ProseMirrorNode) {
  return cellNode.type.createAndFill({
    ...cellNode.attrs,
    formula: null,
    computedValue: null,
  }) ?? cellNode;
}

function createCellCopyForColumnDuplicate(cellNode: ProseMirrorNode) {
  return cellNode.type.create(cellNode.attrs, cellNode.content);
}

function createCellWithDuplicatedLogicalColumn(cellNode: ProseMirrorNode, widthIndex: number) {
  const colspan = Math.max(1, Number(cellNode.attrs.colspan) || 1);
  let nextColwidth: number[] | null = null;

  if (Array.isArray(cellNode.attrs.colwidth)) {
    nextColwidth = [...cellNode.attrs.colwidth];
    const duplicateWidth = nextColwidth[widthIndex];
    nextColwidth.splice(widthIndex + 1, 0, typeof duplicateWidth === "number" ? duplicateWidth : 0);
  }

  return cellNode.type.create({
    ...cellNode.attrs,
    colspan: colspan + 1,
    ...(nextColwidth ? { colwidth: nextColwidth } : null),
  }, cellNode.content);
}

function getTableRows(tableNode: ProseMirrorNode) {
  const rows: Array<{
    node: ProseMirrorNode;
    cells: Array<{ index: number; node: ProseMirrorNode; relativePos: number }>;
  }> = [];

  tableNode.forEach((rowNode, rowOffset) => {
    const cells: Array<{ index: number; node: ProseMirrorNode; relativePos: number }> = [];

    rowNode.forEach((cellNode, cellOffset, index) => {
      cells.push({
        index,
        node: cellNode,
        relativePos: rowOffset + 1 + cellOffset,
      });
    });

    rows.push({
      node: rowNode,
      cells,
    });
  });

  return rows;
}

function safeFindCell(map: TableMap, relativePos: number) {
  try {
    return map.findCell(relativePos);
  } catch {
    return null;
  }
}

function getSelectedTableRect(editor: Editor): TableRectInfo {
  const cellSelection = getCellSelectionPositions(editor.state.selection);
  if (cellSelection) {
    const tableInfo = findTableInfoFromCellPos(editor, cellSelection.anchor);
    if (tableInfo) {
      const map = TableMap.get(tableInfo.table);
      const rect = map.rectBetween(
        cellSelection.anchor - tableInfo.tableStart,
        cellSelection.head - tableInfo.tableStart,
      );

      return {
        ...rect,
        map,
        table: tableInfo.table,
        tableStart: tableInfo.tableStart,
      };
    }
  }

  return selectedRect(editor.state);
}

function parsePixelWidth(value: string | null | undefined) {
  if (!value) return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

function getDomColumnWidths(editor: Editor, rect: TableRectInfo) {
  const tableDom = editor.view.nodeDOM(rect.tableStart - 1);
  if (!(tableDom instanceof HTMLTableElement)) return null;

  const cols = Array.from(tableDom.querySelectorAll<HTMLTableColElement>("colgroup > col"));
  if (cols.length === 0) return null;

  const widths: number[] = [];
  for (let col = rect.left; col < rect.right; col += 1) {
    const colElement = cols[col];
    if (!colElement) return null;

    const width = parsePixelWidth(colElement.style.width)
      ?? parsePixelWidth(colElement.getAttribute("width"))
      ?? Math.round(colElement.getBoundingClientRect().width);

    if (!Number.isFinite(width) || width <= 0) return null;
    widths.push(width);
  }

  return widths.length > 0 ? widths : null;
}

function getNodeColumnWidths(rect: TableRectInfo) {
  const widths: number[] = [];

  for (let col = rect.left; col < rect.right; col += 1) {
    let width: number | null = null;
    const seen = new Set<number>();

    for (let row = 0; row < rect.map.height && width == null; row += 1) {
      const cellPos = rect.map.map[row * rect.map.width + col];
      if (seen.has(cellPos)) continue;
      seen.add(cellPos);

      const cell = rect.table.nodeAt(cellPos);
      const colwidth = cell?.attrs.colwidth;
      if (!Array.isArray(colwidth)) continue;

      const cellLeft = rect.map.colCount(cellPos);
      const widthIndex = col - cellLeft;
      const candidate = colwidth[widthIndex];
      if (typeof candidate === "number" && candidate > 0) {
        width = candidate;
      }
    }

    if (width == null) return null;
    widths.push(width);
  }

  return widths.length > 0 ? widths : null;
}

function getSelectedColumnWidths(editor: Editor, rect: TableRectInfo) {
  return getDomColumnWidths(editor, rect) ?? getNodeColumnWidths(rect);
}

export function dispatchTableLayoutChange(editor: Editor) {
  editor.view.dom.dispatchEvent(new CustomEvent(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, { bubbles: true }));
}

export function mergeTableCellsPreservingColumnWidths(editor: Editor) {
  const rect = getSelectedTableRect(editor);
  const widths = getSelectedColumnWidths(editor, rect);
  const merged = editor.chain().focus().mergeCells().run();

  if (!merged) return merged;
  if (!widths) {
    dispatchTableLayoutChange(editor);
    return merged;
  }

  const nextRect = getSelectedTableRect(editor);
  const cellPos = nextRect.map.map[nextRect.top * nextRect.map.width + nextRect.left];
  const absolutePos = nextRect.tableStart + cellPos;
  const node = editor.state.doc.nodeAt(absolutePos);
  if (!node) return merged;

  editor.view.dispatch(
    editor.state.tr.setNodeMarkup(absolutePos, node.type, {
      ...node.attrs,
      colwidth: widths,
    }),
  );
  dispatchTableLayoutChange(editor);

  return true;
}

export function runTableCommandAtCellPos(
  editor: Editor,
  cellPos: number | null,
  command: (chain: ChainedCommands) => ChainedCommands,
) {
  if (cellPos == null) return false;
  focusCell(editor, cellPos);
  return command(editor.chain().focus(null, { scrollIntoView: false })).run();
}

export function getTableCornerCellPos(editor: Editor, activePos: number) {
  const tableInfo = findTableInfoFromCellPos(editor, activePos);
  if (!tableInfo) return null;

  const map = TableMap.get(tableInfo.table);
  return tableInfo.tableStart + map.positionAt(map.height - 1, map.width - 1, tableInfo.table);
}

function replaceTableAtCellPos(editor: Editor, cellPos: number | null, updateTable: (tableNode: ProseMirrorNode) => ProseMirrorNode | null) {
  if (cellPos == null) return false;
  const tableInfo = findTableInfoFromCellPos(editor, cellPos);
  if (!tableInfo) return false;

  const nextTable = updateTable(tableInfo.table);
  if (!nextTable) return false;

  editor.view.dispatch(editor.state.tr.replaceWith(tableInfo.tablePos, tableInfo.tablePos + tableInfo.table.nodeSize, nextTable));
  dispatchTableLayoutChange(editor);
  return true;
}

export function duplicateTableRowAt(editor: Editor, rowIndex: number, cellPos: number | null) {
  return replaceTableAtCellPos(editor, cellPos, (tableNode) => {
    const tableWithShiftedReferences = rewriteTableNodeFormulaReferencesForInsertion(
      tableNode,
      "row",
      rowIndex + 1,
    );
    const rows = collectChildren(tableWithShiftedReferences);
    const rowNode = rows[rowIndex];
    if (!rowNode) return null;
    rows.splice(rowIndex + 1, 0, shiftCopiedTableNodeFormulaReferences(rowNode, "row", 1));
    return tableWithShiftedReferences.type.create(tableWithShiftedReferences.attrs, rows);
  });
}

export function clearTableRowAt(editor: Editor, rowIndex: number, cellPos: number | null) {
  return replaceTableAtCellPos(editor, cellPos, (tableNode) => {
    const map = TableMap.get(tableNode);
    if (rowIndex < 0 || rowIndex >= map.height) return null;

    const rows = getTableRows(tableNode).map((rowInfo) => {
      const cells = collectChildren(rowInfo.node);

      for (const entry of rowInfo.cells) {
        const rect = safeFindCell(map, entry.relativePos);
        if (!rect || rect.top > rowIndex || rowIndex >= rect.bottom) continue;
        cells[entry.index] = createEmptyCellNode(entry.node);
      }

      return rowInfo.node.type.create(rowInfo.node.attrs, cells);
    });

    return tableNode.type.create(tableNode.attrs, rows);
  });
}

export function duplicateTableColumnAt(editor: Editor, columnIndex: number, cellPos: number | null) {
  return replaceTableAtCellPos(editor, cellPos, (tableNode) => {
    const tableWithShiftedReferences = rewriteTableNodeFormulaReferencesForInsertion(
      tableNode,
      "column",
      columnIndex + 1,
    );
    const map = TableMap.get(tableWithShiftedReferences);
    if (columnIndex < 0 || columnIndex >= map.width) return null;

    const rows = getTableRows(tableWithShiftedReferences).map((rowInfo, rowIndex) => {
      const cells = collectChildren(rowInfo.node);
      const sourceCell = rowInfo.cells.find((entry) => {
        const rect = safeFindCell(map, entry.relativePos);
        return rect
          && rect.top === rowIndex
          && rect.left <= columnIndex
          && columnIndex < rect.right;
      });

      if (!sourceCell) return rowInfo.node;

      const sourceRect = safeFindCell(map, sourceCell.relativePos);
      if (sourceRect && (sourceRect.left < columnIndex || sourceRect.right > columnIndex + 1)) {
        cells[sourceCell.index] = createCellWithDuplicatedLogicalColumn(sourceCell.node, columnIndex - sourceRect.left);
        return rowInfo.node.type.create(rowInfo.node.attrs, cells);
      }

      cells.splice(
        sourceCell.index + 1,
        0,
        shiftCopiedTableNodeFormulaReferences(createCellCopyForColumnDuplicate(sourceCell.node), "column", 1),
      );
      return rowInfo.node.type.create(rowInfo.node.attrs, cells);
    });

    const responsiveLayout = normalizeTableWidthMode(tableWithShiftedReferences.attrs.widthMode) === "responsive"
      ? insertResponsiveColumnLayout(
          getResponsiveTableWidthBp(tableWithShiftedReferences),
          getTableColumnRatios(tableWithShiftedReferences),
          columnIndex + 1,
          columnIndex,
        )
      : null;
    const tableAttrs = responsiveLayout
      ? {
          ...tableWithShiftedReferences.attrs,
          widthMode: "responsive",
          widthBp: responsiveLayout.widthBp,
          offsetBp: resolveResponsiveTableOffsetBp(
            responsiveLayout.widthBp,
            tableWithShiftedReferences.attrs.textAlign,
            tableWithShiftedReferences.attrs.offsetBp,
          ),
          columnRatios: responsiveLayout.columnRatios,
        }
      : tableWithShiftedReferences.attrs;

    return tableWithShiftedReferences.type.create(tableAttrs, rows);
  });
}

export function clearTableColumnAt(editor: Editor, columnIndex: number, cellPos: number | null) {
  return replaceTableAtCellPos(editor, cellPos, (tableNode) => {
    const map = TableMap.get(tableNode);
    if (columnIndex < 0 || columnIndex >= map.width) return null;

    const rows = getTableRows(tableNode).map((rowInfo) => {
      const cells = collectChildren(rowInfo.node);

      for (const entry of rowInfo.cells) {
        const rect = safeFindCell(map, entry.relativePos);
        if (!rect || rect.left > columnIndex || columnIndex >= rect.right) continue;
        cells[entry.index] = createEmptyCellNode(entry.node);
      }

      return rowInfo.node.type.create(rowInfo.node.attrs, cells);
    });

    return tableNode.type.create(tableNode.attrs, rows);
  });
}

export function expandTableFromCell(editor: Editor, activeCellPos: number, rows: number, columns: number) {
  let cornerCellPos = getTableCornerCellPos(editor, activeCellPos);
  if (cornerCellPos == null) return false;

  for (let index = 0; index < rows; index += 1) {
    const ok = runTableCommandAtCellPos(editor, cornerCellPos, (chain) => chain.addRowAfter());
    if (!ok) return false;
    cornerCellPos = getTableCornerCellPos(editor, cornerCellPos);
    if (cornerCellPos == null) return false;
  }

  for (let index = 0; index < columns; index += 1) {
    const ok = runTableCommandAtCellPos(editor, cornerCellPos, (chain) => chain.addColumnAfter());
    if (!ok) return false;
    cornerCellPos = getTableCornerCellPos(editor, cornerCellPos);
    if (cornerCellPos == null) return false;
  }

  dispatchTableLayoutChange(editor);
  return true;
}

function getExistingTableWidth(tableNode: ProseMirrorNode, tableEl: HTMLElement | null): number {
  const isResponsive = normalizeTableWidthMode(tableNode.attrs.widthMode) === "responsive";
  const map = TableMap.get(tableNode);

  let colwidthSum = 0;
  let hasColwidths = true;
  const firstRow = tableNode.firstChild;
  if (firstRow) {
    firstRow.forEach((cell) => {
      const colwidth = cell.attrs.colwidth as number[] | null | undefined;
      if (Array.isArray(colwidth) && colwidth.length > 0 && colwidth[0] > 0) {
        colwidthSum += colwidth.reduce((sum, val) => sum + (Number(val) || 0), 0);
      } else {
        hasColwidths = false;
      }
    });
  } else {
    hasColwidths = false;
  }

  if (!isResponsive && hasColwidths && colwidthSum > 0) {
    return Math.round(colwidthSum);
  }

  const actualTable = tableEl
    ? (isCrossRealmTable(tableEl)
      ? tableEl
      : isCrossRealmHTMLElement(tableEl)
        ? tableEl.querySelector("table") ?? tableEl
        : null)
    : null;

  const domWidth = actualTable?.getBoundingClientRect().width ?? 0;
  if (domWidth > 0) return Math.round(domWidth);

  if (colwidthSum > 0) return Math.round(colwidthSum);
  return map.width * 100;
}

function getExistingTableHeight(tableNode: ProseMirrorNode, tableEl: HTMLElement | null): number {
  const actualTable = tableEl
    ? (isCrossRealmTable(tableEl)
      ? tableEl
      : isCrossRealmHTMLElement(tableEl)
        ? tableEl.querySelector("table") ?? tableEl
        : null)
    : null;

  const domHeight = actualTable?.getBoundingClientRect().height ?? 0;
  if (domHeight > 0) return Math.round(domHeight);

  let total = 0;
  tableNode.forEach((row) => {
    total += Number(row.attrs.rowHeight) || 30;
  });
  return total > 0 ? total : tableNode.childCount * 30;
}

export function distributeTableColumnsEqually(editor: Editor, cellPos?: number | null): boolean {
  const targetPos = typeof cellPos === "number" ? cellPos : getSelectedTableAnchorCellPos(editor);
  if (targetPos == null) return false;

  const tableInfo = findTableInfoFromCellPos(editor, targetPos);
  if (!tableInfo) return false;

  const tableMap = TableMap.get(tableInfo.table);
  if (tableMap.width <= 1) return false;

  const tableEl = editor.view.nodeDOM(tableInfo.tablePos) as HTMLElement | null;
  const currentWidth = getExistingTableWidth(tableInfo.table, tableEl);

  const snapshot = createTableSizeSnapshot(editor, targetPos, currentWidth, 200);
  if (!snapshot) return false;

  const equalColumnWidths = normalizeWeightsToTotal(
    Array.from({ length: tableMap.width }, () => 1),
    snapshot.startWidth,
    MIN_RESIZED_TABLE_COLUMN_WIDTH,
  );

  const tr = editor.state.tr;
  const tableStart = tableInfo.tablePos + 1;

  if (snapshot.widthMode === "responsive") {
    const equalColumnRatios = normalizeColumnRatios(
      Array.from({ length: tableMap.width }, () => 1),
      tableMap.width,
    );
    tr.setNodeMarkup(tableInfo.tablePos, undefined, {
      ...tableInfo.table.attrs,
      columnRatios: equalColumnRatios,
    });
  }

  const seenCellPositions = new Set<number>();
  for (const relativeCellPos of tableMap.map) {
    if (seenCellPositions.has(relativeCellPos)) continue;
    seenCellPositions.add(relativeCellPos);

    const cell = tableInfo.table.nodeAt(relativeCellPos);
    if (!cell) continue;

    const cellRect = tableMap.findCell(relativeCellPos);
    const colwidth = equalColumnWidths.slice(cellRect.left, cellRect.right);

    tr.setNodeMarkup(tableStart + relativeCellPos, undefined, {
      ...cell.attrs,
      colwidth,
    });
  }

  if (!tr.docChanged) return false;
  editor.view.dispatch(tr);
  dispatchTableLayoutChange(editor);
  return true;
}

function calculateTargetRowHeights(
  tableNode: ProseMirrorNode,
  tableEl: HTMLElement | null,
): number[] {
  const rowCount = tableNode.childCount;
  if (rowCount === 0) return [];

  const actualTable = tableEl
    ? (isCrossRealmTable(tableEl)
      ? tableEl
      : isCrossRealmHTMLElement(tableEl)
        ? tableEl.querySelector("table") ?? tableEl
        : null)
    : null;

  const trElements = actualTable ? Array.from(actualTable.querySelectorAll("tr")) : [];
  const naturalHeights: number[] = [];

  tableNode.forEach((row, _offset, index) => {
    const trEl = trElements[index] as HTMLTableRowElement | undefined;
    if (trEl && isCrossRealmHTMLElement(trEl)) {
      const oldHeight = trEl.style.height;
      const oldMinHeight = trEl.style.minHeight;
      trEl.style.height = "auto";
      trEl.style.minHeight = "0px";
      const naturalHeight = Math.ceil(trEl.getBoundingClientRect().height);
      trEl.style.height = oldHeight;
      trEl.style.minHeight = oldMinHeight;
      naturalHeights.push(Math.max(MIN_TABLE_ROW_HEIGHT, naturalHeight));
    } else {
      naturalHeights.push(Math.max(MIN_TABLE_ROW_HEIGHT, Number(row.attrs.rowHeight) || 30));
    }
  });

  const currentTotalHeight = getExistingTableHeight(tableNode, actualTable);
  const averageHeight = Math.round(currentTotalHeight / rowCount);
  const maxNaturalHeight = Math.max(...naturalHeights, MIN_TABLE_ROW_HEIGHT);

  const targetHeight = Math.max(averageHeight, maxNaturalHeight);
  return Array.from({ length: rowCount }, () => targetHeight);
}

export function distributeTableRowsEqually(editor: Editor, cellPos?: number | null): boolean {
  const targetPos = typeof cellPos === "number" ? cellPos : getSelectedTableAnchorCellPos(editor);
  if (targetPos == null) return false;

  const tableInfo = findTableInfoFromCellPos(editor, targetPos);
  if (!tableInfo) return false;

  const tableMap = TableMap.get(tableInfo.table);
  if (tableMap.height <= 1) return false;

  const tableEl = editor.view.nodeDOM(tableInfo.tablePos) as HTMLElement | null;
  const equalRowHeights = calculateTargetRowHeights(tableInfo.table, tableEl);
  if (equalRowHeights.length === 0) return false;

  const tr = editor.state.tr;
  const tableStart = tableInfo.tablePos + 1;

  tableInfo.table.forEach((row, offset, rowIndex) => {
    const rowHeight = equalRowHeights[rowIndex];
    tr.setNodeMarkup(tableStart + offset, undefined, {
      ...row.attrs,
      rowHeight,
    });
  });

  if (!tr.docChanged) return false;
  editor.view.dispatch(tr);
  dispatchTableLayoutChange(editor);
  return true;
}

export function distributeTableRowsAndColumnsEqually(editor: Editor, cellPos?: number | null): boolean {
  const targetPos = typeof cellPos === "number" ? cellPos : getSelectedTableAnchorCellPos(editor);
  if (targetPos == null) return false;

  const tableInfo = findTableInfoFromCellPos(editor, targetPos);
  if (!tableInfo) return false;

  const tableMap = TableMap.get(tableInfo.table);
  if (tableMap.width <= 1 && tableMap.height <= 1) return false;

  const tableEl = editor.view.nodeDOM(tableInfo.tablePos) as HTMLElement | null;
  const currentWidth = getExistingTableWidth(tableInfo.table, tableEl);
  const currentHeight = getExistingTableHeight(tableInfo.table, tableEl);

  const snapshot = createTableSizeSnapshot(editor, targetPos, currentWidth, currentHeight);
  if (!snapshot) return false;

  const tr = editor.state.tr;
  const tableStart = tableInfo.tablePos + 1;

  if (tableMap.width > 1) {
    const equalColumnWidths = normalizeWeightsToTotal(
      Array.from({ length: tableMap.width }, () => 1),
      snapshot.startWidth,
      MIN_RESIZED_TABLE_COLUMN_WIDTH,
    );

    if (snapshot.widthMode === "responsive") {
      const equalColumnRatios = normalizeColumnRatios(
        Array.from({ length: tableMap.width }, () => 1),
        tableMap.width,
      );
      tr.setNodeMarkup(tableInfo.tablePos, undefined, {
        ...tableInfo.table.attrs,
        columnRatios: equalColumnRatios,
      });
    }

    const seenCellPositions = new Set<number>();
    for (const relativeCellPos of tableMap.map) {
      if (seenCellPositions.has(relativeCellPos)) continue;
      seenCellPositions.add(relativeCellPos);

      const cell = tableInfo.table.nodeAt(relativeCellPos);
      if (!cell) continue;

      const cellRect = tableMap.findCell(relativeCellPos);
      const colwidth = equalColumnWidths.slice(cellRect.left, cellRect.right);

      tr.setNodeMarkup(tableStart + relativeCellPos, undefined, {
        ...cell.attrs,
        colwidth,
      });
    }
  }

  if (tableMap.height > 1) {
    const equalRowHeights = calculateTargetRowHeights(tableInfo.table, tableEl);

    tableInfo.table.forEach((row, offset, rowIndex) => {
      const rowHeight = equalRowHeights[rowIndex];
      tr.setNodeMarkup(tableStart + offset, undefined, {
        ...row.attrs,
        rowHeight,
      });
    });
  }

  if (!tr.docChanged) return false;
  editor.view.dispatch(tr);
  dispatchTableLayoutChange(editor);
  return true;
}
