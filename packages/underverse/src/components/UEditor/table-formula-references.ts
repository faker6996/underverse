import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { columnNameToIndex, indexToColumnName } from "./table-formula";

export type TableFormulaAxis = "row" | "column";

type TableCellCoordinate = {
  column: number;
  row: number;
  columnAbsolute: boolean;
  rowAbsolute: boolean;
};

type MappedTableCellCoordinate = Pick<TableCellCoordinate, "column" | "row">;
type CoordinateMapper = (coordinate: TableCellCoordinate) => MappedTableCellCoordinate | null;

const CELL_REFERENCE_RE = /(^|[^A-Z0-9_])(\$?)([A-Z]+)(\$?)([1-9]\d*)\b/gi;

export function rewriteTableFormulaReferences(formula: string, mapCoordinate: CoordinateMapper) {
  return formula.replace(CELL_REFERENCE_RE, (
    _match,
    prefix: string,
    columnMarker: string,
    columnName: string,
    rowMarker: string,
    rowNumber: string,
  ) => {
    const column = columnNameToIndex(columnName);
    const row = Number.parseInt(rowNumber, 10) - 1;
    if (column < 0 || row < 0) return _match;

    const mapped = mapCoordinate({
      column,
      row,
      columnAbsolute: columnMarker === "$",
      rowAbsolute: rowMarker === "$",
    });
    if (!mapped) return `${prefix}#REF!`;
    return `${prefix}${columnMarker}${indexToColumnName(mapped.column)}${rowMarker}${mapped.row + 1}`;
  });
}

function rewriteNodeFormulas(node: ProseMirrorNode, mapCoordinate: CoordinateMapper): ProseMirrorNode {
  if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
    const formula = typeof node.attrs.formula === "string" ? node.attrs.formula : "";
    if (!formula) return node;
    const nextFormula = rewriteTableFormulaReferences(formula, mapCoordinate);
    if (nextFormula === formula) return node;
    return node.type.create({ ...node.attrs, formula: nextFormula, computedValue: null }, node.content, node.marks);
  }

  if (node.childCount === 0) return node;
  const children: ProseMirrorNode[] = [];
  let changed = false;
  node.forEach((child) => {
    const nextChild = rewriteNodeFormulas(child, mapCoordinate);
    children.push(nextChild);
    if (nextChild !== child) changed = true;
  });
  return changed ? node.type.create(node.attrs, children, node.marks) : node;
}

export function rewriteTableNodeFormulaReferences(
  tableNode: ProseMirrorNode,
  mapCoordinate: CoordinateMapper,
) {
  return rewriteNodeFormulas(tableNode, mapCoordinate);
}

export function rewriteTableNodeFormulaReferencesForInsertion(
  tableNode: ProseMirrorNode,
  axis: TableFormulaAxis,
  index: number,
  count = 1,
) {
  return rewriteTableNodeFormulaReferences(tableNode, (coordinate) => {
    const current = coordinate[axis];
    return current >= index ? { ...coordinate, [axis]: current + count } : coordinate;
  });
}

export function rewriteTableNodeFormulaReferencesForDeletion(
  tableNode: ProseMirrorNode,
  axis: TableFormulaAxis,
  index: number,
  count = 1,
) {
  const end = index + count;
  return rewriteTableNodeFormulaReferences(tableNode, (coordinate) => {
    const current = coordinate[axis];
    if (current >= index && current < end) return null;
    return current >= end ? { ...coordinate, [axis]: current - count } : coordinate;
  });
}

export function rewriteTableNodeFormulaReferencesForMove(
  tableNode: ProseMirrorNode,
  axis: TableFormulaAxis,
  from: number,
  to: number,
) {
  if (from === to) return tableNode;
  return rewriteTableNodeFormulaReferences(tableNode, (coordinate) => {
    const current = coordinate[axis];
    if (current === from) return { ...coordinate, [axis]: to };
    if (from < to && current > from && current <= to) {
      return { ...coordinate, [axis]: current - 1 };
    }
    if (from > to && current >= to && current < from) {
      return { ...coordinate, [axis]: current + 1 };
    }
    return coordinate;
  });
}

export function shiftCopiedTableNodeFormulaReferences(
  node: ProseMirrorNode,
  axis: TableFormulaAxis,
  amount: number,
) {
  return rewriteNodeFormulas(node, (coordinate) => {
    const isAbsolute = axis === "column" ? coordinate.columnAbsolute : coordinate.rowAbsolute;
    return {
      ...coordinate,
      [axis]: isAbsolute ? coordinate[axis] : Math.max(0, coordinate[axis] + amount),
    };
  });
}

export function shiftFormulaReferences(
  formula: string,
  deltaColumn: number,
  deltaRow: number,
): string {
  return rewriteTableFormulaReferences(formula, (coordinate) => {
    const nextCol = coordinate.columnAbsolute ? coordinate.column : coordinate.column + deltaColumn;
    const nextRow = coordinate.rowAbsolute ? coordinate.row : coordinate.row + deltaRow;
    if (nextCol < 0 || nextRow < 0) return null;
    return { column: nextCol, row: nextRow };
  });
}

