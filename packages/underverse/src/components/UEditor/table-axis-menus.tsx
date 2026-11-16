"use client";

import React from "react";
import type { ChainedCommands, Editor } from "@tiptap/core";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpZA,
  Columns,
  Copy,
  Palette,
  Rows,
  Table as TableIcon,
  Trash2,
} from "lucide-react";
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub } from "../DropdownMenu";
import { useSmartTranslations } from "../../hooks/useSmartTranslations";
import { TableAxisColorMenu } from "./table-axis-color-menu";
import {
  distributeTableColumnsEqually,
  distributeTableRowsEqually,
  setTableColumnAlignment,
  setTableRowAlignment,
  sortTableRowOrder,
} from "./table-cell-commands";
import type { TableAxisHandle } from "./table-layout-model";

type CellAlignment = "left" | "center" | "right";

/** Actions the row/column handle menus run; provided by TableControls so it can resync the layout. */
export interface TableAxisMenuActions {
  editor: Editor;
  /** Move the handle's row/column one step (-1 = up/left, 1 = down/right). */
  move: (handle: TableAxisHandle, direction: -1 | 1) => void;
  runAtCellPos: (cellPos: number | null, command: (chain: ChainedCommands) => ChainedCommands) => unknown;
  clearAt: (index: number, cellPos: number | null) => unknown;
  duplicateAt: (index: number, cellPos: number | null) => unknown;
  closeMenu: () => void;
}

interface TableAxisMenuProps extends TableAxisMenuActions {
  handle: TableAxisHandle;
  /** Number of rows (row menu) or columns (column menu) in the table. */
  count: number;
}

function AlignmentSubmenu({ onAlign }: { onAlign: (alignment: CellAlignment) => void }) {
  const t = useSmartTranslations("UEditor");
  return (
    <DropdownMenuSub label={t("tableMenu.alignment")} icon={AlignLeft}>
      <DropdownMenuItem label={t("tableMenu.alignCellLeft")} icon={AlignLeft} onClick={() => onAlign("left")} />
      <DropdownMenuItem label={t("tableMenu.alignCellCenter")} icon={AlignCenter} onClick={() => onAlign("center")} />
      <DropdownMenuItem label={t("tableMenu.alignCellRight")} icon={AlignRight} onClick={() => onAlign("right")} />
    </DropdownMenuSub>
  );
}

export function TableRowMenu({ handle, count, editor, move, runAtCellPos, clearAt, duplicateAt, closeMenu }: TableAxisMenuProps) {
  const t = useSmartTranslations("UEditor");
  return (
    <>
      <DropdownMenuItem label={t("tableMenu.moveRowUp")} icon={ArrowUp} disabled={handle.index === 0} onClick={() => move(handle, -1)} />
      <DropdownMenuItem label={t("tableMenu.moveRowDown")} icon={ArrowDown} disabled={handle.index === count - 1} onClick={() => move(handle, 1)} />
      <DropdownMenuItem label={t("tableMenu.addRowBefore")} icon={ArrowUp} onClick={() => runAtCellPos(handle.cellPos, (chain) => chain.addRowBefore())} />
      <DropdownMenuItem label={t("tableMenu.addRowAfter")} icon={ArrowDown} onClick={() => runAtCellPos(handle.cellPos, (chain) => chain.addRowAfter())} />

      <DropdownMenuSeparator />

      <DropdownMenuSub label={t("tableMenu.color")} icon={Palette}>
        <TableAxisColorMenu editor={editor} type="row" cellPos={handle.cellPos} index={handle.index} onClose={closeMenu} />
      </DropdownMenuSub>
      <AlignmentSubmenu onAlign={(alignment) => setTableRowAlignment(editor, handle.cellPos, handle.index, alignment)} />

      <DropdownMenuSeparator />

      <DropdownMenuItem label={t("tableMenu.distributeRows")} icon={Rows} onClick={() => distributeTableRowsEqually(editor, handle.cellPos)} />
      <DropdownMenuItem label={t("tableMenu.clearRowContents")} icon={TableIcon} onClick={() => clearAt(handle.index, handle.cellPos)} />
      <DropdownMenuItem label={t("tableMenu.duplicateRow")} icon={Copy} onClick={() => duplicateAt(handle.index, handle.cellPos)} />

      <DropdownMenuSeparator />

      <DropdownMenuItem
        label={t("tableMenu.deleteRow")}
        icon={Trash2}
        destructive
        onClick={() => runAtCellPos(handle.cellPos, (chain) => chain.deleteRow())}
      />
    </>
  );
}

export function TableColumnMenu({ handle, count, editor, move, runAtCellPos, clearAt, duplicateAt, closeMenu }: TableAxisMenuProps) {
  const t = useSmartTranslations("UEditor");
  return (
    <>
      <DropdownMenuItem label={t("tableMenu.moveColumnLeft")} icon={ArrowLeft} disabled={handle.index === 0} onClick={() => move(handle, -1)} />
      <DropdownMenuItem label={t("tableMenu.moveColumnRight")} icon={ArrowRight} disabled={handle.index === count - 1} onClick={() => move(handle, 1)} />
      <DropdownMenuItem label={t("tableMenu.addColumnBefore")} icon={ArrowLeft} onClick={() => runAtCellPos(handle.cellPos, (chain) => chain.addColumnBefore())} />
      <DropdownMenuItem label={t("tableMenu.addColumnAfter")} icon={ArrowRight} onClick={() => runAtCellPos(handle.cellPos, (chain) => chain.addColumnAfter())} />

      <DropdownMenuSeparator />

      <DropdownMenuItem
        label={t("tableMenu.sortColumnAsc")}
        icon={ArrowDownAZ}
        onClick={() => sortTableRowOrder(editor, handle.cellPos, handle.index, "asc")}
      />
      <DropdownMenuItem
        label={t("tableMenu.sortColumnDesc")}
        icon={ArrowUpZA}
        onClick={() => sortTableRowOrder(editor, handle.cellPos, handle.index, "desc")}
      />

      <DropdownMenuSeparator />

      <DropdownMenuSub label={t("tableMenu.color")} icon={Palette}>
        <TableAxisColorMenu editor={editor} type="column" cellPos={handle.cellPos} index={handle.index} onClose={closeMenu} />
      </DropdownMenuSub>
      <AlignmentSubmenu onAlign={(alignment) => setTableColumnAlignment(editor, handle.cellPos, handle.index, alignment)} />

      <DropdownMenuSeparator />

      <DropdownMenuItem label={t("tableMenu.distributeColumns")} icon={Columns} onClick={() => distributeTableColumnsEqually(editor, handle.cellPos)} />
      <DropdownMenuItem label={t("tableMenu.clearColumnContents")} icon={TableIcon} onClick={() => clearAt(handle.index, handle.cellPos)} />
      <DropdownMenuItem label={t("tableMenu.duplicateColumn")} icon={Copy} onClick={() => duplicateAt(handle.index, handle.cellPos)} />

      <DropdownMenuSeparator />

      <DropdownMenuItem
        label={t("tableMenu.deleteColumn")}
        icon={Trash2}
        destructive
        onClick={() => runAtCellPos(handle.cellPos, (chain) => chain.deleteColumn())}
      />
    </>
  );
}
