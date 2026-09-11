import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TableMap } from "prosemirror-tables";
import { MIN_RESIZED_TABLE_COLUMN_WIDTH } from "./table-column-resize";
import { MIN_TABLE_ROW_HEIGHT } from "./table-dom-utils";
import { findTableInfo } from "./table-layout-model";
import {
  clampResponsiveTableWidthBp,
  getResponsiveTableOffsetBp,
  getResponsiveTableWidthBp,
  getTableColumnRatios,
  normalizeColumnRatios,
  normalizeTableWidthMode,
  resolveResponsiveTableOffsetBp,
  TABLE_WIDTH_BASIS_POINTS,
  type UEditorTableWidthMode,
} from "./table-width-model";

const MAX_TABLE_DIMENSION = 8192;

export type TableSizeSnapshot = {
  anchorPos: number;
  tablePos: number;
  startWidth: number;
  startHeight: number;
  columnWidths: number[];
  rowHeights: number[];
  minWidth: number;
  minHeight: number;
  containerWidth: number;
  widthMode: UEditorTableWidthMode;
  widthBp: number;
  offsetBp: number;
  columnRatios: number[];
};

export type TableResizeDimensions = {
  width: number;
  height: number;
  widthBp?: number;
  offsetBp?: number;
  leftDelta?: number;
};

export type TableResizeEdge = "both" | "left" | "right";

