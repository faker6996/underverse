import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, type EditorState } from "@tiptap/pm/state";
import {
  Decoration,
  DecorationSet,
  type EditorView,
  type NodeView,
  type ViewMutationRecord,
} from "@tiptap/pm/view";
import {
  ResizeState,
  TableMap,
  cellAround,
  columnResizingPluginKey,
  pointsAtCell,
  tableNodeTypes,
  type ColumnResizingOptions,
} from "@tiptap/pm/tables";
import { isCrossRealmElement, isCrossRealmHTMLElement, isCrossRealmNode, isCrossRealmTable } from "./table-dom-utils";
import {
  formatBasisPointsAsPercentage,
  getLegacyTableColumnWeights,
  getResponsiveTableOffsetBp,
  getResponsiveTableWidthBp,
  getTableColumnRatios,
  normalizeColumnRatios,
  normalizeTableWidthMode,
} from "./table-width-model";

export const DEFAULT_TABLE_COLUMN_WIDTH = 100;
export const MIN_RESIZED_TABLE_COLUMN_WIDTH = 25;

type DynamicColumnDragging = {
  startX: number;
  startWidth: number;
  minWidth: number;
  columnIndex?: number;
  responsiveColumnWidths?: number[];
  neighborStartWidth?: number;
};

export function getColumnResizeMinWidth(configuredMinWidth: number) {
  const normalizedMinWidth = Number.isFinite(configuredMinWidth) && configuredMinWidth > 0
    ? Math.round(configuredMinWidth)
    : MIN_RESIZED_TABLE_COLUMN_WIDTH;

  return Math.max(MIN_RESIZED_TABLE_COLUMN_WIDTH, normalizedMinWidth);
}

function setColumnStyle(
  column: HTMLTableColElement,
  width: number,
  ratio: number,
  explicit: boolean,
  responsive: boolean,
) {
  column.style.width = responsive ? formatBasisPointsAsPercentage(ratio) : `${width}px`;
  column.style.minWidth = responsive || explicit ? "" : `${width}px`;
  column.setAttribute("width", String(width));
}

function isTableColumnElement(node: ChildNode | null): node is HTMLTableColElement {
  return isCrossRealmElement(node) && String(node.tagName).toUpperCase() === "COL";
}

function updateDynamicColumns(
  node: ProseMirrorNode,
  colgroup: HTMLTableColElement,
  table: HTMLTableElement,
  ownerDocument: Document,
  overrideCol?: number,
  overrideValue?: number,
) {
  let totalWidth = 0;
  let nextDOM = colgroup.firstChild;
  const row = node.firstChild;
  const columns: Array<{ element: HTMLTableColElement; explicit: boolean; width: number }> = [];

  if (row) {
    for (let rowCellIndex = 0, col = 0; rowCellIndex < row.childCount; rowCellIndex += 1) {
      const { colspan, colwidth } = row.child(rowCellIndex).attrs as { colspan: number; colwidth?: number[] | null };

      for (let spanIndex = 0; spanIndex < colspan; spanIndex += 1, col += 1) {
        const rawWidth = overrideCol === col ? overrideValue : colwidth?.[spanIndex];
        const width = rawWidth ? Math.max(rawWidth, MIN_RESIZED_TABLE_COLUMN_WIDTH) : null;
        totalWidth += width ?? DEFAULT_TABLE_COLUMN_WIDTH;

        const colElement = isTableColumnElement(nextDOM)
          ? nextDOM
          : colgroup.appendChild(ownerDocument.createElement("col"));
        columns.push({
          element: colElement,
          explicit: width !== null,
          width: width ?? DEFAULT_TABLE_COLUMN_WIDTH,
        });
        nextDOM = colElement.nextSibling;
      }
    }
  }

  while (nextDOM) {
    const after = nextDOM.nextSibling;
    nextDOM.parentNode?.removeChild(nextDOM);
    nextDOM = after;
  }

  const responsive = normalizeTableWidthMode(node.attrs.widthMode) === "responsive";
  const columnRatios = getTableColumnRatios(node);
  columns.forEach(({ element, explicit, width }, index) => {
    setColumnStyle(element, width, columnRatios[index] ?? 1, explicit, responsive);
  });

  if (responsive) {
    const widthBp = getResponsiveTableWidthBp(node);
    const offsetBp = getResponsiveTableOffsetBp(node);
    table.setAttribute("data-table-width-mode", "responsive");
    table.setAttribute("data-table-width", formatBasisPointsAsPercentage(widthBp));
    table.setAttribute("data-table-width-bp", String(widthBp));
    table.setAttribute("data-table-offset", formatBasisPointsAsPercentage(offsetBp));
    table.setAttribute("data-table-offset-bp", String(offsetBp));
    table.setAttribute("data-table-column-ratios", columnRatios.join(","));
    table.style.width = formatBasisPointsAsPercentage(widthBp);
    table.style.marginLeft = formatBasisPointsAsPercentage(offsetBp);
    table.style.marginRight = "auto";
    table.style.minWidth = `${Math.max(1, colgroup.childElementCount) * MIN_RESIZED_TABLE_COLUMN_WIDTH}px`;
  } else {
    table.removeAttribute("data-table-width-mode");
    table.removeAttribute("data-table-width");
    table.removeAttribute("data-table-width-bp");
    table.removeAttribute("data-table-offset");
    table.removeAttribute("data-table-offset-bp");
    table.removeAttribute("data-table-column-ratios");
    table.style.width = `${totalWidth}px`;
    table.style.minWidth = "";
    const tableAlign = node.attrs.textAlign;
    table.style.marginLeft = tableAlign === "center" || tableAlign === "right" ? "auto" : "0px";
    table.style.marginRight = tableAlign === "center" ? "auto" : tableAlign === "right" ? "0px" : "auto";
  }

  if (node.attrs.textAlign) table.setAttribute("data-table-align", String(node.attrs.textAlign));
  else table.removeAttribute("data-table-align");
}

