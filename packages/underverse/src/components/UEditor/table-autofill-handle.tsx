"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { CellSelection, isInTable, selectionCell, TableMap } from "@tiptap/pm/tables";
import { cn } from "../../utils/cn";
import { subscribeSharedGlobalEvent } from "./shared-global-listeners";
import { isCrossRealmTableCell, UEDITOR_TABLE_LAYOUT_CHANGE_EVENT } from "./table-dom-utils";
import { recalculateActiveTableFormulas } from "./table-formula-commands";
import { shiftFormulaReferences } from "./table-formula-references";

type HandleState = {
  visible: boolean;
  left: number;
  top: number;
  sourceCol: number;
  sourceRow: number;
  tableStart: number;
  sourceFormula: string | null;
  sourceText: string;
  sourceFormat: string | null;
};

type DragState = {
  isDragging: boolean;
  targetCol: number;
  targetRow: number;
  previewRect: {
    left: number;
    top: number;
    width: number;
    height: number;
  } | null;
};

const DEFAULT_HANDLE_STATE: HandleState = {
  visible: false,
  left: 0,
  top: 0,
  sourceCol: 0,
  sourceRow: 0,
  tableStart: 0,
  sourceFormula: null,
  sourceText: "",
  sourceFormat: null,
};

const DEFAULT_DRAG_STATE: DragState = {
  isDragging: false,
  targetCol: 0,
  targetRow: 0,
  previewRect: null,
};