function positiveMetric(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function normalizeWeightsToTotal(values: number[], total: number, minimum: number) {
  if (values.length === 0) return [];

  const safeTotal = Math.max(values.length * minimum, Math.round(total));
  const positiveValues = values.map((value) => positiveMetric(value, 1));
  const weightSum = positiveValues.reduce((sum, value) => sum + value, 0);
  const raw = positiveValues.map((value) => (value / weightSum) * safeTotal);
  const normalized = raw.map((value) => Math.max(minimum, Math.round(value)));

  let difference = safeTotal - normalized.reduce((sum, value) => sum + value, 0);
  while (difference !== 0) {
    let changed = false;

    for (let index = normalized.length - 1; index >= 0 && difference !== 0; index -= 1) {
      if (difference < 0 && normalized[index] <= minimum) continue;
      normalized[index] += difference > 0 ? 1 : -1;
      difference += difference > 0 ? -1 : 1;
      changed = true;
    }

    if (!changed) break;
  }

  return normalized;
}

function getLogicalColumnWidths(table: ProseMirrorNode, tableMap: TableMap, fallback: number) {
  return Array.from({ length: tableMap.width }, (_, columnIndex) => {
    const relativeCellPos = tableMap.positionAt(0, columnIndex, table);
    const cell = table.nodeAt(relativeCellPos);
    if (!cell) return fallback;

    const cellStartColumn = tableMap.colCount(relativeCellPos);
    const widthIndex = columnIndex - cellStartColumn;
    const colwidth = cell.attrs.colwidth as number[] | null | undefined;
    return positiveMetric(colwidth?.[widthIndex], fallback);
  });
}

function getLogicalRowHeights(table: ProseMirrorNode, fallback: number) {
  const heights: number[] = [];
  table.forEach((row) => {
    heights.push(positiveMetric(row.attrs.rowHeight, fallback));
  });
  return heights;
}

export function createTableSizeSnapshot(
  editor: Editor,
  anchorPos: number,
  startWidth: number,
  startHeight: number,
  containerWidth = startWidth,
): TableSizeSnapshot | null {
  const tableInfo = findTableInfo(editor, anchorPos);
  if (!tableInfo) return null;

  const tableMap = TableMap.get(tableInfo.node);
  if (tableMap.width === 0 || tableMap.height === 0) return null;

  const safeWidth = Math.max(tableMap.width * MIN_RESIZED_TABLE_COLUMN_WIDTH, Math.round(startWidth));
  const safeHeight = Math.max(tableMap.height * MIN_TABLE_ROW_HEIGHT, Math.round(startHeight));
  const fallbackColumnWidth = safeWidth / tableMap.width;
  const fallbackRowHeight = safeHeight / tableMap.height;
  const widthMode = normalizeTableWidthMode(tableInfo.node.attrs.widthMode);
  const safeContainerWidth = Math.max(1, Math.round(containerWidth));
  const columnWeights = widthMode === "responsive"
    ? getTableColumnRatios(tableInfo.node)
    : getLogicalColumnWidths(tableInfo.node, tableMap, fallbackColumnWidth);

  return {
    anchorPos,
    tablePos: tableInfo.pos,
    startWidth: safeWidth,
    startHeight: safeHeight,
    columnWidths: normalizeWeightsToTotal(
      columnWeights,
      safeWidth,
      MIN_RESIZED_TABLE_COLUMN_WIDTH,
    ),
    rowHeights: normalizeWeightsToTotal(
      getLogicalRowHeights(tableInfo.node, fallbackRowHeight),
      safeHeight,
      MIN_TABLE_ROW_HEIGHT,
    ),
    minWidth: tableMap.width * MIN_RESIZED_TABLE_COLUMN_WIDTH,
    minHeight: tableMap.height * MIN_TABLE_ROW_HEIGHT,
    containerWidth: safeContainerWidth,
    widthMode,
    widthBp: getResponsiveTableWidthBp(tableInfo.node),
    offsetBp: getResponsiveTableOffsetBp(tableInfo.node),
    columnRatios: getTableColumnRatios(tableInfo.node),
  };
}

export function resolveTableResizeDimensions({
  deltaX,
  deltaY,
  lockAxis,
  preserveRatio,
  edge = "both",
  snapshot,
}: {
  deltaX: number;
  deltaY: number;
  lockAxis: boolean;
  preserveRatio: boolean;
  edge?: TableResizeEdge;
  snapshot: TableSizeSnapshot;
}): TableResizeDimensions {
  const horizontalDelta = edge === "left" ? -deltaX : deltaX;
  let width = snapshot.startWidth + horizontalDelta;
  let height = edge === "both" ? snapshot.startHeight + deltaY : snapshot.startHeight;

  if (preserveRatio) {
    const horizontalDrag = edge !== "both" || Math.abs(deltaX) >= Math.abs(deltaY);
    const scale = horizontalDrag
      ? width / snapshot.startWidth
      : height / snapshot.startHeight;

    const minScale = Math.max(
      snapshot.minWidth / snapshot.startWidth,
      snapshot.minHeight / snapshot.startHeight,
    );
    const maxScale = Math.min(
      MAX_TABLE_DIMENSION / snapshot.startWidth,
      MAX_TABLE_DIMENSION / snapshot.startHeight,
    );
    const safeScale = Math.min(Math.max(scale, minScale), maxScale);
    width = snapshot.startWidth * safeScale;
    height = snapshot.startHeight * safeScale;
  } else if (lockAxis && edge === "both") {
    if (Math.abs(deltaX) >= Math.abs(deltaY)) {
      height = snapshot.startHeight;
    } else {
      width = snapshot.startWidth;
    }
  }

  let nextWidth = Math.min(MAX_TABLE_DIMENSION, Math.max(snapshot.minWidth, Math.round(width)));
  const nextHeight = Math.min(MAX_TABLE_DIMENSION, Math.max(snapshot.minHeight, Math.round(height)));

  if (snapshot.widthMode !== "responsive") {
    return { width: nextWidth, height: nextHeight };
  }

  const containerWidth = Math.max(1, snapshot.containerWidth);
  const startOffset = (snapshot.offsetBp / TABLE_WIDTH_BASIS_POINTS) * containerWidth;
  let nextOffset = startOffset;

  if (edge === "left") {
    const fixedRightEdge = startOffset + snapshot.startWidth;
    nextOffset = Math.min(
      fixedRightEdge - snapshot.minWidth,
      Math.max(0, startOffset + deltaX),
    );
    nextWidth = fixedRightEdge - nextOffset;
  }

  const widthBp = clampResponsiveTableWidthBp(
    (nextWidth / containerWidth) * TABLE_WIDTH_BASIS_POINTS,
  );
  const offsetBp = resolveResponsiveTableOffsetBp(
    widthBp,
    null,
    (nextOffset / containerWidth) * TABLE_WIDTH_BASIS_POINTS,
  );

  return {
    width: Math.round((widthBp / TABLE_WIDTH_BASIS_POINTS) * containerWidth),
    height: nextHeight,
    widthBp,
    offsetBp,
    leftDelta: nextOffset - startOffset,
  };
}

function arraysEqual(left: unknown, right: number[]) {
  return Array.isArray(left)
    && left.length === right.length
    && left.every((value, index) => value === right[index]);
}

function getResponsiveResizeAlignment(widthBp: number, offsetBp: number) {
  const gap = Math.max(0, TABLE_WIDTH_BASIS_POINTS - widthBp);
  if (offsetBp === 0) return "left";
  if (offsetBp === gap) return "right";
  if (Math.abs(offsetBp * 2 - gap) <= 1) return "center";
  return null;
}

export function applyTableSize(
  editor: Editor,
  snapshot: TableSizeSnapshot,
  dimensions: TableResizeDimensions,
  options: { widthMode?: UEditorTableWidthMode } = {},
) {
  const table = editor.state.doc.nodeAt(snapshot.tablePos);
  if (!table || table.type.name !== "table") return false;

  const tableMap = TableMap.get(table);
  if (tableMap.width !== snapshot.columnWidths.length || tableMap.height !== snapshot.rowHeights.length) {
    return false;
  }

  const resizeWidth = dimensions.width !== snapshot.startWidth;
  const resizeHeight = dimensions.height !== snapshot.startHeight;
  const widthMode = options.widthMode ?? snapshot.widthMode;
  const widthModeChanged = normalizeTableWidthMode(table.attrs.widthMode) !== widthMode
    || (widthMode === "responsive" && table.attrs.widthMode !== "responsive");
  const widthBp = dimensions.widthBp
    ?? clampResponsiveTableWidthBp(
      (dimensions.width / Math.max(1, snapshot.containerWidth)) * TABLE_WIDTH_BASIS_POINTS,
    );
  const offsetBp = resolveResponsiveTableOffsetBp(
    widthBp,
    null,
    dimensions.offsetBp ?? snapshot.offsetBp,
  );
  const responsiveLayoutChanged = widthMode === "responsive"
    && (table.attrs.widthBp !== widthBp || table.attrs.offsetBp !== offsetBp);
  if (!resizeWidth && !resizeHeight && !widthModeChanged && !responsiveLayoutChanged) return false;

  const tableStart = snapshot.tablePos + 1;
  const transaction = editor.state.tr;

  if (widthModeChanged || responsiveLayoutChanged) {
    transaction.setNodeMarkup(snapshot.tablePos, undefined, {
      ...table.attrs,
      widthMode,
      ...(widthMode === "responsive"
        ? {
            widthBp,
            offsetBp,
            columnRatios: normalizeColumnRatios(snapshot.columnRatios, tableMap.width),
            textAlign: getResponsiveResizeAlignment(widthBp, offsetBp),
          }
        : null),
    });
  }

  if (resizeWidth) {
    const nextColumnWidths = normalizeWeightsToTotal(
      snapshot.columnWidths,
      dimensions.width,
      MIN_RESIZED_TABLE_COLUMN_WIDTH,
    );
    const seenCellPositions = new Set<number>();

    for (const relativeCellPos of tableMap.map) {
      if (seenCellPositions.has(relativeCellPos)) continue;
      seenCellPositions.add(relativeCellPos);

      const cell = table.nodeAt(relativeCellPos);
      if (!cell) continue;

      const cellRect = tableMap.findCell(relativeCellPos);
      const colwidth = nextColumnWidths.slice(cellRect.left, cellRect.right);
      if (arraysEqual(cell.attrs.colwidth, colwidth)) continue;

      transaction.setNodeMarkup(tableStart + relativeCellPos, undefined, {
        ...cell.attrs,
        colwidth,
      });
    }
  }

  if (resizeHeight) {
    const nextRowHeights = normalizeWeightsToTotal(
      snapshot.rowHeights,
      dimensions.height,
      MIN_TABLE_ROW_HEIGHT,
    );

    table.forEach((row, offset, rowIndex) => {
      const rowHeight = nextRowHeights[rowIndex];
      if (row.attrs.rowHeight === rowHeight) return;

      transaction.setNodeMarkup(tableStart + offset, undefined, {
        ...row.attrs,
        rowHeight,
      });
    });
  }

  if (!transaction.docChanged) return false;
  editor.view.dispatch(transaction);
  return true;
}
