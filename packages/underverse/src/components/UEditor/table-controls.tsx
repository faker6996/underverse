"use client";

import React from "react";
import type { ChainedCommands, Editor } from "@tiptap/core";
import { moveTableColumn, moveTableRow } from "prosemirror-tables";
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
  Grid,
  Minimize2,
  Paintbrush,
  Palette,
  Rows,
  Table as TableIcon,
  Trash2,
} from "lucide-react";
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub } from "../DropdownMenu";
import { cn } from "../../utils/cn";
import { useSmartTranslations } from "../../hooks/useSmartTranslations";
import { applyTableAlignment } from "./table-align-utils";
import { CellBgColorIcon, EditorColorPalette, HighlightColorIcon, TextColorIcon, useEditorColors } from "./colors";
import {
  clearTableColumnAt,
  clearTableRowAt,
  distributeTableColumnsEqually,
  distributeTableRowsAndColumnsEqually,
  distributeTableRowsEqually,
  duplicateTableColumnAt,
  duplicateTableRowAt,
  expandTableFromCell,
  getTableColumnBackgroundColor,
  getTableColumnHighlightColor,
  getTableColumnTextColor,
  getTableRowBackgroundColor,
  getTableRowHighlightColor,
  getTableRowTextColor,
  runTableCommandAtCellPos,
  setTableColumnAlignment,
  setTableColumnBackgroundColor,
  setTableColumnHighlightColor,
  setTableColumnTextColor,
  setTableRowAlignment,
  setTableRowBackgroundColor,
  setTableRowHighlightColor,
  setTableRowTextColor,
  sortTableRowOrder,
} from "./table-cell-commands";
import {
  isPointOverRenderedText,
  isCrossRealmTableCell,
  resolveEventElement,
  UEDITOR_TABLE_LAYOUT_CHANGE_EVENT,
} from "./table-dom-utils";
import {
  areTableHoverStatesEqual,
  buildTableHoverState,
  DEFAULT_TABLE_HOVER_STATE,
  type TableHoverState,
} from "./table-hover-state";
import { TableDragPreview, type TableDragPreviewState } from "./table-drag-preview";
import { TableAddRails } from "./table-add-rails";
import { TableControlMenu } from "./table-control-menu";
import { TableColumnHandles, TableRowHandles } from "./table-axis-handles";
import { formatTableResizeDimensionLabel, TableResizeHandles } from "./table-resize-handles";
import {
  buildTableControlLayout,
  findTableInfo,
  getCellFromTarget,
  getTableCellTextSelectionRange,
  type TableAxisHandle,
  type TableControlLayout,
} from "./table-layout-model";
import {
  applyTableSize,
  createTableSizeSnapshot,
  resolveTableResizeDimensions,
  type TableResizeEdge,
  type TableResizeDimensions,
  type TableSizeSnapshot,
} from "./table-size-utils";
import { subscribeSharedGlobalEvent } from "./shared-global-listeners";
import {
  getTableColumnRatios,
  moveResponsiveColumnRatio,
  normalizeTableWidthMode,
  TABLE_WIDTH_BASIS_POINTS,
} from "./table-width-model";
import { rewriteTableNodeFormulaReferencesForMove } from "./table-formula-references";

const TABLE_MENU_TOP_OFFSET = 10;
const AXIS_HANDLE_RADIUS = 12;

/** Public props for the `TableControls` component. */
type TableControlsProps = {
  editor: Editor;
  containerRef: React.RefObject<HTMLDivElement | null>;
  showCellInspector?: boolean;
};

type DragState =
  | { kind: "row"; originIndex: number; targetIndex: number; anchorPos: number }
  | { kind: "column"; originIndex: number; targetIndex: number; anchorPos: number }
  | { kind: "add-row"; previewRows: number }
  | { kind: "add-column"; previewCols: number }
  | {
      kind: "resize-table";
      pointerId: number;
      pointerTarget: HTMLButtonElement;
      startX: number;
      startY: number;
      edge: TableResizeEdge;
      snapshot: TableSizeSnapshot;
      pendingDimensions: TableResizeDimensions;
    };

type OpenMenuKey = `row:${number}` | `column:${number}` | "table" | null;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function nearestIndex(centers: number[], position: number) {
  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  centers.forEach((center, index) => {
    const distance = Math.abs(center - position);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });

  return bestIndex;
}

function setDocumentCursor(ownerDocument: Document, cursor: string) {
  ownerDocument.body.style.cursor = cursor;
}

function getSelectedCell(editor: Editor) {
  const editorWindow = editor.view.dom.ownerDocument.defaultView;
  const browserSelection = editorWindow?.getSelection();
  const anchorElement = resolveEventElement(browserSelection?.anchorNode ?? null);
  const anchorCell = anchorElement?.closest?.("th,td");
  if (isCrossRealmTableCell(anchorCell) && editor.view.dom.contains(anchorCell)) {
    return anchorCell;
  }

  const domAtPos = editor.view.domAtPos(editor.state.selection.from);
  return getCellFromTarget(domAtPos.node);
}

