"use client";

import React, { useRef } from "react";
import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  findTableRowNodeInfo,
  isRowResizeHotspot,
  isRowResizingGlobal,
  MIN_TABLE_ROW_HEIGHT,
} from "./table-dom-utils";

type RowGuideHandler = (
  table: HTMLTableElement,
  row: HTMLTableRowElement,
  cell: HTMLTableCellElement,
  previewHeight?: number,
) => void;

type UseTableRowResizeOptions = {
  editor: Editor | null;
  setHoveredTableCell: (cell: HTMLElement | null) => void;
  clearHoveredTableCell: () => void;
  showRowGuide: RowGuideHandler;
  clearAllTableResizeHover: () => void;
  scheduleTableLayoutSync: () => void;
};

type RowResizeState = {
  rowElement: HTMLTableRowElement;
  tableElement: HTMLTableElement;
  cellElement: HTMLTableCellElement;
  cellIndex: number;
  rowPos: number;
  rowNode: ProseMirrorNode;
  startY: number;
  startHeight: number;
  previewHeight: number;
  pendingHeight: number;
};

function setRowResizeBodyState(ownerDocument: Document, active: boolean) {
  ownerDocument.body.style.userSelect = active ? "none" : "";
  ownerDocument.body.style.cursor = active ? "row-resize" : "";
}

export function useTableRowResize({
  editor,
  setHoveredTableCell,
  clearHoveredTableCell,
  showRowGuide,
  clearAllTableResizeHover,
  scheduleTableLayoutSync,
}: UseTableRowResizeOptions) {
  const stateRef = useRef<RowResizeState | null>(null);

  const syncActiveGuide = React.useCallback(() => {
    const state = stateRef.current;
    if (!state) return false;

    setHoveredTableCell(state.cellElement);
    showRowGuide(state.tableElement, state.rowElement, state.cellElement, state.pendingHeight);
    return true;
  }, [setHoveredTableCell, showRowGuide]);

  const isResizing = React.useCallback(() => stateRef.current !== null, []);

  const beginResize = React.useCallback((
    event: MouseEvent,
    table: HTMLTableElement,
    row: HTMLTableRowElement,
    cell: HTMLTableCellElement,
  ) => {
    if (!editor || !isRowResizeHotspot(cell, event.clientX, event.clientY)) {
      return false;
    }

    setHoveredTableCell(cell);
    const rowInfo = findTableRowNodeInfo(editor.view, row);
    if (!rowInfo) return false;

    const startHeight = row.getBoundingClientRect().height;
    stateRef.current = {
      rowElement: row,
      tableElement: table,
      cellElement: cell,
      cellIndex: cell.cellIndex,
      rowPos: rowInfo.pos,
      rowNode: rowInfo.node,
      startY: event.clientY,
      startHeight,
      previewHeight: startHeight,
      pendingHeight: startHeight,
    };

    showRowGuide(table, row, cell, startHeight);
    isRowResizingGlobal.active = true;
    const editorDocument = editor.view.dom.ownerDocument;
    editorDocument.defaultView?.getSelection()?.removeAllRanges();
    setRowResizeBodyState(editorDocument, true);
    event.preventDefault();
    event.stopPropagation();
    return true;
  }, [editor, setHoveredTableCell, showRowGuide]);

  const handlePointerMove = React.useCallback((event: MouseEvent | PointerEvent) => {
    const state = stateRef.current;
    if (!state) return;

    const nextHeight = Math.max(
      MIN_TABLE_ROW_HEIGHT,
      Math.round(state.startHeight + (event.clientY - state.startY)),
    );

    if (nextHeight === state.pendingHeight) {
      setRowResizeBodyState(state.rowElement.ownerDocument, true);
      showRowGuide(state.tableElement, state.rowElement, state.cellElement, state.pendingHeight);
      return;
    }

    state.pendingHeight = nextHeight;
    state.previewHeight = nextHeight;
    setRowResizeBodyState(state.rowElement.ownerDocument, true);
    showRowGuide(state.tableElement, state.rowElement, state.cellElement, nextHeight);
  }, [showRowGuide]);

  const handlePointerUp = React.useCallback((event: MouseEvent | PointerEvent) => {
    if (!editor) return;
    const state = stateRef.current;
    if (!state) return;

    const nextHeight = Math.max(
      MIN_TABLE_ROW_HEIGHT,
      Math.round(state.startHeight + (event.clientY - state.startY)),
    );

    state.pendingHeight = nextHeight;

    const rowNode = editor.view.state.doc.nodeAt(state.rowPos) ?? state.rowNode;
    if (rowNode.attrs.rowHeight !== nextHeight) {
      const tr = editor.view.state.tr;
      tr.setNodeMarkup(state.rowPos, undefined, {
        ...rowNode.attrs,
        rowHeight: nextHeight,
      });
      editor.view.dispatch(tr);
    }

    stateRef.current = null;
    isRowResizingGlobal.active = false;
    setRowResizeBodyState(state.rowElement.ownerDocument, false);
    clearHoveredTableCell();
    clearAllTableResizeHover();
    scheduleTableLayoutSync();
  }, [clearAllTableResizeHover, clearHoveredTableCell, editor, scheduleTableLayoutSync]);

  const cancelResize = React.useCallback(() => {
    const state = stateRef.current;
    if (!state) return;

    stateRef.current = null;
    isRowResizingGlobal.active = false;
    setRowResizeBodyState(state.rowElement.ownerDocument, false);
    clearHoveredTableCell();
    clearAllTableResizeHover();
    scheduleTableLayoutSync();
  }, [clearAllTableResizeHover, clearHoveredTableCell, scheduleTableLayoutSync]);

  const cleanup = React.useCallback(() => {
    const editorDocument = stateRef.current?.rowElement.ownerDocument ?? editor?.view.dom.ownerDocument;
    stateRef.current = null;
    isRowResizingGlobal.active = false;
    if (editorDocument) {
      setRowResizeBodyState(editorDocument, false);
    }
  }, [editor]);

  return {
    beginResize,
    cancelResize,
    cleanup,
    handlePointerMove,
    handlePointerUp,
    isResizing,
    syncActiveGuide,
  };
}
