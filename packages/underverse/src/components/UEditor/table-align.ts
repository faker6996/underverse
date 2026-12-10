import { mergeAttributes } from "@tiptap/core";
import { Table } from "@tiptap/extension-table";
import type { DOMOutputSpec, Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type Command, type EditorState, type Transaction } from "@tiptap/pm/state";
import {
  addColumnAfter as addColumnAfterCommand,
  addColumnBefore as addColumnBeforeCommand,
  addRowAfter as addRowAfterCommand,
  addRowBefore as addRowBeforeCommand,
  deleteColumn as deleteColumnCommand,
  deleteRow as deleteRowCommand,
  selectedRect,
  tableEditing,
  tableNodeTypes,
} from "@tiptap/pm/tables";
import {
  DEFAULT_TABLE_COLUMN_WIDTH,
  MIN_RESIZED_TABLE_COLUMN_WIDTH,
  dynamicColumnResizing,
} from "./table-column-resize";
import { findTableNodeInfoFromState } from "./table-align-utils";
import { isCrossRealmHTMLElement, isRowResizeHotspot, isRowResizingGlobal, resolveEventElement } from "./table-dom-utils";
import {
  DEFAULT_RESPONSIVE_TABLE_WIDTH_BP,
  clampResponsiveTableWidthBp,
  formatBasisPointsAsPercentage,
  deleteResponsiveColumnLayout,
  getLegacyTableColumnWeights,
  getLogicalTableColumnCount,
  getResponsiveTableOffsetBp,
  getResponsiveTableWidthBp,
  getTableColumnRatios,
  normalizeColumnRatios,
  normalizeTableWidthMode,
  parseColumnRatios,
  parsePercentageToBasisPoints,
  resolveResponsiveTableOffsetBp,
  insertResponsiveColumnLayout,
  type ResponsiveTableWidthLayout,
  type UEditorTableWidthMode,
} from "./table-width-model";
import {
  rewriteTableNodeFormulaReferencesForDeletion,
  rewriteTableNodeFormulaReferencesForInsertion,
} from "./table-formula-references";

export type UEditorTableAlign = "left" | "center" | "right";
export type { UEditorTableWidthMode } from "./table-width-model";

function normalizeTableAlign(value: unknown): UEditorTableAlign | null {
  if (value === "left" || value === "center" || value === "right") {
    return value;
  }

  return null;
}

function parseTableAlign(element: HTMLElement) {
  const dataAlign = normalizeTableAlign(element.getAttribute("data-table-align"));
  if (dataAlign) return dataAlign;

  const marginLeft = element.style.marginLeft?.trim();
  const marginRight = element.style.marginRight?.trim();

  if (marginLeft === "auto" && marginRight === "auto") return "center";
  if (marginLeft === "auto" && (marginRight === "0px" || marginRight === "0")) return "right";
  if ((marginLeft === "0px" || marginLeft === "0") && marginRight === "auto") return "left";

  return null;
}

function renderFixedTableAlignStyle(tableAlign: UEditorTableAlign | null) {
  switch (tableAlign) {
    case "center":
      return "table-layout: fixed; margin-left: auto; margin-right: auto;";
    case "right":
      return "table-layout: fixed; margin-left: auto; margin-right: 0;";
    case "left":
      return "table-layout: fixed; margin-left: 0; margin-right: auto;";
    default:
      return "";
  }
}

function parseTableWidthMode(element: HTMLElement): UEditorTableWidthMode {
  const storedMode = element.getAttribute("data-table-width-mode");
  if (storedMode === "responsive" || storedMode === "full" || parsePercentageToBasisPoints(element.style.width) !== null) {
    return "responsive";
  }

  return "fixed";
}

function createUEditorColGroup(node: ProseMirrorNode, widthMode: UEditorTableWidthMode) {
  const columnWidths = getLegacyTableColumnWeights(node, DEFAULT_TABLE_COLUMN_WIDTH)
    .map((width) => Math.max(MIN_RESIZED_TABLE_COLUMN_WIDTH, Math.round(width)));
  const columnRatios = getTableColumnRatios(node);
  const totalWidth = columnWidths.reduce((sum, width) => sum + width, 0);
  const columns = columnWidths.map((width, index) => ["col", {
    style: widthMode === "responsive"
      ? `width: ${formatBasisPointsAsPercentage(columnRatios[index])};`
      : `width: ${width}px; min-width: ${width}px;`,
    width: String(width),
  }] as DOMOutputSpec);

  return {
    colgroup: ["colgroup", {}, ...columns] as DOMOutputSpec,
    columnCount: columns.length,
    tableWidth: totalWidth > 0 ? `${totalWidth}px` : "",
  };
}