export function TableAutoFillHandle({
  editor,
  containerRef,
}: {
  editor: Editor | null;
  containerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [handleState, setHandleState] = useState<HandleState>(DEFAULT_HANDLE_STATE);
  const [dragState, setDragState] = useState<DragState>(DEFAULT_DRAG_STATE);
  const dragStateRef = useRef<DragState>(DEFAULT_DRAG_STATE);

  useEffect(() => {
    dragStateRef.current = dragState;
  }, [dragState]);

  useEffect(() => {
    if (!editor) return undefined;

    const container = containerRef.current;
    if (!container) return undefined;

    let animationFrame: number | null = null;

    const updatePosition = () => {
      animationFrame = null;
      if (editor.isDestroyed || !editor.isEditable) {
        setHandleState(DEFAULT_HANDLE_STATE);
        return;
      }

      const { state, view } = editor;
      if (!isInTable(state)) {
        setHandleState(DEFAULT_HANDLE_STATE);
        return;
      }

      const sel = state.selection;
      let targetCol = 0;
      let targetRow = 0;
      let targetCellPos = 0;
      let tableNode = null;
      let tableStart = 0;

      if (sel instanceof CellSelection) {
        tableNode = sel.$anchorCell.node(-1);
        tableStart = sel.$anchorCell.start(-1);
        const map = TableMap.get(tableNode);
        const rect = map.rectBetween(sel.$anchorCell.pos - tableStart, sel.$headCell.pos - tableStart);
        targetCol = rect.right - 1;
        targetRow = rect.bottom - 1;
        const relativeCellPos = map.map[targetRow * map.width + targetCol];
        targetCellPos = tableStart + relativeCellPos;
      } else {
        const $cell = selectionCell(state);
        if (!$cell) {
          setHandleState(DEFAULT_HANDLE_STATE);
          return;
        }
        tableNode = $cell.node(-1);
        tableStart = $cell.start(-1);
        const map = TableMap.get(tableNode);
        const rect = map.findCell($cell.pos - tableStart);
        targetCol = rect.left;
        targetRow = rect.top;
        targetCellPos = $cell.pos;
      }

      const cellNode = tableNode.nodeAt(targetCellPos - tableStart);
      const cellDom = view.nodeDOM(targetCellPos);
      if (!isCrossRealmTableCell(cellDom) || !view.dom.contains(cellDom)) {
        setHandleState(DEFAULT_HANDLE_STATE);
        return;
      }

      const cellRect = cellDom.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();

      const left = cellRect.right - containerRect.left + container.scrollLeft - 4;
      const top = cellRect.bottom - containerRect.top + container.scrollTop - 4;

      const sourceFormula = cellNode?.attrs.formula ? String(cellNode.attrs.formula).trim() : null;
      const sourceFormat = cellNode?.attrs.numberFormat ? String(cellNode.attrs.numberFormat) : null;
      const sourceText = cellNode ? cellNode.textBetween(0, cellNode.content.size, "\n").trim() : "";

      setHandleState({
        visible: true,
        left,
        top,
        sourceCol: targetCol,
        sourceRow: targetRow,
        tableStart,
        sourceFormula,
        sourceText,
        sourceFormat,
      });
    };

    const scheduleUpdate = () => {
      if (dragStateRef.current.isDragging) return;
      if (animationFrame != null) cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(updatePosition);
    };

    const editorDocument = container.ownerDocument;
    const editorWindow = editorDocument.defaultView;
    if (!editorWindow) return undefined;

    editor.on("selectionUpdate", scheduleUpdate);
    editor.on("transaction", scheduleUpdate);

    container.addEventListener("scroll", scheduleUpdate, { passive: true, capture: true });
    const unsubscribeResize = subscribeSharedGlobalEvent(editorWindow, "resize", scheduleUpdate);
    const unsubscribeLayout = subscribeSharedGlobalEvent(editorDocument, UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, scheduleUpdate as EventListener);

    scheduleUpdate();

    return () => {
      if (animationFrame != null) cancelAnimationFrame(animationFrame);
      editor.off("selectionUpdate", scheduleUpdate);
      editor.off("transaction", scheduleUpdate);
      container.removeEventListener("scroll", scheduleUpdate, { capture: true });
      unsubscribeResize();
      unsubscribeLayout();
    };
  }, [editor, containerRef]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!editor || !editor.isEditable || !handleState.visible) return;
    const container = containerRef.current;
    if (!container) return undefined;

    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startY = event.clientY;
    const pointerTarget = event.currentTarget;
    pointerTarget.setPointerCapture?.(event.pointerId);

    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";

    const { sourceCol, sourceRow, tableStart, sourceFormula, sourceFormat, sourceText } = handleState;
    const { state, view } = editor;
    const tableDepth = state.selection.$from.depth;
    let currentTable = null;

    for (let d = tableDepth; d > 0; d -= 1) {
      if (state.selection.$from.node(d).type.name === "table") {
        currentTable = state.selection.$from.node(d);
        break;
      }
    }

    if (!currentTable) return;
    const map = TableMap.get(currentTable);

    setDragState({
      isDragging: true,
      targetCol: sourceCol,
      targetRow: sourceRow,
      previewRect: null,
    });

    const onPointerMove = (moveEvent: PointerEvent) => {
      moveEvent.preventDefault();
      const containerRect = container.getBoundingClientRect();
      const deltaPixelX = moveEvent.clientX - startX;
      const deltaPixelY = moveEvent.clientY - startY;

      const absX = Math.abs(deltaPixelX);
      const absY = Math.abs(deltaPixelY);

      // Dead zone threshold of 2px to avoid accidental tiny jitter on click
      if (absX < 2 && absY < 2) {
        setDragState({
          isDragging: true,
          targetCol: sourceCol,
          targetRow: sourceRow,
          previewRect: null,
        });
        return;
      }

      const isHorizontal = absX > absY;
      let lockedCol = sourceCol;
      let lockedRow = sourceRow;

      if (isHorizontal) {
        if (deltaPixelX > 0) {
          // Dragging RIGHT: instantly snap as cursor approaches/crosses the column boundary
          lockedCol = sourceCol;
          for (let c = sourceCol + 1; c < map.width; c += 1) {
            const relPos = map.map[sourceRow * map.width + c] ?? map.map[c];
            const cellDom = view.nodeDOM(tableStart + relPos);
            if (cellDom instanceof HTMLElement) {
              const rect = cellDom.getBoundingClientRect();
              if (moveEvent.clientX >= rect.left - 2) {
                lockedCol = c;
              } else {
                break;
              }
            }
          }
        } else {
          // Dragging LEFT
          lockedCol = sourceCol;
          for (let c = sourceCol - 1; c >= 0; c -= 1) {
            const relPos = map.map[sourceRow * map.width + c] ?? map.map[c];
            const cellDom = view.nodeDOM(tableStart + relPos);
            if (cellDom instanceof HTMLElement) {
              const rect = cellDom.getBoundingClientRect();
              if (moveEvent.clientX <= rect.right + 2) {
                lockedCol = c;
              } else {
                break;
              }
            }
          }
        }
        lockedRow = sourceRow;
      } else {
        if (deltaPixelY > 0) {
          // Dragging DOWN: instantly snap as cursor approaches/crosses the row boundary
          lockedRow = sourceRow;
          for (let r = sourceRow + 1; r < map.height; r += 1) {
            const relPos = map.map[r * map.width + sourceCol] ?? map.map[r * map.width];
            const cellDom = view.nodeDOM(tableStart + relPos);
            if (cellDom instanceof HTMLElement) {
              const rect = cellDom.getBoundingClientRect();
              if (moveEvent.clientY >= rect.top - 2) {
                lockedRow = r;
              } else {
                break;
              }
            }
          }
        } else {
          // Dragging UP
          lockedRow = sourceRow;
          for (let r = sourceRow - 1; r >= 0; r -= 1) {
            const relPos = map.map[r * map.width + sourceCol] ?? map.map[r * map.width];
            const cellDom = view.nodeDOM(tableStart + relPos);
            if (cellDom instanceof HTMLElement) {
              const rect = cellDom.getBoundingClientRect();
              if (moveEvent.clientY <= rect.bottom + 2) {
                lockedRow = r;
              } else {
                break;
              }
            }
          }
        }
        lockedCol = sourceCol;
      }

      // Calculate preview bounding box
      const minCol = Math.min(sourceCol, lockedCol);
      const maxCol = Math.max(sourceCol, lockedCol);
      const minRow = Math.min(sourceRow, lockedRow);
      const maxRow = Math.max(sourceRow, lockedRow);

      if (minCol === sourceCol && maxCol === sourceCol && minRow === sourceRow && maxRow === sourceRow) {
        setDragState({
          isDragging: true,
          targetCol: sourceCol,
          targetRow: sourceRow,
          previewRect: null,
        });
        return;
      }

      const startCellPos = tableStart + map.map[minRow * map.width + minCol];
      const endCellPos = tableStart + map.map[maxRow * map.width + maxCol];
      const startCellDom = view.nodeDOM(startCellPos);
      const endCellDom = view.nodeDOM(endCellPos);

      const startEl = isCrossRealmTableCell(startCellDom)
        ? startCellDom
        : startCellDom instanceof HTMLElement
        ? (startCellDom.closest("td, th") as HTMLTableCellElement | null)
        : null;
      const endEl = isCrossRealmTableCell(endCellDom)
        ? endCellDom
        : endCellDom instanceof HTMLElement
        ? (endCellDom.closest("td, th") as HTMLTableCellElement | null)
        : null;

      if (startEl && endEl) {
        const startRect = startEl.getBoundingClientRect();
        const endRect = endEl.getBoundingClientRect();

        const previewLeft = startRect.left - containerRect.left + container.scrollLeft;
        const previewTop = startRect.top - containerRect.top + container.scrollTop;
        const previewRight = endRect.right - containerRect.left + container.scrollLeft;
        const previewBottom = endRect.bottom - containerRect.top + container.scrollTop;

        setDragState({
          isDragging: true,
          targetCol: lockedCol,
          targetRow: lockedRow,
          previewRect: {
            left: previewLeft,
            top: previewTop,
            width: Math.max(0, previewRight - previewLeft),
            height: Math.max(0, previewBottom - previewTop),
          },
        });
      } else {
        setDragState({
          isDragging: true,
          targetCol: lockedCol,
          targetRow: lockedRow,
          previewRect: null,
        });
      }
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      upEvent.preventDefault();
      pointerTarget.releasePointerCapture?.(upEvent.pointerId);
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      const currentDrag = dragStateRef.current;
      setDragState(DEFAULT_DRAG_STATE);

      if (!currentDrag.isDragging) return;
      const { targetCol: finalCol, targetRow: finalRow } = currentDrag;
      if (finalCol === sourceCol && finalRow === sourceRow) return;

      let tr = editor.state.tr;
      const isVertical = finalCol === sourceCol;

      if (isVertical) {
        const step = finalRow > sourceRow ? 1 : -1;
        const seen = new Set<number>();
        for (let r = sourceRow + step; r !== finalRow + step; r += step) {
          const deltaRow = r - sourceRow;
          const cellRelativePos = map.map[r * map.width + sourceCol];
          if (seen.has(cellRelativePos)) continue;
          seen.add(cellRelativePos);
          const targetCellPos = tableStart + cellRelativePos;
          const targetNode = tr.doc.nodeAt(targetCellPos);
          if (!targetNode) continue;

          if (sourceFormula) {
            const shifted = shiftFormulaReferences(sourceFormula, 0, deltaRow);
            tr = tr.setNodeMarkup(targetCellPos, undefined, {
              ...targetNode.attrs,
              formula: shifted,
              computedValue: null,
              numberFormat: sourceFormat ?? targetNode.attrs.numberFormat ?? "number",
            });
          } else {
            tr = tr.setNodeMarkup(targetCellPos, undefined, {
              ...targetNode.attrs,
              formula: null,
              computedValue: null,
            });
            const pType = targetNode.type.schema.nodes.paragraph;
            if (pType) {
              const p = sourceText ? pType.create(null, targetNode.type.schema.text(sourceText)) : pType.create();
              tr = tr.replaceWith(targetCellPos + 1, targetCellPos + targetNode.nodeSize - 1, p);
            }
          }
        }
      } else {
        const step = finalCol > sourceCol ? 1 : -1;
        const seen = new Set<number>();
        for (let c = sourceCol + step; c !== finalCol + step; c += step) {
          const deltaCol = c - sourceCol;
          const cellRelativePos = map.map[sourceRow * map.width + c];
          if (seen.has(cellRelativePos)) continue;
          seen.add(cellRelativePos);
          const targetCellPos = tableStart + cellRelativePos;
          const targetNode = tr.doc.nodeAt(targetCellPos);
          if (!targetNode) continue;

          if (sourceFormula) {
            const shifted = shiftFormulaReferences(sourceFormula, deltaCol, 0);
            tr = tr.setNodeMarkup(targetCellPos, undefined, {
              ...targetNode.attrs,
              formula: shifted,
              computedValue: null,
              numberFormat: sourceFormat ?? targetNode.attrs.numberFormat ?? "number",
            });
          } else {
            tr = tr.setNodeMarkup(targetCellPos, undefined, {
              ...targetNode.attrs,
              formula: null,
              computedValue: null,
            });
            const pType = targetNode.type.schema.nodes.paragraph;
            if (pType) {
              const p = sourceText ? pType.create(null, targetNode.type.schema.text(sourceText)) : pType.create();
              tr = tr.replaceWith(targetCellPos + 1, targetCellPos + targetNode.nodeSize - 1, p);
            }
          }
        }
      }

      try {
        const anchorPos = tableStart + map.map[sourceRow * map.width + sourceCol];
        const headPos = tableStart + map.map[finalRow * map.width + finalCol];
        const cellSel = CellSelection.create(tr.doc, anchorPos, headPos);
        tr = tr.setSelection(cellSel);
      } catch {
        // Keep current selection
      }

      editor.view.dispatch(tr);
      recalculateActiveTableFormulas(editor);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  if (!handleState.visible) return null;

  return (
    <>
      <div
        data-ueditor-table-autofill-handle=""
        style={{
          left: handleState.left,
          top: handleState.top,
        }}
        onPointerDown={handlePointerDown}
        className={cn(
          "absolute z-30 h-2 w-2 cursor-crosshair rounded-[1px] border border-background bg-primary shadow-sm",
          "transition-transform hover:scale-125 active:scale-125",
          dragState.isDragging && "scale-125 ring-2 ring-primary/40",
        )}
        title="Kéo để sao chép công thức"
      />
      {dragState.isDragging && dragState.previewRect && (
        <div
          data-ueditor-table-autofill-preview=""
          style={{
            left: dragState.previewRect.left,
            top: dragState.previewRect.top,
            width: dragState.previewRect.width,
            height: dragState.previewRect.height,
          }}
          className="pointer-events-none absolute z-30 rounded-[2px] border-2 border-dashed border-primary bg-primary/10 transition-[top,left,width,height] duration-75 ease-out"
        />
      )}
    </>
  );
}