class UEditorTableView implements NodeView {
  node: ProseMirrorNode;

  dom: HTMLDivElement;

  table: HTMLTableElement;

  colgroup: HTMLTableColElement;

  contentDOM: HTMLTableSectionElement;

  constructor(node: ProseMirrorNode, _defaultColumnWidth: number | EditorView, maybeView?: EditorView) {
    this.node = node;
    const view = maybeView ?? _defaultColumnWidth as EditorView;
    const ownerDocument = view.dom.ownerDocument;
    this.dom = ownerDocument.createElement("div");
    this.dom.className = "tableWrapper";
    this.table = this.dom.appendChild(ownerDocument.createElement("table"));

    if (node.attrs.style) {
      this.table.style.cssText = node.attrs.style;
    }
    this.table.style.tableLayout = "fixed";

    this.colgroup = this.table.appendChild(ownerDocument.createElement("colgroup"));
    updateDynamicColumns(node, this.colgroup, this.table, ownerDocument);
    this.contentDOM = this.table.appendChild(ownerDocument.createElement("tbody"));
  }

  update(node: ProseMirrorNode) {
    if (node.type !== this.node.type) return false;

    this.node = node;
    updateDynamicColumns(node, this.colgroup, this.table, this.dom.ownerDocument);
    return true;
  }

  ignoreMutation(mutation: ViewMutationRecord) {
    const target = mutation.target;
    const isInsideWrapper = this.dom.contains(target);
    const isInsideContent = this.contentDOM.contains(target);

    if (isInsideWrapper && !isInsideContent) {
      return mutation.type === "attributes" || mutation.type === "childList" || mutation.type === "characterData";
    }

    return false;
  }
}

function getDraggedWidth(dragging: DynamicColumnDragging, event: MouseEvent) {
  const offset = event.clientX - dragging.startX;
  const maximum = dragging.neighborStartWidth === undefined
    ? Number.POSITIVE_INFINITY
    : dragging.startWidth + dragging.neighborStartWidth - dragging.minWidth;
  return Math.min(maximum, Math.max(dragging.minWidth, Math.round(dragging.startWidth + offset)));
}

function normalizeColumnWidthsToTotal(values: number[], total: number, minimum: number) {
  const safeTotal = Math.max(values.length * minimum, Math.round(total));
  const weights = values.map((value) => Number.isFinite(value) && value > 0 ? value : DEFAULT_TABLE_COLUMN_WIDTH);
  const weightSum = weights.reduce((sum, value) => sum + value, 0);
  const widths = weights.map((value) => Math.max(minimum, Math.round((value / weightSum) * safeTotal)));
  let difference = safeTotal - widths.reduce((sum, value) => sum + value, 0);

  while (difference !== 0) {
    let changed = false;
    for (let index = widths.length - 1; index >= 0 && difference !== 0; index -= 1) {
      if (difference < 0 && widths[index] <= minimum) continue;
      widths[index] += difference > 0 ? 1 : -1;
      difference += difference > 0 ? -1 : 1;
      changed = true;
    }
    if (!changed) break;
  }

  return widths;
}