function runResponsiveColumnStructureCommand(
  state: EditorState,
  dispatch: ((transaction: Transaction) => void) | undefined,
  command: Command,
  updateLayout: (
    layout: ResponsiveTableWidthLayout,
    rect: ReturnType<typeof selectedRect>,
  ) => ResponsiveTableWidthLayout,
  rewriteFormulas: (tableNode: ProseMirrorNode, rect: ReturnType<typeof selectedRect>) => ProseMirrorNode,
) {
  const tableInfo = findTableNodeInfoFromState(state);
  if (!tableInfo) {
    return command(state, dispatch);
  }

  let rect: ReturnType<typeof selectedRect>;
  try {
    rect = selectedRect(state);
  } catch {
    return false;
  }
  const responsive = normalizeTableWidthMode(tableInfo.node.attrs.widthMode) === "responsive";
  const nextLayout = responsive
    ? updateLayout({
        widthBp: getResponsiveTableWidthBp(tableInfo.node),
        columnRatios: getTableColumnRatios(tableInfo.node),
      }, rect)
    : null;
  return command(state, dispatch
    ? (transaction) => {
        let nextTable = transaction.doc.nodeAt(tableInfo.pos);
        if (nextTable?.type.name === "table" && nextLayout && nextLayout.columnRatios.length > 0) {
          const widthBp = clampResponsiveTableWidthBp(nextLayout.widthBp);
          const tableAlign = normalizeTableAlign(nextTable.attrs.textAlign);
          const offsetBp = resolveResponsiveTableOffsetBp(
            widthBp,
            tableAlign,
            getResponsiveTableOffsetBp(tableInfo.node),
          );
          transaction.setNodeMarkup(tableInfo.pos, undefined, {
            ...nextTable.attrs,
            widthMode: "responsive",
            widthBp,
            offsetBp,
            columnRatios: normalizeColumnRatios(
              nextLayout.columnRatios,
              getLogicalTableColumnCount(nextTable),
            ),
          });
          nextTable = transaction.doc.nodeAt(tableInfo.pos);
        }
        if (nextTable?.type.name === "table") {
          const rewrittenTable = rewriteFormulas(nextTable, rect);
          if (rewrittenTable !== nextTable) {
            transaction.replaceWith(tableInfo.pos, tableInfo.pos + nextTable.nodeSize, rewrittenTable);
          }
        }
        dispatch(transaction);
      }
    : undefined);
}

function runRowStructureCommand(
  state: EditorState,
  dispatch: ((transaction: Transaction) => void) | undefined,
  command: Command,
  rewriteFormulas: (tableNode: ProseMirrorNode, rect: ReturnType<typeof selectedRect>) => ProseMirrorNode,
) {
  const tableInfo = findTableNodeInfoFromState(state);
  if (!tableInfo) return command(state, dispatch);

  let rect: ReturnType<typeof selectedRect>;
  try {
    rect = selectedRect(state);
  } catch {
    return false;
  }

  return command(state, dispatch
    ? (transaction) => {
        const nextTable = transaction.doc.nodeAt(tableInfo.pos);
        if (nextTable?.type.name === "table") {
          const rewrittenTable = rewriteFormulas(nextTable, rect);
          if (rewrittenTable !== nextTable) {
            transaction.replaceWith(tableInfo.pos, tableInfo.pos + nextTable.nodeSize, rewrittenTable);
          }
        }
        dispatch(transaction);
      }
    : undefined);
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tableAlign: {
      setTableAlign: (tableAlign: UEditorTableAlign) => ReturnType;
      unsetTableAlign: () => ReturnType;
    };
  }
}

