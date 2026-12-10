import { fireEvent } from "@testing-library/react";
import { Selection } from "@tiptap/pm/state";

// prosemirror-view >= 1.43 resolves mouse selections itself through posAtCoords,
// which cannot work in jsdom (no layout). Real browsers place the caret on click;
// here we place it explicitly so the editor is focused with the selection in the cell.
export function activateTableCell(cell) {
  fireEvent.mouseOver(cell);
  fireEvent.mouseDown(cell);

  const editor = cell.closest(".ProseMirror")?.editor;
  if (editor && !editor.isDestroyed) {
    const { view } = editor;
    const pos = view.posAtDOM(cell, 0);
    view.focus();
    view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(pos))));
  }

  fireEvent.mouseUp(cell);
  fireEvent.click(cell);
}
