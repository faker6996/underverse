import { DEFAULT_TABLE_ROW_HEIGHT, MIN_TABLE_ROW_HEIGHT } from "./table-dom-utils";
import {
  clampResponsiveTableWidthBp,
  formatBasisPointsAsPercentage,
  normalizeColumnRatios,
  parseColumnRatios,
  parsePercentageToBasisPoints,
  resolveResponsiveTableOffsetBp,
  TABLE_WIDTH_BASIS_POINTS,
} from "./table-width-model";
import { sanitizeUEditorUrl } from "./url-safety";

const BLOCKED_PREVIEW_ELEMENTS = new Set(["SCRIPT", "IFRAME", "OBJECT", "EMBED", "LINK", "META", "BASE", "STYLE"]);
const UNSAFE_INLINE_STYLE_RE = /(?:url\s*\(|expression\s*\(|@import|-moz-binding)/i;

export function isSafeUEditorSourceHtml(html: string, ownerDocument?: Document | null) {
  const sourceDocument = ownerDocument ?? (typeof document !== "undefined" ? document : null);
  if (!sourceDocument) return false;
  const container = sourceDocument.createElement("div");
  container.innerHTML = html;

  for (const element of Array.from(container.querySelectorAll<HTMLElement>("*"))) {
    if (BLOCKED_PREVIEW_ELEMENTS.has(element.tagName)) return false;
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith("on") || name === "srcdoc") return false;
    }
    const style = element.getAttribute("style");
    if (style && UNSAFE_INLINE_STYLE_RE.test(style)) return false;

    const isFileCard = element.getAttribute("data-type") === "file-card";
    const urlAttributes: Array<[string, "link" | "image" | "file"]> = [
      ["href", isFileCard ? "file" : "link"],
      ["src", "image"],
      ["data-src", isFileCard ? "file" : "image"],
      ["data-url", "link"],
      ["data-image", "image"],
    ];
    for (const [name, kind] of urlAttributes) {
      if (element.hasAttribute(name) && !sanitizeUEditorUrl(element.getAttribute(name) ?? "", kind)) return false;
    }
  }
  return true;
}

function sanitizePreviewContainer(container: HTMLElement) {
  for (const element of Array.from(container.querySelectorAll<HTMLElement>("*"))) {
    if (BLOCKED_PREVIEW_ELEMENTS.has(element.tagName)) {
      element.remove();
      continue;
    }

    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith("on") || name === "srcdoc") {
        element.removeAttribute(attribute.name);
      }
    }

    const style = element.getAttribute("style");
    if (style && UNSAFE_INLINE_STYLE_RE.test(style)) element.removeAttribute("style");

    const isFileCard = element.getAttribute("data-type") === "file-card";
    const urlAttributes: Array<[string, "link" | "image" | "file"]> = [
      ["href", isFileCard ? "file" : "link"],
      ["src", "image"],
      ["data-src", isFileCard ? "file" : "image"],
      ["data-url", "link"],
      ["data-image", "image"],
    ];
    for (const [name, kind] of urlAttributes) {
      if (!element.hasAttribute(name)) continue;
      const safeUrl = sanitizeUEditorUrl(element.getAttribute(name) ?? "", kind);
      if (safeUrl) element.setAttribute(name, safeUrl);
      else element.removeAttribute(name);
    }
    if (element.tagName === "A" && element.getAttribute("target") === "_blank") {
      element.setAttribute("rel", "noopener noreferrer");
    }
  }
}

const DEFAULT_TABLE_COLUMN_WIDTH = 100;
const TIPTAP_TABLE_MIN_COLUMN_WIDTH = 25;

