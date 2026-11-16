import type { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { moveTableColumn, moveTableRow } from "prosemirror-tables";
import { rewriteTableNodeFormulaReferencesForMove } from "./table-formula-references";
import { findTableInfo } from "./table-layout-model";
import { getTableColumnRatios, moveResponsiveColumnRatio, normalizeTableWidthMode } from "./table-width-model";

type TableInfo = ReturnType<typeof findTableInfo>;

/** Rewrites formula references in the moved table so they keep pointing at the same cells. */
function rewriteMovedFormulas(transaction: Transaction, tableInfo: TableInfo, axis: "row" | "column", from: number, to: number) {
  const nextTable = tableInfo ? transaction.doc.nodeAt(tableInfo.pos) : null;
  if (!tableInfo || nextTable?.type.name !== "table") return;

  const rewrittenTable = rewriteTableNodeFormulaReferencesForMove(nextTable, axis, from, to);
  if (rewrittenTable !== nextTable) {
    transaction.replaceWith(tableInfo.pos, tableInfo.pos + nextTable.nodeSize, rewrittenTable);
  }
}

/** Moves table row `from` to index `to` (selecting it) and keeps formulas pointing at the same cells. */
export function moveTableRowAt(editor: Editor, from: number, to: number, anchorPos: number) {
  const tableInfo = findTableInfo(editor, anchorPos);
  moveTableRow({ from, to, pos: anchorPos, select: true })(editor.state, (transaction) => {
    rewriteMovedFormulas(transaction, tableInfo, "row", from, to);
    editor.view.dispatch(transaction);
  });
}

/**
 * Moves table column `from` to index `to` (selecting it), carries responsive column ratios along,
 * and keeps formulas pointing at the same cells.
 */
export function moveTableColumnAt(editor: Editor, from: number, to: number, anchorPos: number) {
  const tableInfo = findTableInfo(editor, anchorPos);
  const responsiveRatios = tableInfo && normalizeTableWidthMode(tableInfo.node.attrs.widthMode) === "responsive"
    ? moveResponsiveColumnRatio(getTableColumnRatios(tableInfo.node), from, to)
    : null;

  moveTableColumn({ from, to, pos: anchorPos, select: true })(editor.state, (transaction) => {
    if (tableInfo && responsiveRatios) {
      const nextTable = transaction.doc.nodeAt(tableInfo.pos);
      if (nextTable?.type.name === "table") {
        transaction.setNodeMarkup(tableInfo.pos, undefined, {
          ...nextTable.attrs,
          widthMode: "responsive",
          columnRatios: responsiveRatios,
        });
      }
    }
    rewriteMovedFormulas(transaction, tableInfo, "column", from, to);
    editor.view.dispatch(transaction);
  });
}
