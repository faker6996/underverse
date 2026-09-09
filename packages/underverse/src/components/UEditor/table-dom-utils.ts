import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";

export const DEFAULT_TABLE_ROW_HEIGHT = 25;
export const MIN_TABLE_ROW_HEIGHT = DEFAULT_TABLE_ROW_HEIGHT;
export const COLUMN_RESIZE_LINE_THICKNESS = 2;
export const ROW_RESIZE_LINE_THICKNESS = 2;
export const UEDITOR_TABLE_LAYOUT_CHANGE_EVENT = "ueditor:table-layout-change";

export const isRowResizingGlobal = { active: false };

/** DOM guards intentionally use node shape/tag names so adopted nodes remain valid across realms. */
export function isCrossRealmNode(value: unknown): value is Node {
  return Boolean(value && typeof value === "object" && (value as Node).nodeType != null);
}

export function isCrossRealmElement(value: unknown): value is Element {
  return isCrossRealmNode(value) && (value as Node).nodeType === 1 && typeof (value as Element).closest === "function";
}

export function isCrossRealmHTMLElement(value: unknown): value is HTMLElement {
  return isCrossRealmElement(value) && typeof (value as HTMLElement).style === "object";
}

export function isCrossRealmTable(value: unknown): value is HTMLTableElement {
  return isCrossRealmElement(value) && String((value as Element).tagName).toUpperCase() === "TABLE" && "rows" in value;
}

export function isCrossRealmTableRow(value: unknown): value is HTMLTableRowElement {
  return isCrossRealmElement(value) && String((value as Element).tagName).toUpperCase() === "TR" && "cells" in value;
}

export function isCrossRealmTableCell(value: unknown): value is HTMLTableCellElement {
  return isCrossRealmElement(value) && ["TD", "TH"].includes(String((value as Element).tagName).toUpperCase()) && "cellIndex" in value;
}

export function isValidProseMirrorPosition(doc: ProseMirrorNode, pos: unknown): pos is number {
  return Number.isInteger(pos) && (pos as number) >= 0 && (pos as number) <= doc.content.size;
}

const TABLE_RESIZE_HIT_ZONE = 5;

export function findTableRowNodeInfo(view: EditorView, rowElement: HTMLTableRowElement): { pos: number; node: ProseMirrorNode } | null {
  if (!view.dom.contains(rowElement)) return null;

  const firstCell = rowElement.querySelector("th,td");
  if (!isCrossRealmTableCell(firstCell) || !view.dom.contains(firstCell)) return null;

  const cellPos = view.posAtDOM(firstCell, 0);
  if (!isValidProseMirrorPosition(view.state.doc, cellPos)) return null;
  const $pos = view.state.doc.resolve(cellPos);

  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (node.type.name === "tableRow") {
      return {
        pos: $pos.before(depth),
        node,
      };
    }
  }

  return null;
}

export function resolveEventElement(target: EventTarget | null) {
  if (isCrossRealmElement(target)) return target;
  if (isCrossRealmNode(target)) return target.parentElement;
  return null;
}

/**
 * Returns true only when the pointer is over a rendered text run. Checking the
 * event target is not sufficient because block elements usually fill the
 * complete table cell, including its empty padding.
 */
export function isPointOverRenderedText(root: HTMLElement, clientX: number, clientY: number) {
  const view = root.ownerDocument.defaultView;
  if (!view) return false;

  const walker = root.ownerDocument.createTreeWalker(root, view.NodeFilter.SHOW_TEXT);
  let textNode = walker.nextNode();

  while (textNode) {
    if (textNode.textContent?.length) {
      const range = root.ownerDocument.createRange();
      range.selectNodeContents(textNode);
      const textRects = Array.from(range.getClientRects());
      range.detach?.();

      if (textRects.some((rect) => (
        clientX >= rect.left
        && clientX <= rect.right
        && clientY >= rect.top
        && clientY <= rect.bottom
      ))) {
        return true;
      }
    }

    textNode = walker.nextNode();
  }

  return false;
}

export function getSelectionTableCell(view: EditorView) {
  const realm = view.dom.ownerDocument.defaultView;
  const browserSelection = realm?.getSelection();
  const anchorElement = resolveEventElement(browserSelection?.anchorNode ?? null);
  const anchorCell = anchorElement?.closest?.("th,td");
  if (isCrossRealmTableCell(anchorCell) && view.dom.contains(anchorCell)) {
    return anchorCell;
  }

  const { from } = view.state.selection;
  const domAtPos = view.domAtPos(from);
  const element = resolveEventElement(domAtPos.node);
  const cell = element?.closest?.("th,td");
  return isCrossRealmTableCell(cell) && view.dom.contains(cell) ? cell : null;
}

