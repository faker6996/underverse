"use client";

import React from "react";
import type { Editor } from "@tiptap/core";
import { UEDITOR_TABLE_LAYOUT_CHANGE_EVENT } from "./table-dom-utils";

/**
 * Lets a wide table enlarge the editor shell instead of creating a scrollbar
 * inside the table wrapper. The width boundary remains at the consumer's
 * normal layout width, so percentage table widths never feed back into their
 * own containing block while the shell grows.
 */
export function useWideTableLayout(
  editor: Editor | null,
  enabled: boolean,
  widthBoundaryRef: React.RefObject<HTMLDivElement | null>,
  editorShellRef: React.RefObject<HTMLDivElement | null>,
  editorSurfaceRef: React.RefObject<HTMLDivElement | null>,
) {
  React.useLayoutEffect(() => {
    const boundary = widthBoundaryRef.current;
    const shell = editorShellRef.current;
    const surface = editorSurfaceRef.current;
    if (!editor || !boundary || !shell || !surface) return;

    const editorDocument = editor.view.dom.ownerDocument;
    const editorWindow = editorDocument.defaultView;
    if (!editorWindow) return;

    const editorDom = editor.view.dom as HTMLElement;
    let frame = 0;

    const resetWidths = () => {
      shell.style.removeProperty("width");
      editorDom.style.removeProperty("width");
    };

    const sync = () => {
      frame = 0;
      resetWidths();
      if (!enabled || editor.isDestroyed) return;

      const boundaryWidth = boundary.getBoundingClientRect().width || boundary.clientWidth;
      const surfaceWidth = surface.getBoundingClientRect().width || surface.clientWidth;
      if (boundaryWidth <= 0 || surfaceWidth <= 0) return;

      // Freeze the document's normal width before measuring tables. Otherwise
      // a 150% table would keep becoming wider every time the shell expands.
      editorDom.style.width = `${surfaceWidth}px`;

      const shellRect = shell.getBoundingClientRect();
      let requiredWidth = boundaryWidth;
      editorDom.querySelectorAll<HTMLTableElement>("table").forEach((table) => {
        const tableRect = table.getBoundingClientRect();
        if (tableRect.width > 0) {
          requiredWidth = Math.max(requiredWidth, tableRect.right - shellRect.left + 32);
          return;
        }

        // Layout-less test/browser fallbacks can still resolve responsive
        // metadata without converting the stored percentage to pixels.
        const widthBp = Number(table.getAttribute("data-table-width-bp"));
        if (Number.isFinite(widthBp) && widthBp > 10_000) {
          requiredWidth = Math.max(requiredWidth, (surfaceWidth * widthBp) / 10_000 + 32);
        }
      });

      if (requiredWidth <= boundaryWidth + 1) {
        editorDom.style.removeProperty("width");
        return;
      }

      shell.style.width = `${Math.ceil(requiredWidth)}px`;
    };

    const schedule = () => {
      if (frame) editorWindow.cancelAnimationFrame(frame);
      frame = editorWindow.requestAnimationFrame(sync);
    };

    const resizeObserver = typeof editorWindow.ResizeObserver === "function"
      ? new editorWindow.ResizeObserver(schedule)
      : null;
    resizeObserver?.observe(boundary);
    editor.on("transaction", schedule);
    surface.addEventListener(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, schedule);
    editorWindow.addEventListener("resize", schedule);
    schedule();

    return () => {
      if (frame) editorWindow.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      editor.off("transaction", schedule);
      surface.removeEventListener(UEDITOR_TABLE_LAYOUT_CHANGE_EVENT, schedule);
      editorWindow.removeEventListener("resize", schedule);
      resetWidths();
    };
  }, [editor, editorShellRef, editorSurfaceRef, enabled, widthBoundaryRef]);
}