function getResizeColumnInfo(state: EditorState, cell: number) {
  const $cell = state.doc.resolve(cell);
  const table = $cell.node(-1);
  const map = TableMap.get(table);
  const start = $cell.start(-1);
  const nodeAfter = $cell.nodeAfter;
  if (!nodeAfter) return null;

  return {
    col: map.colCount($cell.pos - start) + nodeAfter.attrs.colspan - 1,
    map,
    start,
    table,
  };
}

function getCurrentColWidth(
  view: EditorView,
  cellPos: number,
  { colspan, colwidth }: { colspan: number; colwidth?: number[] | null },
) {
  const width = colwidth?.[colwidth.length - 1];
  if (width) return width;

  const dom = view.domAtPos(cellPos);
  const cellElement = dom.node.childNodes[dom.offset];
  let domWidth = isCrossRealmHTMLElement(cellElement) ? cellElement.offsetWidth : 0;
  let parts = Math.max(1, colspan);

  if (colwidth) {
    for (let index = 0; index < colspan; index += 1) {
      const partWidth = colwidth[index];
      if (partWidth) {
        domWidth -= partWidth;
        parts -= 1;
      }
    }
  }

  return domWidth / Math.max(1, parts);
}

function domCellAround(view: EditorView, target: EventTarget | null) {
  let node = isCrossRealmNode(target) ? target : null;

  while (node && node.nodeName !== "TD" && node.nodeName !== "TH") {
    const element = isCrossRealmElement(node) ? node : null;
    if (element?.classList.contains("ProseMirror")) return null;
    node = node.parentNode;
  }

  return isCrossRealmHTMLElement(node) ? node : null;
}

function edgeCell(view: EditorView, event: MouseEvent, side: "left" | "right", handleWidth: number) {
  const offset = side === "right" ? -handleWidth : handleWidth;
  const found = view.posAtCoords({
    left: event.clientX + offset,
    top: event.clientY,
  });
  if (!found) return -1;

  const $cell = cellAround(view.state.doc.resolve(found.pos));
  if (!$cell) return -1;
  if (side === "right") return $cell.pos;

  const map = TableMap.get($cell.node(-1));
  const start = $cell.start(-1);
  const index = map.map.indexOf($cell.pos - start);
  return index % map.width === 0 ? -1 : start + map.map[index - 1];
}

let handleHoverTimer: number | null = null;
let handleHoverWindow: Window | null = null;
let pendingHandleCell = -1;

function clearHandleHoverTimer() {
  if (handleHoverTimer !== null) {
    handleHoverWindow?.clearTimeout(handleHoverTimer);
    handleHoverTimer = null;
  }
  handleHoverWindow = null;
  pendingHandleCell = -1;
}

function updateHandle(view: EditorView, value: number) {
  view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setHandle: value }));
}

function handleMouseMove(view: EditorView, event: MouseEvent, handleWidth: number, lastColumnResizable: boolean) {
  if (!view.editable) return;

  const pluginState = columnResizingPluginKey.getState(view.state);
  if (!pluginState || pluginState.dragging) return;

  const target = domCellAround(view, event.target);
  let cell = -1;

  if (target) {
    const { left, right } = target.getBoundingClientRect();
    if (event.clientX - left <= handleWidth) cell = edgeCell(view, event, "left", handleWidth);
    else if (right - event.clientX <= handleWidth) cell = edgeCell(view, event, "right", handleWidth);
  }

  if (cell !== -1) {
    const info = getResizeColumnInfo(view.state, cell);
    if (info && normalizeTableWidthMode(info.table.attrs.widthMode) === "responsive" && info.col === info.map.width - 1) {
      cell = -1;
    }
  }

  if (cell === pluginState.activeHandle) {
    clearHandleHoverTimer();
    return;
  }

  if (cell === -1) {
    clearHandleHoverTimer();
    if (pluginState.activeHandle !== -1) {
      updateHandle(view, -1);
    }
    return;
  }

  if (!lastColumnResizable) {
    const $cell = view.state.doc.resolve(cell);
    const table = $cell.node(-1);
    const map = TableMap.get(table);
    const tableStart = $cell.start(-1);
    const nodeAfter = $cell.nodeAfter;
    if (!nodeAfter) return;

    if (map.colCount($cell.pos - tableStart) + nodeAfter.attrs.colspan - 1 === map.width - 1) {
      clearHandleHoverTimer();
      if (pluginState.activeHandle !== -1) {
        updateHandle(view, -1);
      }
      return;
    }
  }

  if (pendingHandleCell === cell) return;

  clearHandleHoverTimer();
  pendingHandleCell = cell;
  const ownerWindow = view.dom.ownerDocument.defaultView;
  if (!ownerWindow) return;
  handleHoverWindow = ownerWindow;
  handleHoverTimer = ownerWindow.setTimeout(() => {
    handleHoverTimer = null;
    pendingHandleCell = -1;
    updateHandle(view, cell);
  }, 100);
}

