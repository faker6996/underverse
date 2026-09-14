"use client";

import React, { useEffect, useRef } from "react";
import type { Editor } from "@tiptap/core";
import {
  COLUMN_RESIZE_LINE_THICKNESS,
  getRelativeBoundaryMetrics,
  getRelativeCellMetrics,
  getRelativeSelectedCellsMetrics,
  getSelectionTableCell,
  isColumnResizeHotspot,
  isRowResizeHotspot,
  resolveColumnResizeTarget,
  resolveEventElement,
  resolveRowResizeTarget,
  ROW_RESIZE_LINE_THICKNESS,
  UEDITOR_TABLE_LAYOUT_CHANGE_EVENT,
  isCrossRealmElement,
  isCrossRealmHTMLElement,
  isCrossRealmTable,
  isCrossRealmTableCell,
  isCrossRealmTableRow,
} from "./table-dom-utils";
import { useTableRowResize } from "./use-table-row-resize";
import { subscribeSharedGlobalEvent } from "./shared-global-listeners";

export function useUEditorTableInteractions(editor: Editor | null, editable = true) {
  const editorContentRef = useRef<HTMLDivElement | null>(null);
  const tableColumnGuideRef = useRef<HTMLSpanElement | null>(null);
  const tableRowGuideRef = useRef<HTMLSpanElement | null>(null);
  const activeTableCellHighlightRef = useRef<HTMLSpanElement | null>(null);
  const hoveredTableCellRef = useRef<HTMLElement | null>(null);
  const activeTableCellRef = useRef<HTMLElement | null>(null);
  const suppressActiveCellHighlightRef = useRef(false);
  const tableLayoutSyncFrameRef = useRef<number | null>(null);

  const getProseMirrorElement = React.useCallback(() => {
    return editorContentRef.current?.querySelector(".ProseMirror") as HTMLElement | null;
  }, []);

  const setEditorResizeCursor = React.useCallback((cursor: string) => {
    const proseMirror = getProseMirrorElement();
    if (proseMirror) {
      proseMirror.style.cursor = cursor;
    }
  }, [getProseMirrorElement]);

  const hideColumnGuide = React.useCallback(() => {
    editorContentRef.current?.classList.remove("resize-cursor");
    getProseMirrorElement()?.classList.remove("resize-cursor");
    const guide = tableColumnGuideRef.current;
    if (guide) {
      guide.style.opacity = "0";
    }
  }, [getProseMirrorElement]);

  const hideRowGuide = React.useCallback(() => {
    editorContentRef.current?.classList.remove("resize-row-cursor");
    getProseMirrorElement()?.classList.remove("resize-row-cursor");
    const guide = tableRowGuideRef.current;
    if (guide) {
      guide.style.opacity = "0";
    }
  }, [getProseMirrorElement]);

  const hotspotTimerRef = useRef<number | null>(null);
  const activeHotspotKeyRef = useRef<string | null>(null);

  const clearHotspotTimer = React.useCallback(() => {
    if (hotspotTimerRef.current !== null) {
      const realm = editorContentRef.current?.ownerDocument.defaultView;
      realm?.clearTimeout(hotspotTimerRef.current);
      hotspotTimerRef.current = null;
    }
  }, []);

  const clearAllTableResizeHover = React.useCallback(() => {
    clearHotspotTimer();
    activeHotspotKeyRef.current = null;
    setEditorResizeCursor("");
    hideColumnGuide();
    hideRowGuide();
  }, [clearHotspotTimer, hideColumnGuide, hideRowGuide, setEditorResizeCursor]);

  const updateActiveCellHighlight = React.useCallback((cell: HTMLElement | null) => {
    const surface = editorContentRef.current;
    const highlight = activeTableCellHighlightRef.current;
    if (!highlight) return;

    if (suppressActiveCellHighlightRef.current || !surface || !cell) {
      highlight.style.display = "none";
      return;
    }

    const metrics = getRelativeSelectedCellsMetrics(surface) ?? getRelativeCellMetrics(surface, cell);
    highlight.style.display = "block";
    highlight.style.left = `${metrics.left}px`;
    highlight.style.top = `${metrics.top}px`;
    highlight.style.width = `${metrics.width}px`;
    highlight.style.height = `${metrics.height}px`;
  }, []);

  const scheduleTableLayoutSync = React.useCallback(() => {
    if (!activeTableCellRef.current || tableLayoutSyncFrameRef.current !== null) return;

    const realm = editorContentRef.current?.ownerDocument.defaultView;
    if (!realm) return;
    tableLayoutSyncFrameRef.current = realm.requestAnimationFrame(() => {
      tableLayoutSyncFrameRef.current = null;
      const activeCell = activeTableCellRef.current;
      if (!activeCell) return;

      updateActiveCellHighlight(activeCell);
      editorContentRef.current?.dispatchEvent(new realm.CustomEvent(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT));
    });
  }, [updateActiveCellHighlight]);

  const setActiveTableCell = React.useCallback((cell: HTMLElement | null) => {
    if (activeTableCellRef.current === cell) {
      updateActiveCellHighlight(cell);
      return;
    }

    activeTableCellRef.current = cell;
    updateActiveCellHighlight(activeTableCellRef.current);
  }, [updateActiveCellHighlight]);

  const clearActiveTableCell = React.useCallback(() => {
    activeTableCellRef.current = null;
    updateActiveCellHighlight(null);
  }, [updateActiveCellHighlight]);

  const setHoveredTableCell = React.useCallback((cell: HTMLElement | null) => {
    hoveredTableCellRef.current = cell;
  }, []);

  const clearHoveredTableCell = React.useCallback(() => {
    hoveredTableCellRef.current = null;
  }, []);

  const showColumnGuide = React.useCallback((table: HTMLTableElement, row: HTMLTableRowElement, cell: HTMLTableCellElement) => {
    const surface = editorContentRef.current;
    const guide = tableColumnGuideRef.current;
    if (!surface || !guide) return;

    const metrics = getRelativeBoundaryMetrics(surface, table, row, cell);
    guide.style.left = `${metrics.columnRight - COLUMN_RESIZE_LINE_THICKNESS / 2}px`;
    guide.style.top = `${metrics.top}px`;
    guide.style.width = `${COLUMN_RESIZE_LINE_THICKNESS}px`;
    guide.style.height = `${metrics.height}px`;
    guide.style.opacity = "1";
    surface.classList.add("resize-cursor");
    getProseMirrorElement()?.classList.add("resize-cursor");
    setEditorResizeCursor("col-resize");
  }, [getProseMirrorElement, setEditorResizeCursor]);

  const showRowGuide = React.useCallback((table: HTMLTableElement, row: HTMLTableRowElement, cell: HTMLTableCellElement, previewHeight?: number) => {
    const surface = editorContentRef.current;
    const guide = tableRowGuideRef.current;
    if (!surface || !guide) return;

    const metrics = getRelativeBoundaryMetrics(surface, table, row, cell);
    const rowRect = row.getBoundingClientRect();
    const previewBottom = typeof previewHeight === "number"
      ? metrics.rowBottom - rowRect.height + previewHeight
      : metrics.rowBottom;
    guide.style.left = `${metrics.left}px`;
    guide.style.top = `${previewBottom - ROW_RESIZE_LINE_THICKNESS / 2}px`;
    guide.style.width = `${metrics.width}px`;
    guide.style.height = `${ROW_RESIZE_LINE_THICKNESS}px`;
    guide.style.opacity = "1";
    surface.classList.add("resize-row-cursor");
    getProseMirrorElement()?.classList.add("resize-row-cursor");
    setEditorResizeCursor("row-resize");
  }, [getProseMirrorElement, setEditorResizeCursor]);

  const {
    beginResize,
    cancelResize,
    cleanup: cleanupRowResize,
    handlePointerMove: handleRowResizePointerMove,
    handlePointerUp: handleRowResizePointerUp,
    isResizing: isRowResizing,
    syncActiveGuide: syncActiveRowResizeGuide,
  } = useTableRowResize({
    editor,
    setHoveredTableCell,
    clearHoveredTableCell,
    showRowGuide,
    clearAllTableResizeHover,
    scheduleTableLayoutSync,
  });

  const syncActiveTableCellFromSelection = React.useCallback(() => {
    if (!editor) return;
    if (!editor.isFocused) {
      clearActiveTableCell();
      return;
    }
    setActiveTableCell(getSelectionTableCell(editor.view));
  }, [clearActiveTableCell, editor, setActiveTableCell]);

  useEffect(() => {
    if (!editor || !editable) return undefined;

    const proseMirror = editor.view.dom as HTMLElement;
    const editorDocument = editorContentRef.current?.ownerDocument ?? editor?.view.dom.ownerDocument ?? document;
    const editorWindow = editorDocument.defaultView ?? window;

    if (editor?.view && editor.view.root !== editorDocument) {
      editor.view.updateRoot();
    }
    if (!editorWindow) return undefined;
    const surface = editorContentRef.current;
    let selectionSyncFrameId = 0;
    let selectionSyncTimeoutId = 0;
    let pendingFallbackCell: HTMLElement | null = null;
    const scrollListenerOptions = { passive: true, capture: true };

    const scheduleActiveCellSync = (fallbackCell: HTMLElement | null = null) => {
      if (fallbackCell) pendingFallbackCell = fallbackCell;

      const syncActiveCell = () => {
        if (!editor.isFocused) {
          clearActiveTableCell();
          return;
        }
        setActiveTableCell(getSelectionTableCell(editor.view) ?? pendingFallbackCell);
      };

      if (selectionSyncFrameId === 0) {
        selectionSyncFrameId = editorWindow.requestAnimationFrame(() => {
          selectionSyncFrameId = 0;
          syncActiveCell();
          if (selectionSyncTimeoutId === 0) pendingFallbackCell = null;
        });
      }

      editorWindow.clearTimeout(selectionSyncTimeoutId);
      selectionSyncTimeoutId = editorWindow.setTimeout(() => {
        selectionSyncTimeoutId = 0;
        syncActiveCell();
        if (selectionSyncFrameId === 0) pendingFallbackCell = null;
      }, 0);
    };

    const handleSelectionChange = () => {
      scheduleActiveCellSync();
    };

    const handleActiveCellLayoutChange = () => {
      updateActiveCellHighlight(activeTableCellRef.current);
    };

    const handleEditorMouseMove = (event: MouseEvent) => {
      if (syncActiveRowResizeGuide()) {
        return;
      }

      if (event.buttons !== 0) {
        clearAllTableResizeHover();
        return;
      }

      const target = resolveEventElement(event.target);
      if (!isCrossRealmElement(target)) {
        clearAllTableResizeHover();
        return;
      }

      const cell = target.closest("th,td");
      if (!isCrossRealmHTMLElement(cell)) {
        clearHoveredTableCell();
        clearAllTableResizeHover();
        return;
      }

      setHoveredTableCell(cell);

      const row = cell.closest("tr");
      const table = cell.closest("table");
      if (!isCrossRealmTableRow(row) || !isCrossRealmTable(table)) {
        clearHoveredTableCell();
        clearAllTableResizeHover();
        return;
      }

      const rowTarget = resolveRowResizeTarget(cell, event.clientX, event.clientY);
      const colTarget = resolveColumnResizeTarget(cell, event.clientX, event.clientY);

      if (rowTarget) {
        const hotspotKey = `row:${rowTarget.row.rowIndex}-${rowTarget.cell.cellIndex}`;
        if (activeHotspotKeyRef.current === hotspotKey) {
          hideColumnGuide();
          showRowGuide(table, rowTarget.row, rowTarget.cell);
          return;
        }
        if (activeHotspotKeyRef.current !== hotspotKey) {
          clearHotspotTimer();
          activeHotspotKeyRef.current = hotspotKey;
          hotspotTimerRef.current = editorWindow.setTimeout(() => {
            hotspotTimerRef.current = null;
            hideColumnGuide();
            showRowGuide(table, rowTarget.row, rowTarget.cell);
          }, 100);
        }
        return;
      }

      if (colTarget) {
        const hotspotKey = `col:${colTarget.row.rowIndex}-${colTarget.cell.cellIndex}`;
        if (activeHotspotKeyRef.current === hotspotKey) {
          hideRowGuide();
          showColumnGuide(table, colTarget.row, colTarget.cell);
          return;
        }
        if (activeHotspotKeyRef.current !== hotspotKey) {
          clearHotspotTimer();
          activeHotspotKeyRef.current = hotspotKey;
          hotspotTimerRef.current = editorWindow.setTimeout(() => {
            hotspotTimerRef.current = null;
            hideRowGuide();
            showColumnGuide(table, colTarget.row, colTarget.cell);
          }, 100);
        }
        return;
      }

      clearHotspotTimer();
      activeHotspotKeyRef.current = null;
      clearAllTableResizeHover();
    };

    const handleEditorMouseLeave = () => {
      clearHoveredTableCell();
      if (!isRowResizing()) {
        clearAllTableResizeHover();
      }
    };

    const handleEditorMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;

      const target = resolveEventElement(event.target);
      if (!isCrossRealmElement(target)) {
        clearActiveTableCell();
        return;
      }

      const cell = target.closest("th,td");
      if (!isCrossRealmTableCell(cell)) {
        clearActiveTableCell();
        return;
      }

      const row = cell.closest("tr");
      const table = cell.closest("table");
      if (!isCrossRealmTableRow(row) || !isCrossRealmTable(table)) return;

      const rowTarget = resolveRowResizeTarget(cell, event.clientX, event.clientY);
      if (rowTarget) {
        event.preventDefault();
        event.stopPropagation();
        editorWindow.getSelection()?.removeAllRanges();
        if (beginResize(event, table, rowTarget.row, rowTarget.cell)) {
          suppressActiveCellHighlightRef.current = true;
          updateActiveCellHighlight(null);
          return;
        }
      }

      setActiveTableCell(cell);
      scheduleActiveCellSync(cell);
    };

    const handlePointerMove = (event: MouseEvent) => {
      handleRowResizePointerMove(event);
    };

    const handlePointerUp = (event: MouseEvent) => {
      const wasRowResizing = isRowResizing();
      handleRowResizePointerUp(event);
      if (wasRowResizing) {
        suppressActiveCellHighlightRef.current = false;
        editorWindow.requestAnimationFrame(() => {
          updateActiveCellHighlight(activeTableCellRef.current);
        });
      }
    };

    const handleWindowBlur = () => {
      const wasRowResizing = isRowResizing();
      cancelResize();
      if (wasRowResizing) {
        suppressActiveCellHighlightRef.current = false;
        updateActiveCellHighlight(activeTableCellRef.current);
      }
    };

    proseMirror.addEventListener("mousemove", handleEditorMouseMove);
    proseMirror.addEventListener("mouseleave", handleEditorMouseLeave);
    proseMirror.addEventListener("mousedown", handleEditorMouseDown);
    proseMirror.addEventListener("click", handleSelectionChange);
    proseMirror.addEventListener("mouseup", handleSelectionChange);
    proseMirror.addEventListener("keyup", handleSelectionChange);
    proseMirror.addEventListener("focusin", handleSelectionChange);
    const unsubscribeSelectionChange = subscribeSharedGlobalEvent(
      editorDocument,
      "selectionchange",
      handleSelectionChange,
    );
    surface?.addEventListener(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, handleActiveCellLayoutChange);
    surface?.addEventListener("scroll", handleActiveCellLayoutChange, scrollListenerOptions);
    const unsubscribeResize = subscribeSharedGlobalEvent(editorWindow, "resize", handleActiveCellLayoutChange);
    const unsubscribePointerMove = subscribeSharedGlobalEvent(
      editorDocument,
      "pointermove",
      handlePointerMove as EventListener,
    );
    const unsubscribePointerUp = subscribeSharedGlobalEvent(
      editorDocument,
      "pointerup",
      handlePointerUp as EventListener,
    );
    const unsubscribeWindowBlur = subscribeSharedGlobalEvent(editorWindow, "blur", handleWindowBlur);
    editor.on("selectionUpdate", syncActiveTableCellFromSelection);
    editor.on("focus", syncActiveTableCellFromSelection);
    editor.on("blur", clearActiveTableCell);
    editor.on("update", scheduleTableLayoutSync);
    syncActiveTableCellFromSelection();

    return () => {
      proseMirror.removeEventListener("mousemove", handleEditorMouseMove);
      proseMirror.removeEventListener("mouseleave", handleEditorMouseLeave);
      proseMirror.removeEventListener("mousedown", handleEditorMouseDown);
      proseMirror.removeEventListener("click", handleSelectionChange);
      proseMirror.removeEventListener("mouseup", handleSelectionChange);
      proseMirror.removeEventListener("keyup", handleSelectionChange);
      proseMirror.removeEventListener("focusin", handleSelectionChange);
      unsubscribeSelectionChange();
      surface?.removeEventListener(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, handleActiveCellLayoutChange);
      surface?.removeEventListener("scroll", handleActiveCellLayoutChange, scrollListenerOptions);
      unsubscribeResize();
      unsubscribePointerMove();
      unsubscribePointerUp();
      unsubscribeWindowBlur();
      editor.off("selectionUpdate", syncActiveTableCellFromSelection);
      editor.off("focus", syncActiveTableCellFromSelection);
      editor.off("blur", clearActiveTableCell);
      editor.off("update", scheduleTableLayoutSync);
      if (selectionSyncFrameId !== 0) {
        editorWindow.cancelAnimationFrame(selectionSyncFrameId);
        selectionSyncFrameId = 0;
      }
      editorWindow.clearTimeout(selectionSyncTimeoutId);
      pendingFallbackCell = null;
      if (tableLayoutSyncFrameRef.current !== null) {
        editorWindow.cancelAnimationFrame(tableLayoutSyncFrameRef.current);
        tableLayoutSyncFrameRef.current = null;
      }
      cleanupRowResize();
      suppressActiveCellHighlightRef.current = false;
      editorDocument.body.style.cursor = "";
      clearActiveTableCell();
      clearHoveredTableCell();
      clearAllTableResizeHover();
      clearHotspotTimer();
    };
  }, [beginResize, cancelResize, cleanupRowResize, clearActiveTableCell, clearAllTableResizeHover, clearHotspotTimer, clearHoveredTableCell, editable, editor, handleRowResizePointerMove, handleRowResizePointerUp, hideColumnGuide, hideRowGuide, isRowResizing, scheduleTableLayoutSync, setActiveTableCell, setHoveredTableCell, showColumnGuide, showRowGuide, syncActiveRowResizeGuide, syncActiveTableCellFromSelection, updateActiveCellHighlight]);

  return {
    editorContentRef,
    tableColumnGuideRef,
    tableRowGuideRef,
    activeTableCellHighlightRef,
  };
}