const UEditorTable = Table.extend({
  addGlobalAttributes() {
    return [
      ...(this.parent?.() ?? []),
      {
        types: ["table"],
        attributes: {
          textAlign: {
            default: null,
            parseHTML: (element) => {
              if (!isCrossRealmHTMLElement(element)) return null;
              return parseTableAlign(element);
            },
            renderHTML: (attributes) => {
              const tableAlign = normalizeTableAlign(attributes.textAlign);
              if (!tableAlign) return {};

              return {
                "data-table-align": tableAlign,
              };
            },
          },
          widthMode: {
            default: "fixed",
            parseHTML: (element) => {
              if (!isCrossRealmHTMLElement(element)) return "fixed";
              return parseTableWidthMode(element);
            },
            renderHTML: (attributes) => {
              if (normalizeTableWidthMode(attributes.widthMode) !== "responsive") return {};

              return {
                "data-table-width-mode": "responsive",
              };
            },
          },
          widthBp: {
            default: null,
            parseHTML: (element) => {
              if (!isCrossRealmHTMLElement(element) || parseTableWidthMode(element) !== "responsive") return null;
              const stored = Number(element.getAttribute("data-table-width-bp"));
              if (Number.isFinite(stored) && stored > 0) return clampResponsiveTableWidthBp(stored);
              return parsePercentageToBasisPoints(element.getAttribute("data-table-width") ?? element.style.width)
                ?? DEFAULT_RESPONSIVE_TABLE_WIDTH_BP;
            },
            renderHTML: () => ({}),
          },
          offsetBp: {
            default: null,
            parseHTML: (element) => {
              if (!isCrossRealmHTMLElement(element) || parseTableWidthMode(element) !== "responsive") return null;
              const storedValue = element.getAttribute("data-table-offset-bp");
              const stored = Number(storedValue);
              if (storedValue !== null && Number.isFinite(stored) && stored >= 0) return Math.round(stored);
              const explicitOffset = parsePercentageToBasisPoints(
                element.getAttribute("data-table-offset") ?? element.style.marginLeft,
              );
              if (explicitOffset !== null) return explicitOffset;

              const widthBp = parsePercentageToBasisPoints(
                element.getAttribute("data-table-width") ?? element.style.width,
              ) ?? DEFAULT_RESPONSIVE_TABLE_WIDTH_BP;
              const tableAlign = parseTableAlign(element);
              return resolveResponsiveTableOffsetBp(widthBp, tableAlign);
            },
            renderHTML: () => ({}),
          },
          columnRatios: {
            default: null,
            parseHTML: (element) => {
              if (!isCrossRealmHTMLElement(element)) return null;
              const storedRatios = parseColumnRatios(
                element.getAttribute("data-table-column-ratios")
                ?? element.getAttribute("data-column-ratios"),
              );
              if (storedRatios) return storedRatios;

              const columnPercentages = Array.from(element.querySelectorAll("colgroup > col"))
                .map((column) => parsePercentageToBasisPoints((column as HTMLElement).style.width));
              return columnPercentages.length > 0 && columnPercentages.every((ratio) => ratio !== null)
                ? normalizeColumnRatios(columnPercentages as number[], columnPercentages.length)
                : null;
            },
            renderHTML: () => ({}),
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      ...this.parent?.(),
      insertTable:
        ({ rows = 3, cols = 3, withHeaderRow = true } = {}) =>
        ({ tr, dispatch, editor }) => {
          const types = tableNodeTypes(editor.schema);
          const rowCount = Math.max(1, Math.floor(rows));
          const columnCount = Math.max(1, Math.floor(cols));
          const createCells = (type: typeof types.cell) => Array.from({ length: columnCount }, () => type.createAndFill())
            .filter((cell): cell is ProseMirrorNode => cell !== null);
          const bodyCells = createCells(types.cell);
          const headerCells = withHeaderRow ? createCells(types.header_cell) : bodyCells;
          const tableRows = Array.from({ length: rowCount }, (_, index) => types.row.createChecked(
            null,
            withHeaderRow && index === 0 ? headerCells : bodyCells,
          ));
          const table = types.table.createChecked(
            {
              widthMode: "responsive",
              widthBp: DEFAULT_RESPONSIVE_TABLE_WIDTH_BP,
              offsetBp: 0,
              columnRatios: normalizeColumnRatios(null, columnCount),
            },
            tableRows,
          );

          if (dispatch) {
            const offset = tr.selection.from + 1;
            tr.replaceSelectionWith(table)
              .scrollIntoView()
              .setSelection(TextSelection.near(tr.doc.resolve(offset)));
          }

          return true;
        },
      addColumnBefore:
        () =>
        ({ state, dispatch }) => {
          return runResponsiveColumnStructureCommand(
            state,
            dispatch,
            addColumnBeforeCommand,
            (layout, rect) => insertResponsiveColumnLayout(
              layout.widthBp,
              layout.columnRatios,
              rect.left,
              rect.left,
            ),
            (tableNode, rect) => rewriteTableNodeFormulaReferencesForInsertion(tableNode, "column", rect.left),
          );
        },
      addColumnAfter:
        () =>
        ({ state, dispatch }) => {
          return runResponsiveColumnStructureCommand(
            state,
            dispatch,
            addColumnAfterCommand,
            (layout, rect) => insertResponsiveColumnLayout(
              layout.widthBp,
              layout.columnRatios,
              rect.right,
              rect.right - 1,
            ),
            (tableNode, rect) => rewriteTableNodeFormulaReferencesForInsertion(tableNode, "column", rect.right),
          );
        },
      deleteColumn:
        () =>
        ({ state, dispatch }) => {
          return runResponsiveColumnStructureCommand(
            state,
            dispatch,
            deleteColumnCommand,
            (layout, rect) => {
              let nextLayout = layout;
              for (let index = rect.right - 1; index >= rect.left; index -= 1) {
                nextLayout = deleteResponsiveColumnLayout(
                  nextLayout.widthBp,
                  nextLayout.columnRatios,
                  index,
                );
              }
              return nextLayout;
            },
            (tableNode, rect) => rewriteTableNodeFormulaReferencesForDeletion(
              tableNode,
              "column",
              rect.left,
              rect.right - rect.left,
            ),
          );
        },
      addRowBefore:
        () =>
        ({ state, dispatch }) => runRowStructureCommand(
          state,
          dispatch,
          addRowBeforeCommand,
          (tableNode, rect) => rewriteTableNodeFormulaReferencesForInsertion(tableNode, "row", rect.top),
        ),
      addRowAfter:
        () =>
        ({ state, dispatch }) => runRowStructureCommand(
          state,
          dispatch,
          addRowAfterCommand,
          (tableNode, rect) => rewriteTableNodeFormulaReferencesForInsertion(tableNode, "row", rect.bottom),
        ),
      deleteRow:
        () =>
        ({ state, dispatch }) => runRowStructureCommand(
          state,
          dispatch,
          deleteRowCommand,
          (tableNode, rect) => rewriteTableNodeFormulaReferencesForDeletion(
            tableNode,
            "row",
            rect.top,
            rect.bottom - rect.top,
          ),
        ),
      setTableAlign:
        (tableAlign: UEditorTableAlign) =>
        ({ state, dispatch }) => {
          const tableInfo = findTableNodeInfoFromState(state);
          if (!tableInfo) return false;
          const widthBp = getResponsiveTableWidthBp(tableInfo.node);
          const offsetBp = resolveResponsiveTableOffsetBp(widthBp, tableAlign);

          dispatch?.(
            state.tr.setNodeMarkup(tableInfo.pos, tableInfo.node.type, {
              ...tableInfo.node.attrs,
              textAlign: tableAlign,
              ...(normalizeTableWidthMode(tableInfo.node.attrs.widthMode) === "responsive" ? { offsetBp } : null),
            }),
          );

          return true;
        },
      unsetTableAlign:
        () =>
        ({ state, dispatch }) => {
          const tableInfo = findTableNodeInfoFromState(state);
          if (!tableInfo) return false;

          dispatch?.(
            state.tr.setNodeMarkup(tableInfo.pos, tableInfo.node.type, {
              ...tableInfo.node.attrs,
              textAlign: null,
            }),
          );

          return true;
        },
    };
  },

  renderHTML({ node, HTMLAttributes }) {
    const widthMode = normalizeTableWidthMode(node.attrs.widthMode);
    const { colgroup, columnCount, tableWidth } = createUEditorColGroup(node, widthMode);
    const tableAlign = normalizeTableAlign(node.attrs.textAlign);
    const widthBp = getResponsiveTableWidthBp(node);
    const offsetBp = getResponsiveTableOffsetBp(node);
    const columnRatios = getTableColumnRatios(node);
    const tableStyle = widthMode === "responsive"
      ? [
          `width: ${formatBasisPointsAsPercentage(widthBp)}`,
          `margin-left: ${formatBasisPointsAsPercentage(offsetBp)}`,
          "margin-right: auto",
          `min-width: ${Math.max(1, columnCount) * MIN_RESIZED_TABLE_COLUMN_WIDTH}px`,
          "table-layout: fixed",
        ].join("; ") + ";"
      : tableWidth
        ? `width: ${tableWidth}; ${renderFixedTableAlignStyle(tableAlign)}`
        : `table-layout: fixed; ${renderFixedTableAlignStyle(tableAlign)}`;
    const table: DOMOutputSpec = [
      "table",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        ...(widthMode === "responsive"
          ? {
              "data-table-width-mode": "responsive",
              "data-table-width": formatBasisPointsAsPercentage(widthBp),
              "data-table-width-bp": String(widthBp),
              "data-table-offset": formatBasisPointsAsPercentage(offsetBp),
              "data-table-offset-bp": String(offsetBp),
              "data-table-column-ratios": columnRatios.join(","),
            }
          : null),
        style: tableStyle,
      }),
      colgroup,
      ["tbody", 0],
    ];

    return this.options.renderWrapper
      ? ["div", { class: "tableWrapper" }, table] as DOMOutputSpec
      : table;
  },

  // TipTap >= 3.32.1 always returns its own pixel-based TableView, and extension
  // node views take precedence over plugin-provided ones. When resizing is active,
  // `dynamicColumnResizing` supplies the responsive UEditorTableView, so yield to it.
  addNodeView() {
    if (this.options.resizable && this.editor.isEditable) return null;
    return this.parent?.() ?? null;
  },

  addProseMirrorPlugins() {
    const isResizable = this.options.resizable && this.editor.isEditable;

    return [
      ...(isResizable
        ? [
            dynamicColumnResizing({
              handleWidth: this.options.handleWidth,
              cellMinWidth: this.options.cellMinWidth,
              defaultCellMinWidth: DEFAULT_TABLE_COLUMN_WIDTH,
              lastColumnResizable: this.options.lastColumnResizable,
            }),
          ]
        : []),
      new Plugin({
        key: new PluginKey("tableRowResizeInterceptor"),
        props: {
          handleDOMEvents: {
            mousedown(view, event) {
              if (event.button !== 0) return false;
              const target = resolveEventElement(event.target);
              const cell = target?.closest("th,td");
              if (isCrossRealmHTMLElement(cell) && isRowResizeHotspot(cell, event.clientX, event.clientY)) {
                isRowResizingGlobal.active = true;
                return true;
              }
              return false;
            },
            mousemove(_view, event) {
              if (isRowResizingGlobal.active) {
                if (event.buttons === 0) {
                  isRowResizingGlobal.active = false;
                  return false;
                }
                event.preventDefault();
                return true;
              }
              return false;
            },
            mouseup() {
              isRowResizingGlobal.active = false;
              return false;
            },
          },
        },
      }),
      tableEditing({
        allowTableNodeSelection: this.options.allowTableNodeSelection,
      }),
      new Plugin({
        key: new PluginKey("responsiveTableLayoutNormalizer"),
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some((transaction) => transaction.docChanged)) return null;

          // Structural table commands leave their selection inside the table.
          // Inspect only that ancestor so ordinary typing stays O(selection depth)
          // instead of walking the full document on every keystroke.
          const tableInfo = findTableNodeInfoFromState(newState);
          const node = tableInfo?.node;
          if (!tableInfo || !node || normalizeTableWidthMode(node.attrs.widthMode) !== "responsive") return null;

          const columnCount = getLogicalTableColumnCount(node);
          const columnRatios = getTableColumnRatios(node);
          const widthBp = getResponsiveTableWidthBp(node);
          const offsetBp = getResponsiveTableOffsetBp(node);
          const storedRatios = parseColumnRatios(node.attrs.columnRatios);
          const ratiosMatch = storedRatios?.length === columnCount
            && storedRatios.every((ratio, index) => Math.round(ratio) === columnRatios[index]);
          if (
            ratiosMatch
            && node.attrs.widthBp === widthBp
            && node.attrs.offsetBp === offsetBp
            && node.attrs.widthMode === "responsive"
          ) {
            return null;
          }

          return newState.tr.setNodeMarkup(tableInfo.pos, undefined, {
            ...node.attrs,
            widthMode: "responsive",
            widthBp,
            offsetBp,
            columnRatios,
          });
        },
      }),
      new Plugin({
        appendTransaction(_transactions, _oldState, newState) {
          const { doc, schema } = newState;
          const paragraphType = schema.nodes.paragraph;
          if (!paragraphType) return null;

          const needsLeading = doc.firstChild?.type.name === "table";
          const needsTrailing = doc.lastChild?.type.name === "table";

          if (!needsLeading && !needsTrailing) return null;

          const tr = newState.tr;
          if (needsTrailing) tr.insert(doc.content.size, paragraphType.create());
          // Insert at 0 after trailing so positions don't shift
          if (needsLeading) tr.insert(0, paragraphType.create());
          return tr;
        },
      }),
    ];
  },
});

export default UEditorTable;