function handleMouseLeave(view: EditorView) {
  clearHandleHoverTimer();
  if (!view.editable) return;

  const pluginState = columnResizingPluginKey.getState(view.state);
  if (pluginState && pluginState.activeHandle > -1 && !pluginState.dragging) {
    updateHandle(view, -1);
  }
}

function updateColumnWidths(
  view: EditorView,
  cell: number,
  widthsByColumn: ReadonlyMap<number, number>,
  columnRatios?: number[],
) {
  const info = getResizeColumnInfo(view.state, cell);
  if (!info) return;
  const { map, start, table } = info;
  const tr = view.state.tr;
  const seenCellPositions = new Set<number>();

  for (const pos of map.map) {
    if (seenCellPositions.has(pos)) continue;
    seenCellPositions.add(pos);
    const cellNode = table.nodeAt(pos);
    if (!cellNode) continue;

    const attrs = cellNode.attrs;
    const colwidth = attrs.colwidth ? attrs.colwidth.slice() : Array.from({ length: attrs.colspan }, () => 0);
    const cellStartColumn = map.colCount(pos);
    let changed = false;
    for (let index = 0; index < attrs.colspan; index += 1) {
      const width = widthsByColumn.get(cellStartColumn + index);
      if (width === undefined || colwidth[index] === width) continue;
      colwidth[index] = width;
      changed = true;
    }
    if (!changed) continue;

    tr.setNodeMarkup(start + pos, null, {
      ...attrs,
      colwidth,
    });
  }

  if (columnRatios) {
    tr.setNodeMarkup(start - 1, undefined, {
      ...table.attrs,
      widthMode: "responsive",
      columnRatios: normalizeColumnRatios(columnRatios, map.width),
    });
  }

  if (tr.docChanged) view.dispatch(tr);
}

function updateColumnWidth(view: EditorView, cell: number, width: number) {
  const info = getResizeColumnInfo(view.state, cell);
  if (!info) return;
  updateColumnWidths(view, cell, new Map([[info.col, width]]));
}

function getActiveDragging(state: EditorState): DynamicColumnDragging | null {
  const dragging = columnResizingPluginKey.getState(state)?.dragging;
  return dragging ? (dragging as DynamicColumnDragging) : null;
}

function getColumnResizeGhost(view: EditorView) {
  const doc = view.dom.ownerDocument;
  let ghost = doc.querySelector<HTMLDivElement>("[data-ueditor-column-resize-ghost]");
  if (!ghost) {
    ghost = doc.createElement("div");
    ghost.setAttribute("data-ueditor-column-resize-ghost", "");
    ghost.style.position = "fixed";
    ghost.style.zIndex = "99999";
    ghost.style.pointerEvents = "none";
    ghost.style.width = "2px";
    ghost.style.backgroundColor = "var(--primary, #2563eb)";
    ghost.style.opacity = "0.5";
    ghost.style.borderRadius = "9999px";
    ghost.style.boxShadow = "0 0 0 1px color-mix(in oklch, var(--background, #fff) 80%, transparent)";
    ghost.style.transform = "translateX(-1px)";
    ghost.style.willChange = "left";
    doc.body.appendChild(ghost);
  }

  return ghost;
}

function hideColumnResizeGhost(view: EditorView) {
  view.dom.ownerDocument.querySelector("[data-ueditor-column-resize-ghost]")?.remove();
}