export function TableControls({ editor, containerRef, showCellInspector = true }: TableControlsProps) {
  const t = useSmartTranslations("UEditor");
  const editorDocument = editor.view.dom.ownerDocument;
  const editorWindow = editorDocument.defaultView;
  const [layout, setLayout] = React.useState<TableControlLayout | null>(null);
  const [dragPreview, setDragPreview] = React.useState<TableDragPreviewState | null>(null);
  const [tableResizeActive, setTableResizeActive] = React.useState(false);
  const [hoverState, setHoverState] = React.useState<TableHoverState>(DEFAULT_TABLE_HOVER_STATE);
  const [openMenuKey, setOpenMenuKey] = React.useState<OpenMenuKey>(null);
  const openMenuKeyRef = React.useRef<OpenMenuKey>(null);
  const layoutRef = React.useRef<TableControlLayout | null>(null);
  const dragStateRef = React.useRef<DragState | null>(null);
  const syncFrameRef = React.useRef<number | null>(null);
  const layoutRefreshFrameRef = React.useRef<number | null>(null);
  const tableResizeFrameRef = React.useRef<HTMLDivElement>(null);
  const tableResizePreviewFrameRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  React.useEffect(() => {
    openMenuKeyRef.current = openMenuKey;
  }, [openMenuKey]);

  const syncFromCell = React.useCallback((cell: HTMLTableCellElement | null) => {
    const surface = containerRef.current;
    if (!surface || !cell) {
      layoutRef.current = null;
      setLayout(null);
      return;
    }

    const nextLayout = buildTableControlLayout(editor, surface, cell);
    layoutRef.current = nextLayout;
    setLayout(nextLayout);
  }, [containerRef, editor]);

  const syncFromSelection = React.useCallback(() => {
    syncFromCell(getSelectedCell(editor));
  }, [editor, syncFromCell]);

  const scheduleSyncFromSelection = React.useCallback(() => {
    if (syncFrameRef.current !== null) return;

    if (!editorWindow) return;
    syncFrameRef.current = editorWindow.requestAnimationFrame(() => {
      syncFrameRef.current = null;
      syncFromSelection();
    });
  }, [editorWindow, syncFromSelection]);

  React.useEffect(() => () => {
    if (syncFrameRef.current !== null) {
      editorWindow?.cancelAnimationFrame(syncFrameRef.current);
      syncFrameRef.current = null;
    }
  }, [editorWindow]);

  const refreshCurrentLayout = React.useCallback(() => {
    const currentLayout = layoutRef.current;
    if (!currentLayout) return;

    const surface = containerRef.current;
    if (!surface) {
      layoutRef.current = null;
      setLayout(null);
      return;
    }

    const node = editor.view.nodeDOM(currentLayout.cellPos);
    const cell = getCellFromTarget(node) ?? getSelectedCell(editor);
    const nextLayout = cell ? buildTableControlLayout(editor, surface, cell) : null;
    layoutRef.current = nextLayout;
    setLayout(nextLayout);
  }, [containerRef, editor]);

  const scheduleCurrentLayoutRefresh = React.useCallback(() => {
    if (!layoutRef.current || layoutRefreshFrameRef.current !== null) return;

    if (!editorWindow) return;
    layoutRefreshFrameRef.current = editorWindow.requestAnimationFrame(() => {
      layoutRefreshFrameRef.current = null;
      refreshCurrentLayout();
    });
  }, [editorWindow, refreshCurrentLayout]);

  React.useEffect(() => () => {
    if (layoutRefreshFrameRef.current !== null) {
      editorWindow?.cancelAnimationFrame(layoutRefreshFrameRef.current);
      layoutRefreshFrameRef.current = null;
    }
  }, [editorWindow]);

  const updateTableResizePreview = React.useCallback((dimensions: TableResizeDimensions) => {
    const frame = tableResizeFrameRef.current;
    if (!frame) return;

    frame.style.width = `${dimensions.width}px`;
    frame.style.height = `${dimensions.height}px`;
    const activeLayout = layoutRef.current;
    if (activeLayout) {
      frame.style.left = `${activeLayout.tableLeft + (dimensions.leftDelta ?? 0)}px`;
    }
    const dimensionsLabel = frame.querySelector<HTMLElement>("[data-table-resize-dimensions]");
    if (dimensionsLabel && activeLayout) {
      dimensionsLabel.textContent = formatTableResizeDimensionLabel({
        width: dimensions.width,
        height: dimensions.height,
        widthBp: dimensions.widthBp,
        widthMode: activeLayout.widthMode,
        viewportWidth: activeLayout.viewportWidth,
      });
    }
  }, []);

  const resetTableResizePreview = React.useCallback(() => {
    const activeLayout = layoutRef.current;
    if (!activeLayout) return;
    updateTableResizePreview({
      width: Math.round(activeLayout.tableWidth),
      height: Math.round(activeLayout.tableHeight),
      leftDelta: 0,
    });
  }, [updateTableResizePreview]);

  const clearDrag = React.useCallback(() => {
    const dragState = dragStateRef.current;
    if (dragState?.kind === "resize-table") {
      try {
        if (dragState.pointerTarget.hasPointerCapture?.(dragState.pointerId)) {
          dragState.pointerTarget.releasePointerCapture(dragState.pointerId);
        }
      } catch {}
    }

    if (tableResizePreviewFrameRef.current !== null) {
      editorWindow?.cancelAnimationFrame(tableResizePreviewFrameRef.current);
      tableResizePreviewFrameRef.current = null;
    }
    dragStateRef.current = null;
    setDragPreview(null);
    setTableResizeActive(false);
    resetTableResizePreview();
    setDocumentCursor(editorDocument, "");
  }, [editorDocument, editorWindow, resetTableResizePreview]);

  const updateHoverState = React.useCallback((event: MouseEvent | PointerEvent) => {
    const activeLayout = layoutRef.current;
    const surface = containerRef.current;
    if (!activeLayout || !surface || dragStateRef.current || event.buttons !== 0) {
      setHoverState(DEFAULT_TABLE_HOVER_STATE);
      return;
    }

    const nextState = buildTableHoverState({
      event,
      layout: activeLayout,
      surface,
    });

    setHoverState((prev) => {
      return areTableHoverStatesEqual(prev, nextState) ? prev : nextState;
    });
  }, [containerRef]);

  React.useEffect(() => {
    const proseMirror = editor.view.dom as HTMLElement;
    const surface = containerRef.current;
    if (!surface) return undefined;
    const scrollListenerOptions = { passive: true, capture: true };

    const handleMouseOver = (event: MouseEvent) => {
      if (dragStateRef.current || openMenuKeyRef.current !== null) return;
      const cell = getCellFromTarget(event.target);
      if (!cell) return;
      syncFromCell(cell);
    };

    const handleSurfaceMouseMove = (event: MouseEvent) => {
      updateHoverState(event);
    };

    const handleMouseLeave = () => {
      if (dragStateRef.current) return;
      setHoverState(DEFAULT_TABLE_HOVER_STATE);
    };

    const handleFocusIn = (event?: Event) => {
      if (dragStateRef.current) return;
      const cell = event ? getCellFromTarget(event.target) : null;
      syncFromCell(cell ?? getSelectedCell(editor));
    };

    const handleDoubleClick = (event: MouseEvent) => {
      if (event.button !== 0) return;

      const cell = getCellFromTarget(event.target);
      if (!cell || cell.hasAttribute("data-formula")) return;

      const surface = containerRef.current;
      const nextLayout = surface ? buildTableControlLayout(editor, surface, cell) : null;
      if (!nextLayout) return;

      if (isPointOverRenderedText(cell, event.clientX, event.clientY)) {
        const textSelection = getTableCellTextSelectionRange(editor, nextLayout.cellPos);
        if (textSelection) {
          event.preventDefault();
          const didSelectText = editor.commands.setTextSelection(textSelection);
          if (didSelectText) {
            editor.view.focus();
            layoutRef.current = nextLayout;
            setLayout(nextLayout);
            setHoverState(DEFAULT_TABLE_HOVER_STATE);
            return;
          }
        }
      }

      const didSelect = editor.commands.setCellSelection({
        anchorCell: nextLayout.cellPos,
        headCell: nextLayout.cellPos,
      });
      if (!didSelect) return;

      event.preventDefault();
      editor.view.focus();
      layoutRef.current = nextLayout;
      setLayout(nextLayout);
    };

    proseMirror.addEventListener("mouseover", handleMouseOver);
    proseMirror.addEventListener("mouseleave", handleMouseLeave);
    proseMirror.addEventListener("click", handleFocusIn);
    proseMirror.addEventListener("dblclick", handleDoubleClick);
    proseMirror.addEventListener("mouseup", handleFocusIn);
    proseMirror.addEventListener("focusin", handleFocusIn);
    surface.addEventListener("mouseover", handleSurfaceMouseMove);
    surface.addEventListener("mousemove", handleSurfaceMouseMove);
    surface.addEventListener("scroll", scheduleCurrentLayoutRefresh, scrollListenerOptions);
    surface.addEventListener(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, scheduleCurrentLayoutRefresh);
    if (!editorWindow) return undefined;
    const unsubscribeResize = subscribeSharedGlobalEvent(editorWindow, "resize", scheduleCurrentLayoutRefresh);
    const unsubscribeWindowScroll = subscribeSharedGlobalEvent(editorWindow, "scroll", scheduleCurrentLayoutRefresh, { passive: true });
    editor.on("selectionUpdate", scheduleSyncFromSelection);
    editor.on("update", scheduleCurrentLayoutRefresh);

    syncFromSelection();

    return () => {
      proseMirror.removeEventListener("mouseover", handleMouseOver);
      proseMirror.removeEventListener("mouseleave", handleMouseLeave);
      proseMirror.removeEventListener("click", handleFocusIn);
      proseMirror.removeEventListener("dblclick", handleDoubleClick);
      proseMirror.removeEventListener("mouseup", handleFocusIn);
      proseMirror.removeEventListener("focusin", handleFocusIn);
      surface.removeEventListener("mouseover", handleSurfaceMouseMove);
      surface.removeEventListener("mousemove", handleSurfaceMouseMove);
      surface.removeEventListener("scroll", scheduleCurrentLayoutRefresh, scrollListenerOptions);
      surface.removeEventListener(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, scheduleCurrentLayoutRefresh);
      unsubscribeResize();
      unsubscribeWindowScroll();
      editor.off("selectionUpdate", scheduleSyncFromSelection);
      editor.off("update", scheduleCurrentLayoutRefresh);
    };
  }, [clearDrag, containerRef, editor, editorWindow, scheduleCurrentLayoutRefresh, scheduleSyncFromSelection, syncFromCell, syncFromSelection, updateHoverState]);

  const runAtCellPos = React.useCallback((cellPos: number | null, command: (chain: ChainedCommands) => ChainedCommands, options?: { sync?: boolean }) => {
    const result = runTableCommandAtCellPos(editor, cellPos, command);
    if (options?.sync !== false) {
      scheduleSyncFromSelection();
    }
    return result;
  }, [editor, scheduleSyncFromSelection]);

  const runAtActiveCell = React.useCallback((command: (chain: ChainedCommands) => ChainedCommands, options?: { sync?: boolean }) => {
    return runAtCellPos(layoutRef.current?.cellPos ?? null, command, options);
  }, [runAtCellPos]);

  const duplicateRowAt = React.useCallback((rowIndex: number, cellPos: number | null) => {
    const result = duplicateTableRowAt(editor, rowIndex, cellPos);
    scheduleSyncFromSelection();
    return result;
  }, [editor, scheduleSyncFromSelection]);

  const clearRowAt = React.useCallback((rowIndex: number, cellPos: number | null) => {
    const result = clearTableRowAt(editor, rowIndex, cellPos);
    scheduleSyncFromSelection();
    return result;
  }, [editor, scheduleSyncFromSelection]);

  const duplicateColumnAt = React.useCallback((columnIndex: number, cellPos: number | null) => {
    const result = duplicateTableColumnAt(editor, columnIndex, cellPos);
    scheduleSyncFromSelection();
    return result;
  }, [editor, scheduleSyncFromSelection]);

  const clearColumnAt = React.useCallback((columnIndex: number, cellPos: number | null) => {
    const result = clearTableColumnAt(editor, columnIndex, cellPos);
    scheduleSyncFromSelection();
    return result;
  }, [editor, scheduleSyncFromSelection]);

  const expandTableBy = React.useCallback((rows: number, cols: number) => {
    const activeCellPos = layoutRef.current?.cellPos ?? editor.state.selection.from;
    const result = expandTableFromCell(editor, activeCellPos, rows, cols);
    scheduleSyncFromSelection();
    return result;
  }, [editor, scheduleSyncFromSelection]);

  const canExpandTable = Boolean(layout);
  const controlsVisible = false;
  const tableMenuOpen = openMenuKey === "table";
  const startTableResize = React.useCallback((event: React.PointerEvent<HTMLButtonElement>, edge: TableResizeEdge) => {
    if (event.button !== 0 || dragStateRef.current) return;

    const activeLayout = layoutRef.current;
    if (!activeLayout) return;

    const snapshot = createTableSizeSnapshot(
      editor,
      activeLayout.cellPos,
      activeLayout.tableWidth,
      activeLayout.tableHeight,
      activeLayout.viewportWidth,
    );
    if (!snapshot) return;

    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {}

    setOpenMenuKey(null);
    setHoverState(DEFAULT_TABLE_HOVER_STATE);
    setTableResizeActive(true);
    const pendingDimensions = {
      width: snapshot.startWidth,
      height: snapshot.startHeight,
    };
    dragStateRef.current = {
      kind: "resize-table",
      pointerId: event.pointerId,
      pointerTarget: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      edge,
      snapshot,
      pendingDimensions,
    };
    updateTableResizePreview(pendingDimensions);
    setDocumentCursor(editorDocument, edge === "both" ? "nwse-resize" : "ew-resize");
  }, [editor, editorDocument, updateTableResizePreview]);
  const fitTableToEditorWidth = React.useCallback(() => {
    if (dragStateRef.current) return;

    const activeLayout = layoutRef.current;
    if (!activeLayout) return;

    const snapshot = createTableSizeSnapshot(
      editor,
      activeLayout.cellPos,
      activeLayout.tableWidth,
      activeLayout.tableHeight,
      activeLayout.viewportWidth,
    );
    if (!snapshot) return;

    const didResize = applyTableSize(editor, snapshot, {
      width: Math.round(activeLayout.viewportWidth),
      height: snapshot.startHeight,
      widthBp: TABLE_WIDTH_BASIS_POINTS,
      offsetBp: 0,
      leftDelta: -((snapshot.offsetBp / TABLE_WIDTH_BASIS_POINTS) * snapshot.containerWidth),
    }, { widthMode: "responsive" });
    if (didResize) {
      scheduleSyncFromSelection();
    }
  }, [editor, scheduleSyncFromSelection]);
  const resizeTableWithKeyboard = React.useCallback((
    event: React.KeyboardEvent<HTMLButtonElement>,
    edge: TableResizeEdge,
  ) => {
    const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
    const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
    if ((!horizontal && !vertical) || (edge !== "both" && !horizontal)) return;

    const activeLayout = layoutRef.current;
    if (!activeLayout) return;
    const snapshot = createTableSizeSnapshot(
      editor,
      activeLayout.cellPos,
      activeLayout.tableWidth,
      activeLayout.tableHeight,
      activeLayout.viewportWidth,
    );
    if (!snapshot) return;

    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? 20 : 5;
    const dimensions = resolveTableResizeDimensions({
      deltaX: event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0,
      deltaY: event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0,
      edge,
      lockAxis: false,
      preserveRatio: false,
      snapshot,
    });
    if (applyTableSize(editor, snapshot, dimensions, { widthMode: snapshot.widthMode })) {
      scheduleSyncFromSelection();
    }
  }, [editor, scheduleSyncFromSelection]);
  const startAddColumnDrag = React.useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || dragStateRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    setOpenMenuKey(null);
    dragStateRef.current = { kind: "add-column", previewCols: 1 };
    setDragPreview({ kind: "add-column", previewCols: 1 });
    setDocumentCursor(editorDocument, "ew-resize");
  }, [editorDocument]);
  const startAddRowDrag = React.useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || dragStateRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    setOpenMenuKey(null);
    dragStateRef.current = { kind: "add-row", previewRows: 1 };
    setDragPreview({ kind: "add-row", previewRows: 1 });
    setDocumentCursor(editorDocument, "ns-resize");
  }, [editorDocument]);
  const startRowDrag = React.useCallback((event: React.PointerEvent<HTMLButtonElement>, rowHandle: TableAxisHandle) => {
    if (event.button !== 0 || dragStateRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    setOpenMenuKey(null);
    dragStateRef.current = {
      kind: "row",
      originIndex: rowHandle.index,
      targetIndex: rowHandle.index,
      anchorPos: rowHandle.cellPos,
    };
    setDragPreview({
      kind: "row",
      originIndex: rowHandle.index,
      targetIndex: rowHandle.index,
      targetStart: rowHandle.start,
      targetSize: rowHandle.size,
    });
    setDocumentCursor(editorDocument, "grabbing");
  }, [editorDocument]);
  const startColumnDrag = React.useCallback((event: React.PointerEvent<HTMLButtonElement>, columnHandle: TableAxisHandle) => {
    if (event.button !== 0 || dragStateRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    setOpenMenuKey(null);
    dragStateRef.current = {
      kind: "column",
      originIndex: columnHandle.index,
      targetIndex: columnHandle.index,
      anchorPos: columnHandle.cellPos,
    };
    setDragPreview({
      kind: "column",
      originIndex: columnHandle.index,
      targetIndex: columnHandle.index,
      targetStart: columnHandle.start,
      targetSize: columnHandle.size,
    });
    setDocumentCursor(editorDocument, "grabbing");
  }, [editorDocument]);
  const moveRowWithKeyboard = React.useCallback((rowHandle: TableAxisHandle, direction: -1 | 1) => {
    const targetIndex = clamp(rowHandle.index + direction, 0, (layoutRef.current?.rowHandles.length ?? 1) - 1);
    if (targetIndex === rowHandle.index) return;
    const tableInfo = findTableInfo(editor, rowHandle.cellPos);
    moveTableRow({
      from: rowHandle.index,
      to: targetIndex,
      pos: rowHandle.cellPos,
      select: true,
    })(editor.state, (transaction) => {
      const nextTable = tableInfo ? transaction.doc.nodeAt(tableInfo.pos) : null;
      if (tableInfo && nextTable?.type.name === "table") {
        const rewrittenTable = rewriteTableNodeFormulaReferencesForMove(nextTable, "row", rowHandle.index, targetIndex);
        if (rewrittenTable !== nextTable) {
          transaction.replaceWith(tableInfo.pos, tableInfo.pos + nextTable.nodeSize, rewrittenTable);
        }
      }
      editor.view.dispatch(transaction);
    });
    scheduleSyncFromSelection();
  }, [editor, scheduleSyncFromSelection]);
  const moveColumnWithKeyboard = React.useCallback((columnHandle: TableAxisHandle, direction: -1 | 1) => {
    const targetIndex = clamp(columnHandle.index + direction, 0, (layoutRef.current?.columnHandles.length ?? 1) - 1);
    if (targetIndex === columnHandle.index) return;
    const tableInfo = findTableInfo(editor, columnHandle.cellPos);
    const responsiveRatios = tableInfo && normalizeTableWidthMode(tableInfo.node.attrs.widthMode) === "responsive"
      ? moveResponsiveColumnRatio(getTableColumnRatios(tableInfo.node), columnHandle.index, targetIndex)
      : null;
    moveTableColumn({
      from: columnHandle.index,
      to: targetIndex,
      pos: columnHandle.cellPos,
      select: true,
    })(editor.state, (transaction) => {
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
      const nextTable = tableInfo ? transaction.doc.nodeAt(tableInfo.pos) : null;
      if (tableInfo && nextTable?.type.name === "table") {
        const rewrittenTable = rewriteTableNodeFormulaReferencesForMove(nextTable, "column", columnHandle.index, targetIndex);
        if (rewrittenTable !== nextTable) {
          transaction.replaceWith(tableInfo.pos, tableInfo.pos + nextTable.nodeSize, rewrittenTable);
        }
      }
      editor.view.dispatch(transaction);
    });
    scheduleSyncFromSelection();
  }, [editor, scheduleSyncFromSelection]);

  React.useEffect(() => {
    if (!editorWindow) return;
    const handlePointerMove = (event: PointerEvent) => {
      const dragState = dragStateRef.current;
      const activeLayout = layoutRef.current;
      const surface = containerRef.current;
      if (!dragState || !activeLayout || !surface) return;

      const surfaceRect = surface.getBoundingClientRect();
      const relativeX = event.clientX - surfaceRect.left + surface.scrollLeft;
      const relativeY = event.clientY - surfaceRect.top + surface.scrollTop;

      if (dragState.kind === "resize-table") {
        return;
      }

      if (dragState.kind === "row") {
        const targetHandleIndex = nearestIndex(activeLayout.rowHandles.map((item) => item.center), relativeY);
        const targetRow = activeLayout.rowHandles[targetHandleIndex];
        const targetIndex = targetRow.index;
        dragState.targetIndex = targetIndex;
        setDragPreview({
          kind: "row",
          originIndex: dragState.originIndex,
          targetIndex,
          targetStart: targetRow.start,
          targetSize: targetRow.size,
        });
        setDocumentCursor(editorDocument, "grabbing");
        return;
      }

      if (dragState.kind === "column") {
        const targetHandleIndex = nearestIndex(activeLayout.columnHandles.map((item) => item.center), relativeX);
        const targetColumn = activeLayout.columnHandles[targetHandleIndex];
        const targetIndex = targetColumn.index;
        dragState.targetIndex = targetIndex;
        setDragPreview({
          kind: "column",
          originIndex: dragState.originIndex,
          targetIndex,
          targetStart: targetColumn.start,
          targetSize: targetColumn.size,
        });
        setDocumentCursor(editorDocument, "grabbing");
        return;
      }

      if (dragState.kind === "add-column") {
        const previewCols = Math.max(1, 1 + Math.floor(Math.max(0, relativeX - (activeLayout.tableLeft + activeLayout.tableWidth)) / activeLayout.avgColumnWidth));
        dragState.previewCols = previewCols;
        setDragPreview({ kind: "add-column", previewCols });
        setDocumentCursor(editorDocument, "ew-resize");
        return;
      }

      const previewRows = Math.max(1, 1 + Math.floor(Math.max(0, relativeY - (activeLayout.tableTop + activeLayout.tableHeight)) / activeLayout.avgRowHeight));
      dragState.previewRows = previewRows;
      setDragPreview({ kind: "add-row", previewRows });
      setDocumentCursor(editorDocument, "ns-resize");
    };

    const handlePointerUp = () => {
      const dragState = dragStateRef.current;
      if (!dragState || dragState.kind === "resize-table") return;

      if (dragState.kind === "row" && dragState.originIndex !== dragState.targetIndex) {
        const tableInfo = findTableInfo(editor, dragState.anchorPos);
        moveTableRow({
          from: dragState.originIndex,
          to: dragState.targetIndex,
          pos: dragState.anchorPos,
          select: true,
        })(editor.state, (transaction) => {
          const nextTable = tableInfo ? transaction.doc.nodeAt(tableInfo.pos) : null;
          if (tableInfo && nextTable?.type.name === "table") {
            const rewrittenTable = rewriteTableNodeFormulaReferencesForMove(
              nextTable,
              "row",
              dragState.originIndex,
              dragState.targetIndex,
            );
            if (rewrittenTable !== nextTable) {
              transaction.replaceWith(tableInfo.pos, tableInfo.pos + nextTable.nodeSize, rewrittenTable);
            }
          }
          editor.view.dispatch(transaction);
        });
        scheduleSyncFromSelection();
      }

      if (dragState.kind === "column" && dragState.originIndex !== dragState.targetIndex) {
        const tableInfo = findTableInfo(editor, dragState.anchorPos);
        const responsiveRatios = tableInfo && normalizeTableWidthMode(tableInfo.node.attrs.widthMode) === "responsive"
          ? moveResponsiveColumnRatio(
              getTableColumnRatios(tableInfo.node),
              dragState.originIndex,
              dragState.targetIndex,
            )
          : null;
        moveTableColumn({
          from: dragState.originIndex,
          to: dragState.targetIndex,
          pos: dragState.anchorPos,
          select: true,
        })(editor.state, (transaction) => {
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
          const nextTable = tableInfo ? transaction.doc.nodeAt(tableInfo.pos) : null;
          if (tableInfo && nextTable?.type.name === "table") {
            const rewrittenTable = rewriteTableNodeFormulaReferencesForMove(
              nextTable,
              "column",
              dragState.originIndex,
              dragState.targetIndex,
            );
            if (rewrittenTable !== nextTable) {
              transaction.replaceWith(tableInfo.pos, tableInfo.pos + nextTable.nodeSize, rewrittenTable);
            }
          }
          editor.view.dispatch(transaction);
        });
        scheduleSyncFromSelection();
      }

      if (dragState.kind === "add-row") {
        expandTableBy(dragState.previewRows, 0);
      }

      if (dragState.kind === "add-column") {
        expandTableBy(0, dragState.previewCols);
      }

      clearDrag();
    };

    const unsubscribePointerMove = subscribeSharedGlobalEvent(
      editorWindow,
      "pointermove",
      handlePointerMove as EventListener,
      { passive: false },
    );
    const unsubscribePointerUp = subscribeSharedGlobalEvent(editorWindow, "pointerup", handlePointerUp);
    const unsubscribePointerCancel = subscribeSharedGlobalEvent(editorWindow, "pointercancel", clearDrag);
    const unsubscribeBlur = subscribeSharedGlobalEvent(editorWindow, "blur", clearDrag);

    return () => {
      unsubscribePointerMove();
      unsubscribePointerUp();
      unsubscribePointerCancel();
      unsubscribeBlur();
    };
  }, [clearDrag, containerRef, editor, editorDocument, editorWindow, expandTableBy, scheduleSyncFromSelection]);

  React.useEffect(() => {
    if (!editorWindow) return;
    const handlePointerMove = (event: PointerEvent) => {
      const dragState = dragStateRef.current;
      if (!dragState || dragState.kind !== "resize-table" || event.pointerId !== dragState.pointerId) return;

      dragState.pendingDimensions = resolveTableResizeDimensions({
        deltaX: event.clientX - dragState.startX,
        deltaY: event.clientY - dragState.startY,
        lockAxis: event.ctrlKey && !event.shiftKey,
        preserveRatio: event.ctrlKey && event.shiftKey,
        edge: dragState.edge,
        snapshot: dragState.snapshot,
      });

      if (tableResizePreviewFrameRef.current === null) {
        if (!editorWindow) return;
        tableResizePreviewFrameRef.current = editorWindow.requestAnimationFrame(() => {
          tableResizePreviewFrameRef.current = null;
          const currentDragState = dragStateRef.current;
          if (!currentDragState || currentDragState.kind !== "resize-table") return;
          updateTableResizePreview(currentDragState.pendingDimensions);
        });
      }

      setDocumentCursor(editorDocument, dragState.edge === "both" ? "nwse-resize" : "ew-resize");
      if (event.cancelable) event.preventDefault();
    };

    const finishTableResize = (event: PointerEvent, commit: boolean) => {
      const dragState = dragStateRef.current;
      if (!dragState || dragState.kind !== "resize-table" || event.pointerId !== dragState.pointerId) return;

      if (tableResizePreviewFrameRef.current !== null) {
        editorWindow?.cancelAnimationFrame(tableResizePreviewFrameRef.current);
        tableResizePreviewFrameRef.current = null;
      }
      updateTableResizePreview(dragState.pendingDimensions);

      if (commit && applyTableSize(
        editor,
        dragState.snapshot,
        dragState.pendingDimensions,
        { widthMode: dragState.snapshot.widthMode },
      )) {
        scheduleSyncFromSelection();
      }
      clearDrag();
    };

    const handlePointerUp = (event: PointerEvent) => finishTableResize(event, true);
    const handlePointerCancel = (event: PointerEvent) => finishTableResize(event, false);

    const unsubscribePointerMove = subscribeSharedGlobalEvent(
      editorWindow,
      "pointermove",
      handlePointerMove as EventListener,
      { passive: false },
    );
    const unsubscribePointerUp = subscribeSharedGlobalEvent(
      editorWindow,
      "pointerup",
      handlePointerUp as EventListener,
    );
    const unsubscribePointerCancel = subscribeSharedGlobalEvent(
      editorWindow,
      "pointercancel",
      handlePointerCancel as EventListener,
    );

    return () => {
      unsubscribePointerMove();
      unsubscribePointerUp();
      unsubscribePointerCancel();
      if (tableResizePreviewFrameRef.current !== null) {
        editorWindow?.cancelAnimationFrame(tableResizePreviewFrameRef.current);
        tableResizePreviewFrameRef.current = null;
      }
    };
  }, [clearDrag, editor, editorDocument, editorWindow, scheduleSyncFromSelection, updateTableResizePreview]);

  const openCellInspector = React.useCallback(() => {
    const cellPos = layoutRef.current?.cellPos;
    if (!showCellInspector || cellPos == null) return;

    const didSelect = editor.commands.setCellSelection({
      anchorCell: cellPos,
      headCell: cellPos,
    });
    if (!didSelect) return;

    editorWindow?.requestAnimationFrame(() => {
      if (!editor.isDestroyed) editor.view.focus();
    });
  }, [editor, editorWindow, showCellInspector]);

  const menuItems = React.useMemo(() => {
    if (!layout) return [];

    return [
      ...(showCellInspector
        ? [{
            label: t("tableMenu.cellFormatting"),
            icon: Paintbrush,
            onClick: openCellInspector,
          }]
        : []),
      {
        label: t("tableMenu.fitToEditorWidth"),
        icon: Minimize2,
        onClick: fitTableToEditorWidth,
      },
      {
        label: t("tableMenu.alignLeft"),
        icon: AlignLeft,
        onClick: () => applyTableAlignment(editor, "left", layout.cellPos),
      },
      {
        label: t("tableMenu.alignCenter"),
        icon: AlignCenter,
        onClick: () => applyTableAlignment(editor, "center", layout.cellPos),
      },
      {
        label: t("tableMenu.alignRight"),
        icon: AlignRight,
        onClick: () => applyTableAlignment(editor, "right", layout.cellPos),
      },
      {
        label: t("tableMenu.distributeColumns"),
        icon: Columns,
        onClick: () => distributeTableColumnsEqually(editor, layout.cellPos),
      },
      {
        label: t("tableMenu.distributeRows"),
        icon: Rows,
        onClick: () => distributeTableRowsEqually(editor, layout.cellPos),
      },
      {
        label: t("tableMenu.distributeBoth"),
        icon: Grid,
        onClick: () => distributeTableRowsAndColumnsEqually(editor, layout.cellPos),
      },
      {
        label: t("tableMenu.addColumnBefore"),
        icon: ArrowLeft,
        onClick: () => runAtActiveCell((chain) => chain.addColumnBefore()),
      },
      {
        label: t("tableMenu.addColumnAfter"),
        icon: ArrowRight,
        onClick: () => runAtActiveCell((chain) => chain.addColumnAfter()),
      },
      {
        label: t("tableMenu.addRowBefore"),
        icon: ArrowUp,
        onClick: () => runAtActiveCell((chain) => chain.addRowBefore()),
      },
      {
        label: t("tableMenu.addRowAfter"),
        icon: ArrowDown,
        onClick: () => runAtActiveCell((chain) => chain.addRowAfter()),
      },
      {
        label: t("tableMenu.toggleHeaderRow"),
        icon: TableIcon,
        onClick: () => runAtActiveCell((chain) => chain.toggleHeaderRow()),
      },
      {
        label: t("tableMenu.toggleHeaderColumn"),
        icon: TableIcon,
        onClick: () => runAtActiveCell((chain) => chain.toggleHeaderColumn()),
      },
      {
        label: t("tableMenu.deleteColumn"),
        icon: Trash2,
        onClick: () => runAtActiveCell((chain) => chain.deleteColumn()),
        destructive: true,
      },
      {
        label: t("tableMenu.deleteRow"),
        icon: Trash2,
        onClick: () => runAtActiveCell((chain) => chain.deleteRow()),
        destructive: true,
      },
      {
        label: t("tableMenu.deleteTable"),
        icon: Trash2,
        onClick: () => runAtActiveCell((chain) => chain.deleteTable()),
        destructive: true,
      },
    ];
  }, [editor, fitTableToEditorWidth, layout, openCellInspector, runAtActiveCell, showCellInspector, t]);

  const getRowHandleMenuItems = React.useCallback((rowHandle: TableAxisHandle) => ([
    {
      label: t("tableMenu.moveRowUp"),
      icon: ArrowUp,
      disabled: rowHandle.index === 0,
      onClick: () => moveRowWithKeyboard(rowHandle, -1),
    },
    {
      label: t("tableMenu.moveRowDown"),
      icon: ArrowDown,
      disabled: rowHandle.index === (layoutRef.current?.rowHandles.length ?? 1) - 1,
      onClick: () => moveRowWithKeyboard(rowHandle, 1),
    },
    {
      label: t("tableMenu.addRowBefore"),
      icon: ArrowUp,
      onClick: () => runAtCellPos(rowHandle.cellPos, (chain) => chain.addRowBefore()),
    },
    {
      label: t("tableMenu.addRowAfter"),
      icon: ArrowDown,
      onClick: () => runAtCellPos(rowHandle.cellPos, (chain) => chain.addRowAfter()),
    },
    {
      label: t("tableMenu.distributeRows"),
      icon: Rows,
      onClick: () => distributeTableRowsEqually(editor, rowHandle.cellPos),
    },
    {
      label: t("tableMenu.clearRowContents"),
      icon: TableIcon,
      onClick: () => clearRowAt(rowHandle.index, rowHandle.cellPos),
    },
    {
      label: t("tableMenu.duplicateRow"),
      icon: Copy,
      onClick: () => duplicateRowAt(rowHandle.index, rowHandle.cellPos),
    },
    {
      label: t("tableMenu.deleteRow"),
      icon: Trash2,
      onClick: () => runAtCellPos(rowHandle.cellPos, (chain) => chain.deleteRow()),
      destructive: true,
    },
  ]), [clearRowAt, duplicateRowAt, editor, moveRowWithKeyboard, runAtCellPos, t]);

  const getColumnHandleMenuItems = React.useCallback((columnHandle: TableAxisHandle) => ([
    {
      label: t("tableMenu.moveColumnLeft"),
      icon: ArrowLeft,
      disabled: columnHandle.index === 0,
      onClick: () => moveColumnWithKeyboard(columnHandle, -1),
    },
    {
      label: t("tableMenu.moveColumnRight"),
      icon: ArrowRight,
      disabled: columnHandle.index === (layoutRef.current?.columnHandles.length ?? 1) - 1,
      onClick: () => moveColumnWithKeyboard(columnHandle, 1),
    },
    {
      label: t("tableMenu.addColumnBefore"),
      icon: ArrowLeft,
      onClick: () => runAtCellPos(columnHandle.cellPos, (chain) => chain.addColumnBefore()),
    },
    {
      label: t("tableMenu.addColumnAfter"),
      icon: ArrowRight,
      onClick: () => runAtCellPos(columnHandle.cellPos, (chain) => chain.addColumnAfter()),
    },
    {
      label: t("tableMenu.sortColumnAsc"),
      icon: ArrowDownAZ,
      onClick: () => sortTableRowOrder(editor, columnHandle.cellPos, columnHandle.index, "asc"),
    },
    {
      label: t("tableMenu.sortColumnDesc"),
      icon: ArrowUpZA,
      onClick: () => sortTableRowOrder(editor, columnHandle.cellPos, columnHandle.index, "desc"),
    },
    {
      label: t("tableMenu.distributeColumns"),
      icon: Columns,
      onClick: () => distributeTableColumnsEqually(editor, columnHandle.cellPos),
    },
    {
      label: t("tableMenu.clearColumnContents"),
      icon: TableIcon,
      onClick: () => clearColumnAt(columnHandle.index, columnHandle.cellPos),
    },
    {
      label: t("tableMenu.duplicateColumn"),
      icon: Copy,
      onClick: () => duplicateColumnAt(columnHandle.index, columnHandle.cellPos),
    },
    {
      label: t("tableMenu.deleteColumn"),
      icon: Trash2,
      onClick: () => runAtCellPos(columnHandle.cellPos, (chain) => chain.deleteColumn()),
      destructive: true,
    },
  ]), [clearColumnAt, duplicateColumnAt, editor, moveColumnWithKeyboard, runAtCellPos, t]);

const TableAxisColorMenu: React.FC<{
  editor: Editor;
  type: "row" | "column";
  cellPos: number | null | undefined;
  index: number;
  onClose: () => void;
}> = ({ editor, type, cellPos, index, onClose }) => {
  const t = useSmartTranslations("UEditor");
  const { textColors, highlightColors } = useEditorColors();
  const [activeTab, setActiveTab] = React.useState<"cellBg" | "text" | "highlight">("cellBg");

  const currentCellBg =
    (type === "row"
      ? getTableRowBackgroundColor(editor, cellPos, index)
      : getTableColumnBackgroundColor(editor, cellPos, index)) || "";

  const currentText =
    (type === "row"
      ? getTableRowTextColor(editor, cellPos, index)
      : getTableColumnTextColor(editor, cellPos, index)) || "inherit";

  const currentHighlight =
    (type === "row"
      ? getTableRowHighlightColor(editor, cellPos, index)
      : getTableColumnHighlightColor(editor, cellPos, index)) || "";

  const handleSelect = (color: string) => {
    if (activeTab === "cellBg") {
      if (type === "row") setTableRowBackgroundColor(editor, cellPos, index, color || null);
      else setTableColumnBackgroundColor(editor, cellPos, index, color || null);
    } else if (activeTab === "text") {
      if (type === "row") setTableRowTextColor(editor, cellPos, index, color || null);
      else setTableColumnTextColor(editor, cellPos, index, color || null);
    } else {
      if (type === "row") setTableRowHighlightColor(editor, cellPos, index, color || null);
      else setTableColumnHighlightColor(editor, cellPos, index, color || null);
    }
    onClose();
  };

  const handleCustomSelect = (color: string) => {
    if (activeTab === "cellBg") {
      if (type === "row") setTableRowBackgroundColor(editor, cellPos, index, color || null);
      else setTableColumnBackgroundColor(editor, cellPos, index, color || null);
    } else if (activeTab === "text") {
      if (type === "row") setTableRowTextColor(editor, cellPos, index, color || null);
      else setTableColumnTextColor(editor, cellPos, index, color || null);
    } else {
      if (type === "row") setTableRowHighlightColor(editor, cellPos, index, color || null);
      else setTableColumnHighlightColor(editor, cellPos, index, color || null);
    }
  };

  const colors = activeTab === "text" ? textColors : highlightColors;
  const currentColor = activeTab === "cellBg" ? currentCellBg : activeTab === "text" ? currentText : currentHighlight;
  const paletteLabel = activeTab === "cellBg"
    ? t("tableMenu.cellBackground")
    : activeTab === "text"
      ? t("colors.textColor")
      : (t("colors.textBackground") || t("colors.highlight"));

  return (
    <div className="w-56 p-2" data-ueditor-keep-open>
      <div className="flex items-center p-0.5 mb-2 bg-muted/60 rounded-lg gap-0.5 border border-border/40" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "cellBg"}
          onClick={() => setActiveTab("cellBg")}
          onMouseDown={(e) => e.preventDefault()}
          title={t("tableMenu.cellBackground")}
          className={cn(
            "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 text-xs font-medium rounded-md transition-colors cursor-pointer select-none outline-none focus:outline-none",
            activeTab === "cellBg"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-background/40",
          )}
        >
          <CellBgColorIcon color={currentCellBg} />
          <span className="truncate text-[11px]">{t("tableMenu.cellBackgroundShort") || "Nền ô"}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "text"}
          onClick={() => setActiveTab("text")}
          onMouseDown={(e) => e.preventDefault()}
          title={t("colors.textColor")}
          className={cn(
            "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 text-xs font-medium rounded-md transition-colors cursor-pointer select-none outline-none focus:outline-none",
            activeTab === "text"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-background/40",
          )}
        >
          <TextColorIcon color={currentText} />
          <span className="truncate text-[11px]">{t("colors.textColorShort") || "Màu chữ"}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "highlight"}
          onClick={() => setActiveTab("highlight")}
          onMouseDown={(e) => e.preventDefault()}
          title={t("colors.textBackground") || t("colors.highlight")}
          className={cn(
            "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 text-xs font-medium rounded-md transition-colors cursor-pointer select-none outline-none focus:outline-none",
            activeTab === "highlight"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-background/40",
          )}
        >
          <HighlightColorIcon color={currentHighlight} />
          <span className="truncate text-[11px]">{t("colors.textBackgroundShort") || "Nền chữ"}</span>
        </button>
      </div>

      <EditorColorPalette
        colors={colors}
        currentColor={currentColor}
        onSelect={handleSelect}
        onCustomColorSelect={handleCustomSelect}
        label={paletteLabel}
        className="w-full p-0"
      />
    </div>
  );
};

  const renderRowMenu = React.useCallback((rowHandle: TableAxisHandle) => {
    const totalRows = layoutRef.current?.rowHandles.length ?? 1;
    return (
      <>
        <DropdownMenuItem
          label={t("tableMenu.moveRowUp")}
          icon={ArrowUp}
          disabled={rowHandle.index === 0}
          onClick={() => moveRowWithKeyboard(rowHandle, -1)}
        />
        <DropdownMenuItem
          label={t("tableMenu.moveRowDown")}
          icon={ArrowDown}
          disabled={rowHandle.index === totalRows - 1}
          onClick={() => moveRowWithKeyboard(rowHandle, 1)}
        />
        <DropdownMenuItem
          label={t("tableMenu.addRowBefore")}
          icon={ArrowUp}
          onClick={() => runAtCellPos(rowHandle.cellPos, (chain) => chain.addRowBefore())}
        />
        <DropdownMenuItem
          label={t("tableMenu.addRowAfter")}
          icon={ArrowDown}
          onClick={() => runAtCellPos(rowHandle.cellPos, (chain) => chain.addRowAfter())}
        />

        <DropdownMenuSeparator />

        <DropdownMenuSub label={t("tableMenu.color")} icon={Palette}>
          <TableAxisColorMenu
            editor={editor}
            type="row"
            cellPos={rowHandle.cellPos}
            index={rowHandle.index}
            onClose={() => setOpenMenuKey(null)}
          />
        </DropdownMenuSub>

        <DropdownMenuSub label={t("tableMenu.alignment")} icon={AlignLeft}>
          <DropdownMenuItem
            label={t("tableMenu.alignCellLeft")}
            icon={AlignLeft}
            onClick={() => setTableRowAlignment(editor, rowHandle.cellPos, rowHandle.index, "left")}
          />
          <DropdownMenuItem
            label={t("tableMenu.alignCellCenter")}
            icon={AlignCenter}
            onClick={() => setTableRowAlignment(editor, rowHandle.cellPos, rowHandle.index, "center")}
          />
          <DropdownMenuItem
            label={t("tableMenu.alignCellRight")}
            icon={AlignRight}
            onClick={() => setTableRowAlignment(editor, rowHandle.cellPos, rowHandle.index, "right")}
          />
        </DropdownMenuSub>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          label={t("tableMenu.distributeRows")}
          icon={Rows}
          onClick={() => distributeTableRowsEqually(editor, rowHandle.cellPos)}
        />
        <DropdownMenuItem
          label={t("tableMenu.clearRowContents")}
          icon={TableIcon}
          onClick={() => clearRowAt(rowHandle.index, rowHandle.cellPos)}
        />
        <DropdownMenuItem
          label={t("tableMenu.duplicateRow")}
          icon={Copy}
          onClick={() => duplicateRowAt(rowHandle.index, rowHandle.cellPos)}
        />

        <DropdownMenuSeparator />

        <DropdownMenuItem
          label={t("tableMenu.deleteRow")}
          icon={Trash2}
          destructive
          onClick={() => runAtCellPos(rowHandle.cellPos, (chain) => chain.deleteRow())}
        />
      </>
    );
  }, [clearRowAt, duplicateRowAt, editor, moveRowWithKeyboard, runAtCellPos, t]);

  const renderColumnMenu = React.useCallback((columnHandle: TableAxisHandle) => {
    const totalCols = layoutRef.current?.columnHandles.length ?? 1;
    return (
      <>
        <DropdownMenuItem
          label={t("tableMenu.moveColumnLeft")}
          icon={ArrowLeft}
          disabled={columnHandle.index === 0}
          onClick={() => moveColumnWithKeyboard(columnHandle, -1)}
        />
        <DropdownMenuItem
          label={t("tableMenu.moveColumnRight")}
          icon={ArrowRight}
          disabled={columnHandle.index === totalCols - 1}
          onClick={() => moveColumnWithKeyboard(columnHandle, 1)}
        />
        <DropdownMenuItem
          label={t("tableMenu.addColumnBefore")}
          icon={ArrowLeft}
          onClick={() => runAtCellPos(columnHandle.cellPos, (chain) => chain.addColumnBefore())}
        />
        <DropdownMenuItem
          label={t("tableMenu.addColumnAfter")}
          icon={ArrowRight}
          onClick={() => runAtCellPos(columnHandle.cellPos, (chain) => chain.addColumnAfter())}
        />

        <DropdownMenuSeparator />

        <DropdownMenuItem
          label={t("tableMenu.sortColumnAsc")}
          icon={ArrowDownAZ}
          onClick={() => sortTableRowOrder(editor, columnHandle.cellPos, columnHandle.index, "asc")}
        />
        <DropdownMenuItem
          label={t("tableMenu.sortColumnDesc")}
          icon={ArrowUpZA}
          onClick={() => sortTableRowOrder(editor, columnHandle.cellPos, columnHandle.index, "desc")}
        />

        <DropdownMenuSeparator />

        <DropdownMenuSub label={t("tableMenu.color")} icon={Palette}>
          <TableAxisColorMenu
            editor={editor}
            type="column"
            cellPos={columnHandle.cellPos}
            index={columnHandle.index}
            onClose={() => setOpenMenuKey(null)}
          />
        </DropdownMenuSub>

        <DropdownMenuSub label={t("tableMenu.alignment")} icon={AlignLeft}>
          <DropdownMenuItem
            label={t("tableMenu.alignCellLeft")}
            icon={AlignLeft}
            onClick={() => setTableColumnAlignment(editor, columnHandle.cellPos, columnHandle.index, "left")}
          />
          <DropdownMenuItem
            label={t("tableMenu.alignCellCenter")}
            icon={AlignCenter}
            onClick={() => setTableColumnAlignment(editor, columnHandle.cellPos, columnHandle.index, "center")}
          />
          <DropdownMenuItem
            label={t("tableMenu.alignCellRight")}
            icon={AlignRight}
            onClick={() => setTableColumnAlignment(editor, columnHandle.cellPos, columnHandle.index, "right")}
          />
        </DropdownMenuSub>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          label={t("tableMenu.distributeColumns")}
          icon={Columns}
          onClick={() => distributeTableColumnsEqually(editor, columnHandle.cellPos)}
        />
        <DropdownMenuItem
          label={t("tableMenu.clearColumnContents")}
          icon={TableIcon}
          onClick={() => clearColumnAt(columnHandle.index, columnHandle.cellPos)}
        />
        <DropdownMenuItem
          label={t("tableMenu.duplicateColumn")}
          icon={Copy}
          onClick={() => duplicateColumnAt(columnHandle.index, columnHandle.cellPos)}
        />

        <DropdownMenuSeparator />

        <DropdownMenuItem
          label={t("tableMenu.deleteColumn")}
          icon={Trash2}
          destructive
          onClick={() => runAtCellPos(columnHandle.cellPos, (chain) => chain.deleteColumn())}
        />
      </>
    );
  }, [clearColumnAt, duplicateColumnAt, editor, moveColumnWithKeyboard, runAtCellPos, t]);

  if (!layout) {
    return null;
  }

  const menuTop = Math.max(8, layout.tableTop - TABLE_MENU_TOP_OFFSET);
  const menuLeft = Math.max(8, layout.tableLeft);
  // Visually center the axis handles on the table border. Hover hit testing
  // remains restricted to the outside half so the inside half cannot compete
  // with text selection.
  const rowHandleLeft = layout.tableLeft - AXIS_HANDLE_RADIUS;
  const columnHandleTop = layout.tableTop - AXIS_HANDLE_RADIUS;

  return (
    <>
      <TableRowHandles
        activeRowIndex={layout.activeRowIndex}
        controlsVisible={controlsVisible}
        getMenuItems={getRowHandleMenuItems}
        renderMenu={renderRowMenu}
        hoverRowHandleIndex={hoverState.rowHandleIndex}
        onOpenMenuChange={(menuKey, open) => {
          setOpenMenuKey((prev) => (open ? menuKey as OpenMenuKey : prev === menuKey ? null : prev));
        }}
        onMove={moveRowWithKeyboard}
        onStartDrag={startRowDrag}
        openMenuKey={openMenuKey}
        rowDragLabel={t("tableMenu.dragRow")}
        rowHandleLeft={rowHandleLeft}
        rowHandles={layout.rowHandles}
      />

      <TableColumnHandles
        activeColumnIndex={layout.activeColumnIndex}
        columnDragLabel={t("tableMenu.dragColumn")}
        columnHandleTop={columnHandleTop}
        columnHandles={layout.columnHandles}
        controlsVisible={controlsVisible}
        getMenuItems={getColumnHandleMenuItems}
        renderMenu={renderColumnMenu}
        hoverColumnHandleIndex={hoverState.columnHandleIndex}
        onOpenMenuChange={(menuKey, open) => {
          setOpenMenuKey((prev) => (open ? menuKey as OpenMenuKey : prev === menuKey ? null : prev));
        }}
        onMove={moveColumnWithKeyboard}
        onStartDrag={startColumnDrag}
        openMenuKey={openMenuKey}
      />

      <TableControlMenu
        controlsVisible={controlsVisible}
        isOpen={tableMenuOpen}
        items={menuItems}
        label={t("tableMenu.openControls")}
        left={menuLeft}
        menuVisible={hoverState.menuVisible}
        onOpenChange={(open) => {
          setOpenMenuKey((prev) => (open ? "table" : prev === "table" ? null : prev));
        }}
        top={menuTop}
      />

      {dragPreview === null && (
        <TableResizeHandles
          active={tableResizeActive}
          ctrlHint={t("tableMenu.resizeCtrlHint")}
          frameRef={tableResizeFrameRef}
          layout={layout}
          onFitWidth={fitTableToEditorWidth}
          onKeyboardResize={resizeTableWithKeyboard}
          onStartResize={startTableResize}
          resizeBothLabel={t("tableMenu.resizeBoth")}
        />
      )}

      <TableAddRails
        addColumnVisible={hoverState.addColumnVisible}
        addRowVisible={hoverState.addRowVisible}
        canExpandTable={canExpandTable}
        controlsVisible={controlsVisible}
        layout={layout}
        onStartAddColumn={startAddColumnDrag}
        onStartAddRow={startAddRowDrag}
        onAddColumn={() => expandTableBy(0, 1)}
        onAddRow={() => expandTableBy(1, 0)}
        quickAddColumnLabel={t("tableMenu.quickAddColumnAfter")}
        quickAddRowLabel={t("tableMenu.quickAddRowAfter")}
      />

      <TableDragPreview
        columnDragLabel={t("tableMenu.dragColumn")}
        dragPreview={dragPreview}
        layout={layout}
        rowDragLabel={t("tableMenu.dragRow")}
      />
    </>
  );
}

export default TableControls;
