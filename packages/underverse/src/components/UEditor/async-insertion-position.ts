import type { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";

/** Keeps an insertion point attached to the same document location while an async task is running. */
export function trackEditorInsertionPosition(editor: Editor, initialPosition = editor.state.selection.from) {
  let position = initialPosition;
  const mapPosition = ({ transaction }: { transaction: Transaction }) => {
    position = transaction.mapping.map(position, 1);
  };

  editor.on("transaction", mapPosition);
  return {
    get current() {
      return position;
    },
    stop() {
      editor.off("transaction", mapPosition);
    },
  };
}