function getTableElementAtCell(view: EditorView, cell: number) {
  const $cell = view.state.doc.resolve(cell);
  let dom: Node | null = view.domAtPos($cell.start(-1)).node;
  while (dom && dom.nodeName !== "TABLE") dom = dom.parentNode;
  return isCrossRealmTable(dom) ? dom : null;
}

function showColumnResizeGhost(view: EditorView, cell: number, dragging: DynamicColumnDragging, width: number) {
  const table = getTableElementAtCell(view, cell);
  if (!table) return;

  const rect = table.getBoundingClientRect();
  const left = dragging.startX + width - dragging.startWidth;
  const ghost = getColumnResizeGhost(view);
  ghost.style.left = `${left}px`;
  ghost.style.top = `${rect.top}px`;
  ghost.style.height = `${rect.height}px`;
}

function handleMouseDown(
  view: EditorView,
  event: MouseEvent,
  cellMinWidth: number,
) {
  clearHandleHoverTimer();
  if (!view.editable) return false;

  const win = view.dom.ownerDocument.defaultView ?? window;
  const pluginState = columnResizingPluginKey.getState(view.state);
  if (!pluginState || pluginState.activeHandle === -1 || pluginState.dragging) return false;

  const cell = view.state.doc.nodeAt(pluginState.activeHandle);
  if (!cell) return false;

  const resizeInfo = getResizeColumnInfo(view.state, pluginState.activeHandle);
  if (!resizeInfo) return false;

  const attrs = cell.attrs as { colspan?: number; colwidth?: number[] | null };
  let width = getCurrentColWidth(view, pluginState.activeHandle, {
    colspan: attrs.colspan ?? 1,
    colwidth: attrs.colwidth,
  });
  const minWidth = getColumnResizeMinWidth(cellMinWidth);
  let responsiveColumnWidths: number[] | undefined;
  let neighborStartWidth: number | undefined;

  if (normalizeTableWidthMode(resizeInfo.table.attrs.widthMode) === "responsive") {
    if (resizeInfo.col >= resizeInfo.map.width - 1) return false;

    const storedRatios = getTableColumnRatios(resizeInfo.table);
    const legacyWidths = getLegacyTableColumnWeights(resizeInfo.table, DEFAULT_TABLE_COLUMN_WIDTH);
    const storedTotal = legacyWidths.reduce((sum, value) => sum + value, 0);
    const tableElement = getTableElementAtCell(view, pluginState.activeHandle);
    const renderedWidth = tableElement?.getBoundingClientRect().width || storedTotal;
    responsiveColumnWidths = normalizeColumnWidthsToTotal(storedRatios, renderedWidth, minWidth);
    width = responsiveColumnWidths[resizeInfo.col];
    neighborStartWidth = responsiveColumnWidths[resizeInfo.col + 1];
  }

  const dragging: DynamicColumnDragging = {
    startX: event.clientX,
    startWidth: width,
    minWidth,
    ...(responsiveColumnWidths
      ? {
          columnIndex: resizeInfo.col,
          responsiveColumnWidths,
          neighborStartWidth,
        }
      : null),
  };

  view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setDragging: dragging }));

  function finish(nextEvent: MouseEvent) {
    win.removeEventListener("mouseup", finish);
    win.removeEventListener("mousemove", move);

    const activeDragging = getActiveDragging(view.state);
    const activeHandle = columnResizingPluginKey.getState(view.state)?.activeHandle ?? -1;
    if (activeDragging && activeHandle > -1) {
      const nextWidth = getDraggedWidth(activeDragging, nextEvent);
      if (
        activeDragging.responsiveColumnWidths
        && activeDragging.columnIndex !== undefined
        && activeDragging.neighborStartWidth !== undefined
      ) {
        const nextColumnWidths = activeDragging.responsiveColumnWidths.slice();
        nextColumnWidths[activeDragging.columnIndex] = nextWidth;
        nextColumnWidths[activeDragging.columnIndex + 1] = (
          activeDragging.startWidth + activeDragging.neighborStartWidth - nextWidth
        );
        updateColumnWidths(
          view,
          activeHandle,
          new Map(nextColumnWidths.map((columnWidth, index) => [index, columnWidth])),
          normalizeColumnRatios(nextColumnWidths, nextColumnWidths.length),
        );
      } else {
        updateColumnWidth(view, activeHandle, nextWidth);
      }
      view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setDragging: null }));
    }
    hideColumnResizeGhost(view);
  }

  function move(nextEvent: MouseEvent) {
    if (!nextEvent.buttons) return finish(nextEvent);

    const activeDragging = getActiveDragging(view.state);
    const activeHandle = columnResizingPluginKey.getState(view.state)?.activeHandle ?? -1;
    if (activeDragging && activeHandle > -1) {
      showColumnResizeGhost(view, activeHandle, activeDragging, getDraggedWidth(activeDragging, nextEvent));
    }
  }

  showColumnResizeGhost(view, pluginState.activeHandle, dragging, width);
  win.addEventListener("mouseup", finish);
  win.addEventListener("mousemove", move);
  event.preventDefault();
  return true;
}