export function resolveRowResizeTarget(
  cell: HTMLElement,
  clientX: number,
  clientY: number,
): { row: HTMLTableRowElement; cell: HTMLTableCellElement } | null {
  const rect = cell.getBoundingClientRect();
  const row = cell.closest("tr");
  const realm = cell.ownerDocument.defaultView;
  if (!realm || !(row instanceof realm.HTMLTableRowElement) || !(cell instanceof realm.HTMLTableCellElement)) {
    return null;
  }

  const distToBottom = Math.abs(clientY - rect.bottom);
  const distToTop = Math.abs(clientY - rect.top);
  const distToRight = Math.abs(clientX - rect.right);
  const distToLeft = Math.abs(clientX - rect.left);

  if (distToRight <= 3 || distToLeft <= 3) {
    return null;
  }

  if (distToBottom <= TABLE_RESIZE_HIT_ZONE) {
    return { row, cell };
  }

  if (distToTop <= TABLE_RESIZE_HIT_ZONE) {
    const prevRow = row.previousElementSibling;
    if (prevRow instanceof realm.HTMLTableRowElement) {
      const cellIndex = cell.cellIndex;
      const prevCell = (prevRow.children[cellIndex] ?? prevRow.firstElementChild) as HTMLTableCellElement | null;
      if (prevCell instanceof realm.HTMLTableCellElement) {
        return { row: prevRow, cell: prevCell };
      }
    }
  }

  return null;
}

export function resolveColumnResizeTarget(
  cell: HTMLElement,
  clientX: number,
  clientY: number,
): { row: HTMLTableRowElement; cell: HTMLTableCellElement } | null {
  const rect = cell.getBoundingClientRect();
  const row = cell.closest("tr");
  const realm = cell.ownerDocument.defaultView;
  if (!realm || !(row instanceof realm.HTMLTableRowElement) || !(cell instanceof realm.HTMLTableCellElement)) {
    return null;
  }

  const distToRight = Math.abs(clientX - rect.right);
  const distToLeft = Math.abs(clientX - rect.left);
  const distToBottom = Math.abs(clientY - rect.bottom);
  const distToTop = Math.abs(clientY - rect.top);

  if (distToBottom <= 3 || distToTop <= 3) {
    return null;
  }

  if (distToRight <= TABLE_RESIZE_HIT_ZONE) {
    return { row, cell };
  }

  if (distToLeft <= TABLE_RESIZE_HIT_ZONE) {
    const prevCell = cell.previousElementSibling;
    if (prevCell instanceof realm.HTMLTableCellElement) {
      return { row, cell: prevCell };
    }
  }

  return null;
}

export function isRowResizeHotspot(cell: HTMLElement, clientX: number, clientY: number) {
  return resolveRowResizeTarget(cell, clientX, clientY) !== null;
}

export function isColumnResizeHotspot(cell: HTMLElement, clientX: number, clientY: number) {
  return resolveColumnResizeTarget(cell, clientX, clientY) !== null;
}

export function getRelativeBoundaryMetrics(surface: HTMLElement, table: HTMLTableElement, row: HTMLTableRowElement, cell: HTMLTableCellElement) {
  const surfaceRect = surface.getBoundingClientRect();
  const originLeft = surfaceRect.left + surface.clientLeft;
  const originTop = surfaceRect.top + surface.clientTop;
  const tableRect = table.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();

  return {
    left: tableRect.left - originLeft + surface.scrollLeft,
    top: tableRect.top - originTop + surface.scrollTop,
    width: tableRect.width,
    height: tableRect.height,
    rowBottom: rowRect.bottom - originTop + surface.scrollTop,
    columnRight: cellRect.right - originLeft + surface.scrollLeft,
  };
}

export function getRelativeCellMetrics(surface: HTMLElement, cell: HTMLElement) {
  const surfaceRect = surface.getBoundingClientRect();
  const originLeft = surfaceRect.left + surface.clientLeft;
  const originTop = surfaceRect.top + surface.clientTop;
  const cellRect = cell.getBoundingClientRect();

  return {
    left: cellRect.left - originLeft + surface.scrollLeft,
    top: cellRect.top - originTop + surface.scrollTop,
    width: cellRect.width,
    height: cellRect.height,
  };
}

export function getRelativeSelectedCellsMetrics(surface: HTMLElement) {
  const selectedCells = Array.from(
    surface.querySelectorAll<HTMLElement>("td.selectedCell, th.selectedCell"),
  );

  if (selectedCells.length === 0) {
    return null;
  }

  const surfaceRect = surface.getBoundingClientRect();
  const originLeft = surfaceRect.left + surface.clientLeft;
  const originTop = surfaceRect.top + surface.clientTop;
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  selectedCells.forEach((cell) => {
    const rect = cell.getBoundingClientRect();
    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  });

  return {
    left: left - originLeft + surface.scrollLeft,
    top: top - originTop + surface.scrollTop,
    width: right - left,
    height: bottom - top,
  };
}