function parsePixelWidth(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = String(value).match(/(?:^|[\s:])(\d+(?:\.\d+)?)px\b/i) ?? String(value).match(/^(\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const parsed = Number.parseFloat(match[1] ?? match[0]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

function parseStyleWidth(style: CSSStyleDeclaration) {
  return parsePixelWidth(style.width) ?? parsePixelWidth(style.minWidth);
}

function parseStyleHeight(style: CSSStyleDeclaration) {
  return parsePixelWidth(style.height) ?? parsePixelWidth(style.minHeight);
}

function getCellColspan(cell: HTMLTableCellElement) {
  return Math.max(1, cell.colSpan || Number.parseInt(cell.getAttribute("colspan") || "1", 10) || 1);
}

function getCellWidths(cell: HTMLTableCellElement): number[] | null {
  const dataColwidth = cell.getAttribute("data-colwidth") || cell.getAttribute("colwidth");
  if (dataColwidth) {
    const widths = dataColwidth
      .split(/[,\s]+/)
      .map((part) => parsePixelWidth(part))
      .filter((width): width is number => typeof width === "number");
    if (widths.length > 0) return widths;
  }

  const width = parsePixelWidth(cell.getAttribute("width")) ?? parseStyleWidth(cell.style);
  if (!width) return null;

  const colspan = getCellColspan(cell);
  return Array.from({ length: colspan }, () => Math.max(DEFAULT_TABLE_COLUMN_WIDTH, Math.round(width / colspan)));
}

function getColumnCount(table: HTMLTableElement) {
  const colCount = table.querySelectorAll("colgroup > col").length;
  if (colCount > 0) return colCount;

  return Math.max(
    0,
    ...Array.from(table.rows).map((row) =>
      Array.from(row.cells).reduce((count, cell) => count + getCellColspan(cell), 0),
    ),
  );
}

function resolveColumnWidths(table: HTMLTableElement) {
  const columnCount = getColumnCount(table);
  if (columnCount <= 0) return [];

  const widths = Array.from({ length: columnCount }, () => DEFAULT_TABLE_COLUMN_WIDTH);
  const cols = Array.from(table.querySelectorAll<HTMLTableColElement>("colgroup > col"));

  cols.slice(0, columnCount).forEach((col, index) => {
    const width = parsePixelWidth(col.getAttribute("width")) ?? parseStyleWidth(col.style);
    if (width && width > TIPTAP_TABLE_MIN_COLUMN_WIDTH) {
      widths[index] = width;
    }
  });

  Array.from(table.rows).forEach((row) => {
    let columnIndex = 0;
    Array.from(row.cells).forEach((cell) => {
      const cellWidths = getCellWidths(cell);
      if (cellWidths) {
        cellWidths.slice(0, getCellColspan(cell)).forEach((width, offset) => {
          if (width > TIPTAP_TABLE_MIN_COLUMN_WIDTH && columnIndex + offset < widths.length) {
            widths[columnIndex + offset] = width;
          }
        });
      }
      columnIndex += getCellColspan(cell);
    });
  });

  return widths;
}

function setStyleProperty(element: HTMLElement, property: string, value: string) {
  element.style.setProperty(property, value);
}

function resolveExplicitRowHeight(row: HTMLTableRowElement) {
  const explicitRowHeight = parsePixelWidth(row.getAttribute("data-row-height")) ?? parseStyleHeight(row.style);
  if (explicitRowHeight) return Math.max(MIN_TABLE_ROW_HEIGHT, explicitRowHeight);

  const cellHeight = Array.from(row.cells).reduce((maxHeight, cell) => {
    const height = parsePixelWidth(cell.getAttribute("height")) ?? parseStyleHeight(cell.style);
    return height ? Math.max(maxHeight, height) : maxHeight;
  }, 0);

  return cellHeight ? Math.max(MIN_TABLE_ROW_HEIGHT, cellHeight) : DEFAULT_TABLE_ROW_HEIGHT;
}

function normalizePreviewRowHeight(row: HTMLTableRowElement) {
  const rowHeight = resolveExplicitRowHeight(row);

  row.style.height = `${rowHeight}px`;
  row.style.minHeight = `${rowHeight}px`;

  Array.from(row.cells).forEach((cell) => {
    cell.style.height = `${rowHeight}px`;
    cell.style.minHeight = `${rowHeight}px`;
  });
}

function normalizePreviewTable(table: HTMLTableElement) {
  const widths = resolveColumnWidths(table);
  if (widths.length === 0) return;
  const storedMode = table.getAttribute("data-table-width-mode");
  const responsive = storedMode === "responsive"
    || storedMode === "full"
    || parsePercentageToBasisPoints(table.style.width) !== null;
  const storedRatios = parseColumnRatios(table.getAttribute("data-table-column-ratios"));
  const columnRatios = normalizeColumnRatios(
    storedRatios?.length === widths.length ? storedRatios : widths,
    widths.length,
  );
  const widthBp = responsive
    ? Number(table.getAttribute("data-table-width-bp"))
      || parsePercentageToBasisPoints(table.getAttribute("data-table-width") ?? table.style.width)
      || TABLE_WIDTH_BASIS_POINTS
    : TABLE_WIDTH_BASIS_POINTS;
  const safeWidthBp = clampResponsiveTableWidthBp(widthBp);
  const offsetBp = responsive
    ? Number(table.getAttribute("data-table-offset-bp"))
      || parsePercentageToBasisPoints(table.getAttribute("data-table-offset") ?? table.style.marginLeft)
      || 0
    : 0;
  const safeOffsetBp = resolveResponsiveTableOffsetBp(safeWidthBp, null, offsetBp);

  let colgroup = table.querySelector("colgroup");
  if (!colgroup) {
    colgroup = document.createElement("colgroup");
    table.insertBefore(colgroup, table.firstChild);
  }

  while (colgroup.children.length < widths.length) {
    colgroup.appendChild(document.createElement("col"));
  }

  const tableWidth = widths.reduce((sum, width) => sum + width, 0);
  Array.from(colgroup.children).forEach((child, index) => {
    if (child.tagName.toLowerCase() !== "col") return;
    const col = child as HTMLTableColElement;
    if (index >= widths.length) {
      child.remove();
      return;
    }
    col.style.width = responsive ? formatBasisPointsAsPercentage(columnRatios[index]) : `${widths[index]}px`;
    col.style.minWidth = responsive ? "" : `${widths[index]}px`;
    col.setAttribute("width", String(widths[index]));
  });

  setStyleProperty(table, "width", responsive ? formatBasisPointsAsPercentage(safeWidthBp) : `${tableWidth}px`);
  setStyleProperty(table, "min-width", responsive ? `${widths.length * TIPTAP_TABLE_MIN_COLUMN_WIDTH}px` : `${tableWidth}px`);
  setStyleProperty(table, "table-layout", "fixed");
  if (responsive) {
    table.setAttribute("data-table-width-mode", "responsive");
    table.setAttribute("data-table-width-bp", String(safeWidthBp));
    table.setAttribute("data-table-offset-bp", String(safeOffsetBp));
    table.setAttribute("data-table-column-ratios", columnRatios.join(","));
    setStyleProperty(table, "margin-left", formatBasisPointsAsPercentage(safeOffsetBp));
    setStyleProperty(table, "margin-right", "auto");
  }

  Array.from(table.rows).forEach((row) => {
    let columnIndex = 0;
    normalizePreviewRowHeight(row);

    Array.from(row.cells).forEach((cell) => {
      const colspan = getCellColspan(cell);
      const cellWidth = widths.slice(columnIndex, columnIndex + colspan).reduce((sum, width) => sum + width, 0);
      const cellRatio = columnRatios.slice(columnIndex, columnIndex + colspan).reduce((sum, ratio) => sum + ratio, 0);
      if (cellWidth > 0) {
        cell.style.width = responsive ? formatBasisPointsAsPercentage(cellRatio) : `${cellWidth}px`;
        cell.style.minWidth = responsive ? "" : `${cellWidth}px`;
      }
      columnIndex += colspan;
    });
  });
}

export function prepareUEditorPreviewHtml(html: string, ownerDocument?: Document | null) {
  const previewDocument = ownerDocument ?? (typeof document !== "undefined" ? document : null);
  if (!previewDocument || !html) return html;

  const container = previewDocument.createElement("div");
  container.innerHTML = html;
  sanitizePreviewContainer(container);
  container.querySelectorAll("table").forEach((table) => normalizePreviewTable(table));
  return container.innerHTML;
}