function handleDecorations(state: EditorState, cell: number, ownerDocument: Document | null) {
  if (!ownerDocument) return DecorationSet.empty;
  const decorations = [];
  const $cell = state.doc.resolve(cell);
  const table = $cell.node(-1);
  if (!table) return DecorationSet.empty;

  const map = TableMap.get(table);
  const start = $cell.start(-1);
  const nodeAfter = $cell.nodeAfter;
  if (!nodeAfter) return DecorationSet.empty;

  const col = map.colCount($cell.pos - start) + nodeAfter.attrs.colspan - 1;
  // A responsive table has no resizable outer-right column edge. Rendering the
  // regular handle there would extend 5px beyond the table and make the
  // overflow-auto wrapper show a horizontal scrollbar.
  if (normalizeTableWidthMode(table.attrs.widthMode) === "responsive" && col === map.width - 1) {
    return DecorationSet.empty;
  }

  for (let row = 0; row < map.height; row += 1) {
    const index = col + row * map.width;
    if (
      (col === map.width - 1 || map.map[index] !== map.map[index + 1])
      && (row === 0 || map.map[index] !== map.map[index - map.width])
    ) {
      const cellPos = map.map[index];
      const cellNode = table.nodeAt(cellPos);
      if (!cellNode) continue;

      const pos = start + cellPos + cellNode.nodeSize - 1;
      const dom = ownerDocument.createElement("div");
      dom.className = "column-resize-handle";

      if (columnResizingPluginKey.getState(state)?.dragging) {
        decorations.push(Decoration.node(start + cellPos, start + cellPos + cellNode.nodeSize, { class: "column-resize-dragging" }));
      }

      decorations.push(Decoration.widget(pos, dom));
    }
  }

  return DecorationSet.create(state.doc, decorations);
}

export function dynamicColumnResizing({
  handleWidth = 5,
  cellMinWidth = MIN_RESIZED_TABLE_COLUMN_WIDTH,
  defaultCellMinWidth = DEFAULT_TABLE_COLUMN_WIDTH,
  View = UEditorTableView,
  lastColumnResizable = true,
}: ColumnResizingOptions = {}) {
  let ownerDocument: Document | null = null;
  const plugin = new Plugin({
    key: columnResizingPluginKey,
    state: {
      init(_, state) {
        const nodeViews = plugin.spec.props?.nodeViews as Record<string, (node: ProseMirrorNode, view: EditorView) => NodeView> | undefined;
        const tableName = tableNodeTypes(state.schema).table.name;
        if (View && nodeViews) {
          nodeViews[tableName] = (node, view) => {
            ownerDocument = view.dom.ownerDocument;
            return new View(node, defaultCellMinWidth, view);
          };
        }
        return new ResizeState(-1, false);
      },
      apply(tr, prev: ResizeState) {
        return prev.apply(tr);
      },
    },
    props: {
      attributes: (state): Record<string, string> => {
        const pluginState = columnResizingPluginKey.getState(state);
        return pluginState && pluginState.activeHandle > -1 ? { class: "resize-cursor" } : {};
      },
      handleDOMEvents: {
        mousemove: (view, event) => {
          handleMouseMove(view, event as MouseEvent, handleWidth, lastColumnResizable);
        },
        mouseleave: (view) => {
          handleMouseLeave(view);
        },
        mousedown: (view, event) => handleMouseDown(view, event as MouseEvent, cellMinWidth),
      },
      decorations: (state) => {
        const pluginState = columnResizingPluginKey.getState(state);
        if (pluginState && pluginState.activeHandle > -1) {
          return handleDecorations(state, pluginState.activeHandle, ownerDocument);
        }
        return undefined;
      },
      nodeViews: {},
    },
  });

  return plugin;
}
