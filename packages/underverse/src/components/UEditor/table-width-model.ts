import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

export const TABLE_WIDTH_BASIS_POINTS = 10_000;
export const DEFAULT_RESPONSIVE_TABLE_WIDTH_BP = TABLE_WIDTH_BASIS_POINTS;
// Keep responsive widths bounded so malformed pasted HTML cannot create an
// effectively infinite layout. 1000% also lines up with the 8192px resize cap
// for the editor sizes we support in practice.
export const MAX_RESPONSIVE_TABLE_WIDTH_BP = 100_000;

export type UEditorTableWidthMode = "fixed" | "responsive";

function positiveNumber(value: unknown, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

export function clampTableBasisPoints(
  value: unknown,
  fallback = TABLE_WIDTH_BASIS_POINTS,
  maximum = TABLE_WIDTH_BASIS_POINTS,
) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(maximum, Math.max(0, Math.round(number)));
}

export function clampResponsiveTableWidthBp(
  value: unknown,
  fallback = DEFAULT_RESPONSIVE_TABLE_WIDTH_BP,
) {
  return Math.max(1, clampTableBasisPoints(value, fallback, MAX_RESPONSIVE_TABLE_WIDTH_BP));
}

export function normalizeTableWidthMode(value: unknown): UEditorTableWidthMode {
  return value === "responsive" || value === "full" ? "responsive" : "fixed";
}

export function parsePercentageToBasisPoints(
  value: string | null | undefined,
  maximum = MAX_RESPONSIVE_TABLE_WIDTH_BP,
) {
  if (!value) return null;
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)%$/);
  if (!match) return null;
  const percentage = Number.parseFloat(match[1]);
  if (!Number.isFinite(percentage)) return null;
  return clampTableBasisPoints(percentage * 100, TABLE_WIDTH_BASIS_POINTS, maximum);
}

export function formatBasisPointsAsPercentage(value: number) {
  const percentage = clampTableBasisPoints(value, 0, MAX_RESPONSIVE_TABLE_WIDTH_BP) / 100;
  return `${Number.parseFloat(percentage.toFixed(2))}%`;
}

export function parseColumnRatios(value: unknown) {
  const parts = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const ratios = parts.map((part) => Number(part));
  return ratios.length > 0 && ratios.every((ratio) => Number.isFinite(ratio) && ratio > 0)
    ? ratios
    : null;
}

export function normalizeColumnRatios(values: readonly number[] | null | undefined, columnCount: number) {
  if (columnCount <= 0) return [];

  const source = values?.length === columnCount
    ? values.map((value) => positiveNumber(value, 1))
    : Array.from({ length: columnCount }, () => 1);
  const sourceTotal = source.reduce((sum, value) => sum + value, 0);
  const normalized = source.map((value) => Math.max(1, Math.round((value / sourceTotal) * TABLE_WIDTH_BASIS_POINTS)));
  let difference = TABLE_WIDTH_BASIS_POINTS - normalized.reduce((sum, value) => sum + value, 0);

  while (difference !== 0) {
    let changed = false;
    for (let index = normalized.length - 1; index >= 0 && difference !== 0; index -= 1) {
      if (difference < 0 && normalized[index] <= 1) continue;
      normalized[index] += difference > 0 ? 1 : -1;
      difference += difference > 0 ? -1 : 1;
      changed = true;
    }
    if (!changed) break;
  }

  return normalized;
}

export function getLogicalTableColumnCount(table: ProseMirrorNode) {
  const firstRow = table.firstChild;
  if (!firstRow) return 0;

  let count = 0;
  firstRow.forEach((cell) => {
    count += Math.max(1, Number(cell.attrs.colspan) || 1);
  });
  return count;
}

export function getLegacyTableColumnWeights(table: ProseMirrorNode, fallback = 100) {
  const weights: number[] = [];
  const firstRow = table.firstChild;
  if (!firstRow) return weights;

  firstRow.forEach((cell) => {
    const colspan = Math.max(1, Number(cell.attrs.colspan) || 1);
    const colwidth = Array.isArray(cell.attrs.colwidth) ? cell.attrs.colwidth : [];
    for (let index = 0; index < colspan; index += 1) {
      weights.push(positiveNumber(colwidth[index], fallback));
    }
  });

  return weights;
}

export function getTableColumnRatios(table: ProseMirrorNode) {
  const columnCount = getLogicalTableColumnCount(table);
  const stored = parseColumnRatios(table.attrs.columnRatios);
  return normalizeColumnRatios(
    stored?.length === columnCount ? stored : getLegacyTableColumnWeights(table),
    columnCount,
  );
}

