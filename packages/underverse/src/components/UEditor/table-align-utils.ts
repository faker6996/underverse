import type { Editor } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import type { Node as ProseMirrorNode, ResolvedPos } from "@tiptap/pm/model";
import type { UEditorTableAlign } from "./table-align";
import { isCrossRealmHTMLElement, isCrossRealmTable, resolveEventElement } from "./table-dom-utils";
import {
  formatBasisPointsAsPercentage,
  getResponsiveTableWidthBp,
  normalizeTableWidthMode,
  resolveResponsiveTableOffsetBp,
} from "./table-width-model";

type TableNodeInfo = {
  depth: number;
  pos: number;
  node: ProseMirrorNode;
};

function findTableNodeInfoAtResolvedPos($pos: ResolvedPos): TableNodeInfo | null {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (node.type.name === "table") {
      return {
        depth,
        pos: $pos.before(depth),
        node,
      };
    }
  }

  return null;
}

export function findTableNodeInfoFromState(state: EditorState, anchorPos?: number): TableNodeInfo | null {
  if (typeof anchorPos === "number" && Number.isFinite(anchorPos)) {
    const safePos = Math.max(0, Math.min(anchorPos, state.doc.content.size));
    return findTableNodeInfoAtResolvedPos(state.doc.resolve(safePos));
  }

  return findTableNodeInfoAtResolvedPos(state.selection.$from);
}

export function applyTableAlignment(editor: Editor, tableAlign: UEditorTableAlign | null, anchorPos?: number) {
  const tableInfo = findTableNodeInfoFromState(editor.state, anchorPos);
  if (!tableInfo) return false;
  const responsive = normalizeTableWidthMode(tableInfo.node.attrs.widthMode) === "responsive";
  const widthBp = getResponsiveTableWidthBp(tableInfo.node);
  const offsetBp = resolveResponsiveTableOffsetBp(widthBp, tableAlign);

  editor.view.dispatch(
    editor.state.tr.setNodeMarkup(tableInfo.pos, tableInfo.node.type, {
      ...tableInfo.node.attrs,
      textAlign: tableAlign,
      ...(responsive ? { offsetBp } : null),
    }),
  );
  const domAtTable = editor.view.domAtPos(Math.min(tableInfo.pos + 1, editor.state.doc.content.size)).node;
  const domAtTableElement = resolveEventElement(domAtTable);
  const tableDom = editor.view.nodeDOM(tableInfo.pos);
  const tableElement = domAtTableElement?.closest?.("table")
    ?? (isCrossRealmTable(tableDom)
      ? tableDom
      : isCrossRealmHTMLElement(tableDom)
        ? tableDom.querySelector("table")
        : null)
    ?? (editor.view.dom.querySelectorAll("table").length === 1 ? editor.view.dom.querySelector("table") : null);

  if (isCrossRealmTable(tableElement)) {
    tableElement.style.tableLayout = "fixed";
    // Older alignment behavior used content-sized tables. Remove only those
    // legacy values so explicit widths from column/table resizing stay intact.
    if (tableElement.style.width === "max-content") {
      tableElement.style.removeProperty("width");
    }
    if (tableElement.style.maxWidth === "100%") {
      tableElement.style.removeProperty("max-width");
    }

    if (tableAlign) {
      tableElement.setAttribute("data-table-align", tableAlign);
      tableElement.style.marginLeft = responsive
        ? formatBasisPointsAsPercentage(offsetBp)
        : tableAlign === "center" || tableAlign === "right" ? "auto" : "0";
      tableElement.style.marginRight = responsive
        ? "auto"
        : tableAlign === "center" ? "auto" : tableAlign === "right" ? "0" : "auto";
    } else {
      tableElement.removeAttribute("data-table-align");
      tableElement.style.removeProperty("margin-left");
      tableElement.style.removeProperty("margin-right");
    }
  }

  return true;
}
