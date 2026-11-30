import { Extension } from "@tiptap/core";
import type { Node as ProseMirrorNode, Slice } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";

const pasteBlockAttributesKey = new PluginKey("ueditorPasteBlockAttributes");

function getFirstTextblock(slice: Slice): ProseMirrorNode | null {
  let node: ProseMirrorNode | null = slice.content.firstChild;
  for (let depth = 0; node && depth < slice.openStart && !node.isTextblock; depth += 1) {
    node = node.firstChild;
  }
  return node?.isTextblock ? node : null;
}

/**
 * When pasted content starts with a paragraph, ProseMirror merges that paragraph into the block at the
 * cursor and keeps the cursor block's attributes. Pasting into an empty line should look like the
 * source, so the first pasted block's alignment/indent is applied when the target block was empty
 * (or fully selected). Pasting into the middle of existing text keeps that text's formatting.
 */
export const PasteBlockAttributes = Extension.create({
  name: "ueditorPasteBlockAttributes",

  addProseMirrorPlugins() {
    let pastedFirstTextblock: ProseMirrorNode | null = null;

    return [
      new Plugin({
        key: pasteBlockAttributesKey,
        props: {
          transformPasted: (slice) => {
            pastedFirstTextblock = slice.openStart > 0 ? getFirstTextblock(slice) : null;
            return slice;
          },
        },
        appendTransaction: (transactions, oldState, newState) => {
          const source = pastedFirstTextblock;
          pastedFirstTextblock = null;
          if (!source || !transactions.some((transaction) => transaction.getMeta("uiEvent") === "paste")) return null;

          const { $from, $to } = oldState.selection;
          const target = $from.parent;
          if (!target.isTextblock || $from.parent !== $to.parent) return null;
          if ($from.parentOffset !== 0 || $to.parentOffset !== target.content.size) return null;

          const targetPos = $from.before();
          const merged = newState.doc.nodeAt(targetPos);
          if (!merged || merged.type !== source.type) return null;

          // Take each source attribute that differs from the schema default (alignment, indent…).
          const attrs: Record<string, unknown> = { ...merged.attrs };
          for (const name in attrs) {
            const value = source.attrs[name];
            const spec = merged.type.spec.attrs?.[name] as { default?: unknown } | undefined;
            if (value !== undefined && value !== spec?.default) attrs[name] = value;
          }

          return JSON.stringify(attrs) === JSON.stringify(merged.attrs)
            ? null
            : newState.tr.setNodeMarkup(targetPos, undefined, attrs);
        },
      }),
    ];
  },
});