export function getResponsiveTableWidthBp(table: ProseMirrorNode) {
  return clampResponsiveTableWidthBp(table.attrs.widthBp);
}

export function getResponsiveTableOffsetBp(table: ProseMirrorNode) {
  const width = getResponsiveTableWidthBp(table);
  return resolveResponsiveTableOffsetBp(width, null, table.attrs.offsetBp);
}

export function resolveResponsiveTableOffsetBp(
  widthBp: number,
  tableAlign: unknown,
  fallbackOffsetBp: unknown = 0,
) {
  const availableGap = Math.max(
    0,
    TABLE_WIDTH_BASIS_POINTS - clampResponsiveTableWidthBp(widthBp),
  );
  if (tableAlign === "center") return Math.round(availableGap / 2);
  if (tableAlign === "right") return availableGap;
  if (tableAlign === "left") return 0;
  return Math.min(availableGap, clampTableBasisPoints(fallbackOffsetBp, 0));
}

export function insertResponsiveColumnRatio(ratios: readonly number[], insertIndex: number, sourceIndex: number) {
  if (ratios.length === 0) return [TABLE_WIDTH_BASIS_POINTS];
  const safeSourceIndex = Math.max(0, Math.min(sourceIndex, ratios.length - 1));
  const next = [...ratios];
  const sourceRatio = next[safeSourceIndex];
  next.splice(Math.max(0, Math.min(insertIndex, next.length)), 0, sourceRatio);
  return normalizeColumnRatios(next, next.length);
}

export function deleteResponsiveColumnRatio(ratios: readonly number[], deleteIndex: number) {
  if (ratios.length <= 1) return [];
  const next = ratios.filter((_, index) => index !== deleteIndex);
  return normalizeColumnRatios(next, next.length);
}

export function moveResponsiveColumnRatio(ratios: readonly number[], from: number, to: number) {
  if (from === to || from < 0 || from >= ratios.length || to < 0 || to >= ratios.length) return [...ratios];
  const next = [...ratios];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return normalizeColumnRatios(next, next.length);
}

export type ResponsiveTableWidthLayout = {
  widthBp: number;
  columnRatios: number[];
};

export function insertResponsiveColumnLayout(
  widthBp: number,
  ratios: readonly number[],
  insertIndex: number,
  sourceIndex: number,
): ResponsiveTableWidthLayout {
  if (ratios.length === 0) {
    return {
      widthBp: clampResponsiveTableWidthBp(widthBp),
      columnRatios: [TABLE_WIDTH_BASIS_POINTS],
    };
  }

  const normalized = normalizeColumnRatios(ratios, ratios.length);
  const safeSourceIndex = Math.max(0, Math.min(sourceIndex, normalized.length - 1));
  const sourceRatio = normalized[safeSourceIndex];

  return {
    // Growing by the source column's share preserves every existing column's
    // rendered width instead of squeezing the whole table back into 100%.
    widthBp: clampResponsiveTableWidthBp(
      (clampResponsiveTableWidthBp(widthBp) * (TABLE_WIDTH_BASIS_POINTS + sourceRatio))
        / TABLE_WIDTH_BASIS_POINTS,
    ),
    columnRatios: insertResponsiveColumnRatio(normalized, insertIndex, safeSourceIndex),
  };
}

export function deleteResponsiveColumnLayout(
  widthBp: number,
  ratios: readonly number[],
  deleteIndex: number,
): ResponsiveTableWidthLayout {
  const normalized = normalizeColumnRatios(ratios, ratios.length);
  if (normalized.length <= 1 || deleteIndex < 0 || deleteIndex >= normalized.length) {
    return {
      widthBp: clampResponsiveTableWidthBp(widthBp),
      columnRatios: normalized.length <= 1 ? [] : normalized,
    };
  }

  const remainingRatio = TABLE_WIDTH_BASIS_POINTS - normalized[deleteIndex];
  const nextWidthBp = clampResponsiveTableWidthBp(
    (clampResponsiveTableWidthBp(widthBp) * remainingRatio) / TABLE_WIDTH_BASIS_POINTS,
  );
  return {
    // Deletion is the inverse operation: remaining columns keep their rendered
    // widths while the table gives the removed column's space back.
    widthBp: Math.abs(nextWidthBp - DEFAULT_RESPONSIVE_TABLE_WIDTH_BP) <= 1
      ? DEFAULT_RESPONSIVE_TABLE_WIDTH_BP
      : nextWidthBp,
    columnRatios: deleteResponsiveColumnRatio(normalized, deleteIndex),
  };
}
