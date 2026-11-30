import type { JSONContent } from "@tiptap/core";
import {
  clampResponsiveTableWidthBp,
  DEFAULT_RESPONSIVE_TABLE_WIDTH_BP,
  normalizeColumnRatios,
  parseColumnRatios,
  parsePercentageToBasisPoints,
  resolveResponsiveTableOffsetBp,
} from "./table-width-model.ts";
import { isCrossRealmHTMLElement, isCrossRealmTable, isCrossRealmTableCell } from "./table-dom-utils.ts";

type ClipboardDataLike = {
  getData: (type: string) => string;
};

type ClipboardStyleDeclarations = Map<string, string>;
type ClipboardStyleMap = Map<string, ClipboardStyleDeclarations>;

type ClipboardTableCellAttrs = {
  backgroundColor?: string;
  borderColor?: string;
  borderStyle?: string;
  borderWidth?: string;
  cellId?: string;
  numberFormat?: string;
  formula?: string;
  computedValue?: string;
  rawValue?: string;
  colspan?: number;
  rowspan?: number;
  colwidth?: number[];
  textAlign?: ClipboardTextAlign;
  verticalAlign?: "top" | "middle" | "bottom";
};

type ClipboardTextAlign = "left" | "center" | "right" | "justify";

type ClipboardTextSegment = {
  text: string;
  marks?: JSONContent["marks"];
  /** Alignment of the block element (p/div/li/h*) the text came from, if it declared one. */
  align?: ClipboardTextAlign;
};

type ClipboardTableCell = {
  text: string;
  isHeader: boolean;
  attrs?: ClipboardTableCellAttrs;
  segments?: ClipboardTextSegment[];
  textColor?: string;
};

type ClipboardTableRow = {
  cells: ClipboardTableCell[];
  attrs?: {
    rowHeight?: number;
  };
};

type ClipboardTableLayout = {
  widthBp?: number;
  offsetBp?: number;
  columnRatios?: number[] | null;
};

const DEFAULT_HTML_TABLE_CELL_BACKGROUND_COLOR = "#ffffff";
const DEFAULT_HTML_TABLE_TEXT_COLOR = "#000000";

function getClipboardData(dataTransfer: ClipboardDataLike, type: string) {
  try {
    return dataTransfer.getData(type) ?? "";
  } catch {
    return "";
  }
}

export function hasClipboardHtmlTable(dataTransfer: ClipboardDataLike) {
  return /<table(?:\s|>)/i.test(getClipboardData(dataTransfer, "text/html"));
}

function extractClipboardHtmlFragment(html: string) {
  const startMarker = "<!--StartFragment-->";
  const endMarker = "<!--EndFragment-->";
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);

  if (start >= 0 && end > start) {
    return html.slice(start + startMarker.length, end);
  }

  return html;
}

function hasMeaningfulContentOutsideTable(container: HTMLElement) {
  const clone = container.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("table, style, script, meta, link").forEach((element) => element.remove());

  const remainingText = (clone.textContent ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\u200b/g, "")
    .trim();
  if (remainingText) return true;

  return !!clone.querySelector("img, video, audio, iframe, object, embed, svg, canvas, hr, input, textarea, select, button");
}

function normalizeClipboardCellText(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n+$/g, "")
    .replace(/^\n+/g, "")
    .trim();
}

function parseStyleDeclarations(styleText: string | null | undefined): ClipboardStyleDeclarations {
  const declarations: ClipboardStyleDeclarations = new Map();
  if (!styleText) return declarations;

  for (const declaration of styleText.split(";")) {
    const separatorIndex = declaration.indexOf(":");
    if (separatorIndex <= 0) continue;

    const property = declaration.slice(0, separatorIndex).trim().toLowerCase();
    const value = cleanStyleValue(declaration.slice(separatorIndex + 1));
    if (!property || !value) continue;

    declarations.set(property, value);
  }

  return declarations;
}

function mergeStyleDeclarations(...sources: Array<ClipboardStyleDeclarations | null | undefined>) {
  const declarations: ClipboardStyleDeclarations = new Map();

  for (const source of sources) {
    if (!source) continue;
    for (const [property, value] of source.entries()) {
      declarations.set(property, value);
    }
  }

  return declarations;
}

function extractCssClassNames(selectorText: string) {
  const classNames = new Set<string>();
  const classNamePattern = /\.([_a-zA-Z-][\w-]*)/g;
  let match: RegExpExecArray | null;

  while ((match = classNamePattern.exec(selectorText)) !== null) {
    classNames.add(match[1]);
  }

  return classNames;
}

export function parseClipboardCssClassStyles(doc: Document): ClipboardStyleMap {
  const styleMap: ClipboardStyleMap = new Map();

  for (const styleElement of Array.from(doc.querySelectorAll("style"))) {
    const cssText = (styleElement.textContent ?? "")
      .replace(/<!--|-->/g, "")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    const rulePattern = /([^{}]+)\{([^{}]*)\}/g;
    let match: RegExpExecArray | null;

    while ((match = rulePattern.exec(cssText)) !== null) {
      const classNames = extractCssClassNames(match[1]);
      // Bare element selectors such as Excel's `td { font-family:Calibri; vertical-align:bottom }`.
      const tagNames = match[1]
        .split(",")
        .map((selector) => selector.trim())
        .filter((selector) => /^[a-z][a-z0-9]*$/i.test(selector));
      if (classNames.size === 0 && tagNames.length === 0) continue;

      const declarations = parseStyleDeclarations(match[2]);
      if (declarations.size === 0) continue;

      for (const className of classNames) {
        styleMap.set(className, mergeStyleDeclarations(styleMap.get(className), declarations));
      }
      for (const tagName of tagNames) {
        const key = getTagStyleKey(tagName);
        styleMap.set(key, mergeStyleDeclarations(styleMap.get(key), declarations));
      }
    }
  }

  return styleMap;
}

function getTagStyleKey(tagName: string) {
  // Class names cannot contain spaces, so this key never collides with a class entry.
  return `tag ${tagName.toUpperCase()}`;
}

function getElementStyleDeclarations(element: HTMLElement, styleMap: ClipboardStyleMap) {
  const tagDeclarations = styleMap.get(getTagStyleKey(element.tagName));
  const classDeclarations = Array.from(element.classList).map((className) => styleMap.get(className));
  const inlineDeclarations = parseStyleDeclarations(element.getAttribute("style"));
  // CSS precedence: element rules < class rules < inline style.
  return mergeStyleDeclarations(tagDeclarations, ...classDeclarations, inlineDeclarations);
}

function cleanStyleValue(value: string | null | undefined) {
  const normalized = value?.trim();
  if (!normalized) return null;
  if (/[\0<>;{}]/.test(normalized)) return null;
  if (/\b(?:expression|url|(?:repeating-)?(?:linear|radial|conic)-gradient)\s*\(/i.test(normalized)) return null;
  return normalized;
}

function normalizeColorValue(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  if (!normalized) return null;
  if (/^(?:auto|inherit|initial|none|transparent|unset)$/i.test(normalized)) return null;
  return normalized;
}

function normalizeTextColorValue(value: string | null | undefined) {
  const normalized = normalizeColorValue(value);
  if (!normalized) return null;
  if (/^(?:automatic|windowtext|black|#000|#000000|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))$/i.test(normalized)) {
    return DEFAULT_HTML_TABLE_TEXT_COLOR;
  }
  return normalized;
}

function isWhiteColor(value: string | null | undefined) {
  if (!value) return false;
  return /^(?:white|#fff|#ffffff|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))$/i.test(value.trim());
}

function parseCssColorRgb(value: string | null | undefined) {
  const normalized = normalizeColorValue(value);
  if (!normalized) return null;

  const lowerColor = normalized.toLowerCase();
  if (lowerColor === "white") return { r: 255, g: 255, b: 255 };
  if (lowerColor === "black") return { r: 0, g: 0, b: 0 };

  const hexMatch = lowerColor.match(/^#([\da-f]{3}|[\da-f]{6})$/i);
  if (hexMatch) {
    const hex = hexMatch[1];
    const fullHex = hex.length === 3 ? hex.split("").map((part) => part + part).join("") : hex;

    return {
      r: Number.parseInt(fullHex.slice(0, 2), 16),
      g: Number.parseInt(fullHex.slice(2, 4), 16),
      b: Number.parseInt(fullHex.slice(4, 6), 16),
    };
  }

  const rgbMatch = lowerColor.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/);
  if (rgbMatch) {
    return {
      r: Math.max(0, Math.min(255, Number.parseFloat(rgbMatch[1]))),
      g: Math.max(0, Math.min(255, Number.parseFloat(rgbMatch[2]))),
      b: Math.max(0, Math.min(255, Number.parseFloat(rgbMatch[3]))),
    };
  }

  return null;
}

function getRelativeLuminance(value: string | null | undefined) {
  const rgb = parseCssColorRgb(value);
  if (!rgb) return null;

  const toLinear = (channel: number) => {
    const normalized = channel / 255;
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

function isLightTextColor(value: string | null | undefined) {
  const luminance = getRelativeLuminance(value);
  return luminance !== null && luminance >= 0.72;
}

function isDarkReadableBackground(value: string | null | undefined) {
  const luminance = getRelativeLuminance(value);
  return luminance !== null && luminance <= 0.45;
}

function splitCssTokens(value: string) {
  const tokens: string[] = [];
  let current = "";
  let depth = 0;

  for (const char of value) {
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);

    if (/\s/.test(char) && depth === 0) {
      if (current) {
        tokens.push(current);
        current = "";
      }
      continue;
    }

    current += char;
  }

  if (current) tokens.push(current);
  return tokens;
}

function extractColorFromShorthand(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  if (!normalized) return null;

  const explicitColor = normalized.match(/#[\da-f]{3,8}\b|rgba?\([^)]+\)|hsla?\([^)]+\)/i);
  if (explicitColor) return explicitColor[0];

  const ignoredKeywords = new Set([
    "border-box",
    "center",
    "contain",
    "content-box",
    "cover",
    "fixed",
    "inherit",
    "initial",
    "left",
    "local",
    "none",
    "no-repeat",
    "padding-box",
    "repeat",
    "repeat-x",
    "repeat-y",
    "right",
    "scroll",
    "top",
    "transparent",
    "unset",
  ]);

  return splitCssTokens(normalized).find((token) => !ignoredKeywords.has(token.toLowerCase())) ?? null;
}

function getBackgroundColor(styles: ClipboardStyleDeclarations) {
  return (
    normalizeColorValue(styles.get("background-color"))
    ?? normalizeColorValue(extractColorFromShorthand(styles.get("background")))
  );
}

const BORDER_STYLES = new Set([
  "dashed",
  "dotted",
  "double",
  "groove",
  "hidden",
  "inset",
  "none",
  "outset",
  "ridge",
  "solid",
]);

const BORDER_WIDTH_KEYWORDS = new Set(["medium", "thick", "thin"]);

function normalizeBorderStyle(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  if (!normalized) return null;

  const styles = splitCssTokens(normalized).filter((token) => BORDER_STYLES.has(token.toLowerCase()));
  const usefulStyles = styles.filter((style) => !/^(?:hidden|none)$/i.test(style));
  return usefulStyles.length > 0 ? usefulStyles.join(" ") : null;
}

function normalizeBorderWidth(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  if (!normalized) return null;

  const widths = splitCssTokens(normalized).filter((token) => {
    const lowerToken = token.toLowerCase();
    return BORDER_WIDTH_KEYWORDS.has(lowerToken) || /^\d*\.?\d+(?:px|pt|pc|in|cm|mm|em|rem)?$/i.test(token);
  });

  return widths.length > 0 ? widths.join(" ") : null;
}

function parseBorderShorthand(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  if (!normalized) return null;

  const tokens = splitCssTokens(normalized);
  let borderStyle: string | null = null;
  let borderWidth: string | null = null;
  const colorTokens: string[] = [];

  for (const token of tokens) {
    const lowerToken = token.toLowerCase();

    if (!borderStyle && BORDER_STYLES.has(lowerToken)) {
      borderStyle = lowerToken;
      continue;
    }

    if (
      !borderWidth
      && (BORDER_WIDTH_KEYWORDS.has(lowerToken) || /^\d*\.?\d+(?:px|pt|pc|in|cm|mm|em|rem)?$/i.test(token))
    ) {
      borderWidth = token;
      continue;
    }

    colorTokens.push(token);
  }

  if (borderStyle && /^(?:hidden|none)$/i.test(borderStyle)) return null;

  return {
    borderColor: normalizeColorValue(colorTokens.join(" ")),
    borderStyle,
    borderWidth,
  };
}

function getFirstParsedBorder(styles: ClipboardStyleDeclarations) {
  for (const property of ["border", "border-top", "border-right", "border-bottom", "border-left"]) {
    const border = parseBorderShorthand(styles.get(property));
    if (border) return border;
  }

  return null;
}

function getBorderAttrs(styles: ClipboardStyleDeclarations) {
  const parsedBorder = getFirstParsedBorder(styles);

  return {
    borderColor: normalizeColorValue(styles.get("border-color")) ?? parsedBorder?.borderColor ?? undefined,
    borderStyle: normalizeBorderStyle(styles.get("border-style")) ?? parsedBorder?.borderStyle ?? undefined,
    borderWidth: normalizeBorderWidth(styles.get("border-width")) ?? parsedBorder?.borderWidth ?? undefined,
  };
}

const TEXT_ALIGN_ALIASES: Record<string, ClipboardTextAlign> = {
  left: "left",
  start: "left",
  right: "right",
  end: "right",
  center: "center",
  centre: "center",
  middle: "center",
  "center-across": "center",
  "centre-across": "center",
  justify: "justify",
  "justify-all": "justify",
  distributed: "justify",
};

function normalizeTextAlignValue(value: string | null | undefined): ClipboardTextAlign | null {
  const normalized = cleanStyleValue(value)
    ?.replace(/!\s*important$/i, "")
    .trim()
    .toLowerCase()
    // Browser-prefixed values such as `-webkit-right` / `-moz-center`.
    .replace(/^-(?:webkit|moz|khtml|ms)-/, "");
  if (!normalized) return null;
  // `general` (Excel), `inherit`, `initial`, `match-parent`, ... defer to the next source.
  return TEXT_ALIGN_ALIASES[normalized] ?? null;
}

const ALIGN_ATTRIBUTE_TAGS = new Set([
  "TD",
  "TH",
  "TR",
  "TBODY",
  "THEAD",
  "TFOOT",
  "P",
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

const TEXT_BLOCK_TAGS = new Set(["P", "DIV", "LI", "H1", "H2", "H3", "H4", "H5", "H6"]);

/**
 * Text alignment declared directly on an element: CSS (class rules merged with inline style)
 * wins over UEditor's `data-text-align`, which wins over the legacy `align` attribute.
 * `<table align>` positions the table itself, so it never aligns cell text.
 */
function getElementOwnTextAlign(element: HTMLElement, styles: ClipboardStyleDeclarations) {
  return (
    normalizeTextAlignValue(styles.get("text-align"))
    ?? normalizeTextAlignValue(element.getAttribute("data-text-align"))
    ?? (ALIGN_ATTRIBUTE_TAGS.has(element.tagName) ? normalizeTextAlignValue(element.getAttribute("align")) : null)
  );
}

function normalizeVerticalAlignValue(value: string | null | undefined): ClipboardTableCellAttrs["verticalAlign"] | null {
  const normalized = cleanStyleValue(value)?.replace(/!\s*important$/i, "").trim().toLowerCase();
  if (normalized === "top" || normalized === "text-top") return "top";
  if (normalized === "middle" || normalized === "center") return "middle";
  if (normalized === "bottom" || normalized === "text-bottom") return "bottom";
  return null;
}

function getTableTextAlign(table: HTMLTableElement, styleMap: ClipboardStyleMap) {
  return normalizeTextAlignValue(getElementStyleDeclarations(table, styleMap).get("text-align"));
}

/** Alignment a row passes to its cells: its own, else its tbody/thead/tfoot, else the table's CSS. */
function getTableRowTextAlign(
  row: HTMLTableRowElement,
  styleMap: ClipboardStyleMap,
  tableTextAlign: ClipboardTextAlign | null,
) {
  const rowAlign = getElementOwnTextAlign(row, getElementStyleDeclarations(row, styleMap));
  if (rowAlign) return rowAlign;

  const section = row.parentElement;
  if (section && isCrossRealmHTMLElement(section) && /^(?:TBODY|THEAD|TFOOT)$/.test(section.tagName)) {
    const sectionAlign = getElementOwnTextAlign(section, getElementStyleDeclarations(section, styleMap));
    if (sectionAlign) return sectionAlign;
  }

  return tableTextAlign;
}

/** Shared single-value alignment of every text block in a cell, used when only one value fits a cell. */
function getUniformBlockTextAlign(cell: HTMLTableCellElement, styleMap: ClipboardStyleMap) {
  const aligns = new Set<ClipboardTextAlign | null>();

  const visit = (element: HTMLElement, inherited: ClipboardTextAlign | null) => {
    const own = TEXT_BLOCK_TAGS.has(element.tagName)
      ? getElementOwnTextAlign(element, getElementStyleDeclarations(element, styleMap))
      : null;
    const align = own ?? inherited;
    let hasBlockChild = false;

    for (const child of Array.from(element.children)) {
      if (isCrossRealmHTMLElement(child) && TEXT_BLOCK_TAGS.has(child.tagName)) {
        hasBlockChild = true;
        visit(child, align);
      }
    }

    if (!hasBlockChild && element !== cell && (element.textContent ?? "").replace(/\u00a0/g, " ").trim()) {
      aligns.add(align);
    }
  };

  visit(cell, null);
  return aligns.size === 1 ? Array.from(aligns)[0] : null;
}

/**
 * Effective text alignment of a clipboard table cell when the destination stores one value per
 * cell (e.g. pasting into an existing table): the cell's own or inherited alignment, else the
 * alignment shared by all of its text blocks.
 */
export function getClipboardTableCellTextAlign(cell: HTMLTableCellElement, styleMap: ClipboardStyleMap) {
  const row = cell.parentElement;
  const table = cell.closest("table");
  const inherited = row && isCrossRealmHTMLElement(row) && row.tagName === "TR"
    ? getTableRowTextAlign(row as HTMLTableRowElement, styleMap, table && isCrossRealmTable(table) ? getTableTextAlign(table, styleMap) : null)
    : null;

  return (
    getElementOwnTextAlign(cell, getElementStyleDeclarations(cell, styleMap))
    ?? inherited
    ?? getUniformBlockTextAlign(cell, styleMap)
  );
}

function parsePositiveInteger(value: string | null | undefined, max = 100) {
  if (!value) return null;

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return null;

  return Math.min(parsed, max);
}

function parseCssSize(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  if (!normalized) return null;

  const match = normalized.match(/^(\d+(?:\.\d+)?)(px|pt)?$/i);
  if (!match) return null;

  const amount = Number.parseFloat(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return Math.round(match[2]?.toLowerCase() === "pt" ? amount * (4 / 3) : amount);
}

function getCellWidth(cell: HTMLTableCellElement, styles: ClipboardStyleDeclarations, colspan: number) {
  if (colspan !== 1) return null;

  const width = parseCssSize(cell.getAttribute("data-colwidth") ?? cell.getAttribute("width") ?? styles.get("width"));
  return width ? [width] : null;
}

function getTableRowAttrs(row: HTMLTableRowElement, styles: ClipboardStyleDeclarations): ClipboardTableRow["attrs"] {
  const rowHeight = parseCssSize(
    row.getAttribute("data-row-height") ?? row.getAttribute("height") ?? styles.get("height"),
  );
  return rowHeight ? { rowHeight } : undefined;
}

function getTableCellAttrs(
  cell: HTMLTableCellElement,
  styles: ClipboardStyleDeclarations,
  defaultBackgroundColor?: string,
  inheritedTextAlign?: ClipboardTextAlign | null,
): ClipboardTableCellAttrs | undefined {
  const colspan = parsePositiveInteger(cell.getAttribute("colspan")) ?? 1;
  const rowspan = parsePositiveInteger(cell.getAttribute("rowspan")) ?? 1;
  const backgroundColor =
    getBackgroundColor(styles)
    ?? normalizeColorValue(cell.getAttribute("data-background-color"))
    ?? normalizeColorValue(cell.getAttribute("bgcolor"))
    ?? defaultBackgroundColor;
  const borderAttrs = getBorderAttrs(styles);
  const colwidth = getCellWidth(cell, styles, colspan);
  const textAlign = getElementOwnTextAlign(cell, styles) ?? inheritedTextAlign ?? null;
  const verticalAlign = normalizeVerticalAlignValue(styles.get("vertical-align") ?? cell.getAttribute("valign"));

  const attrs: ClipboardTableCellAttrs = {};

  if (backgroundColor) attrs.backgroundColor = backgroundColor;
  if (borderAttrs.borderColor) attrs.borderColor = borderAttrs.borderColor;
  if (borderAttrs.borderStyle) attrs.borderStyle = borderAttrs.borderStyle;
  if (borderAttrs.borderWidth) attrs.borderWidth = borderAttrs.borderWidth;
  if (cell.getAttribute("data-cell-id")) attrs.cellId = cell.getAttribute("data-cell-id") ?? undefined;
  if (cell.getAttribute("data-number-format")) attrs.numberFormat = cell.getAttribute("data-number-format") ?? undefined;
  if (cell.getAttribute("data-formula")) attrs.formula = cell.getAttribute("data-formula") ?? undefined;
  if (cell.getAttribute("data-computed-value")) attrs.computedValue = cell.getAttribute("data-computed-value") ?? undefined;
  if (cell.getAttribute("data-raw-value")) attrs.rawValue = cell.getAttribute("data-raw-value") ?? undefined;
  if (colspan > 1) attrs.colspan = colspan;
  if (rowspan > 1) attrs.rowspan = rowspan;
  if (colwidth) attrs.colwidth = colwidth;
  if (textAlign) attrs.textAlign = textAlign;
  if (verticalAlign) attrs.verticalAlign = verticalAlign;

  return Object.keys(attrs).length > 0 ? attrs : undefined;
}

function marksEqual(left: JSONContent["marks"], right: JSONContent["marks"]) {
  return JSON.stringify(left ?? []) === JSON.stringify(right ?? []);
}

function mergeMarks(base: JSONContent["marks"] | undefined, additions: JSONContent["marks"] | undefined) {
  const next = [...(base ?? [])];

  for (const addition of additions ?? []) {
    const existingIndex = next.findIndex((mark) => mark.type === addition.type);
    if (existingIndex >= 0) {
      const existingMark = next[existingIndex];
      next[existingIndex] = {
        ...existingMark,
        attrs: {
          ...(existingMark.attrs ?? {}),
          ...(addition.attrs ?? {}),
        },
      };
      continue;
    }

    next.push(addition);
  }

  return next.length > 0 ? next : undefined;
}

function getMarkColor(marks: JSONContent["marks"] | undefined, markType: string) {
  const mark = marks?.find((candidate) => candidate.type === markType);
  const color = mark?.attrs?.color;
  return typeof color === "string" ? color : null;
}

function replaceTextStyleColor(marks: JSONContent["marks"] | undefined, color: string) {
  let replaced = false;
  const next = (marks ?? []).map((mark) => {
    if (mark.type !== "textStyle") return mark;

    replaced = true;
    return {
      ...mark,
      attrs: {
        ...(mark.attrs ?? {}),
        color,
      },
    };
  });

  if (!replaced) {
    next.unshift({ type: "textStyle", attrs: { color } });
  }

  return next;
}

function ensureReadableSpreadsheetSegments(
  segments: ClipboardTextSegment[],
  cellBackgroundColor: string | null | undefined,
) {
  return segments.map((segment) => {
    const textColor = getMarkColor(segment.marks, "textStyle");
    if (!isLightTextColor(textColor)) return segment;

    const inlineBackgroundColor = getMarkColor(segment.marks, "highlight");
    if (isDarkReadableBackground(inlineBackgroundColor) || isDarkReadableBackground(cellBackgroundColor)) {
      return segment;
    }

    return {
      ...segment,
      marks: replaceTextStyleColor(segment.marks, DEFAULT_HTML_TABLE_TEXT_COLOR),
    };
  });
}

function normalizeFontSizeValue(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  // Relative sizes (%, em, smaller) depend on a parent the editor does not reproduce.
  return normalized && /^\d*\.?\d+(?:px|pt|rem)$/i.test(normalized) ? normalized : null;
}

function normalizeFontFamilyValue(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  return normalized && !/^(?:inherit|initial|unset)$/i.test(normalized) ? normalized : null;
}

function normalizeLetterSpacingValue(value: string | null | undefined) {
  const normalized = cleanStyleValue(value);
  return normalized && /^-?\d*\.?\d+(?:px|pt|em|rem)$/i.test(normalized) ? normalized : null;
}

/** `textStyle` attributes for font family, size and letter spacing. */
function getTextStyleFontAttrs(styles: ClipboardStyleDeclarations) {
  const attrs: Record<string, string> = {};
  const fontSize = normalizeFontSizeValue(styles.get("font-size"));
  const fontFamily = normalizeFontFamilyValue(styles.get("font-family"));
  const letterSpacing = normalizeLetterSpacingValue(styles.get("letter-spacing"));
  if (fontFamily) attrs.fontFamily = fontFamily;
  if (fontSize) attrs.fontSize = fontSize;
  if (letterSpacing) attrs.letterSpacing = letterSpacing;
  return attrs;
}

function getElementInlineMarks(element: HTMLElement, styles: ClipboardStyleDeclarations): JSONContent["marks"] | undefined {
  const marks: JSONContent["marks"] = [];
  const tagName = element.tagName;
  const color = normalizeTextColorValue(styles.get("color") ?? element.getAttribute("color"));
  const backgroundColor = getBackgroundColor(styles);
  const fontWeight = styles.get("font-weight")?.toLowerCase();
  const fontStyle = styles.get("font-style")?.toLowerCase();
  const textDecoration = (styles.get("text-decoration") ?? styles.get("text-decoration-line"))?.toLowerCase();
  const verticalAlign = styles.get("vertical-align")?.toLowerCase();
  const textStyleAttrs: Record<string, string> = {
    ...(color ? { color } : {}),
    ...getTextStyleFontAttrs(styles),
  };

  if (Object.keys(textStyleAttrs).length > 0) {
    marks.push({ type: "textStyle", attrs: textStyleAttrs });
  }

  if (backgroundColor && !isWhiteColor(backgroundColor)) {
    marks.push({ type: "highlight", attrs: { color: backgroundColor } });
  }

  if (tagName === "S" || tagName === "STRIKE" || tagName === "DEL" || textDecoration?.includes("line-through")) {
    marks.push({ type: "strike" });
  }

  if (tagName === "SUB" || verticalAlign === "sub") {
    marks.push({ type: "subscript" });
  } else if (tagName === "SUP" || verticalAlign === "super") {
    marks.push({ type: "superscript" });
  }

  if (
    tagName === "B"
    || tagName === "STRONG"
    || fontWeight === "bold"
    || (/^\d+$/.test(fontWeight ?? "") && Number(fontWeight) >= 600)
  ) {
    marks.push({ type: "bold" });
  }

  if (tagName === "I" || tagName === "EM" || fontStyle === "italic") {
    marks.push({ type: "italic" });
  }

  if (tagName === "U" || textDecoration?.includes("underline")) {
    marks.push({ type: "underline" });
  }

  return marks.length > 0 ? marks : undefined;
}

function appendTextSegment(segments: ClipboardTextSegment[], segment: ClipboardTextSegment) {
  if (!segment.text) return;

  const lastSegment = segments[segments.length - 1];
  if (lastSegment && lastSegment.align === segment.align && marksEqual(lastSegment.marks, segment.marks)) {
    lastSegment.text += segment.text;
    return;
  }

  segments.push(segment);
}

function segmentsEndWithNewline(segments: ClipboardTextSegment[]) {
  return segments.length > 0 && segments[segments.length - 1].text.endsWith("\n");
}

function normalizeClipboardTextSegments(segments: ClipboardTextSegment[]) {
  const normalizedSegments: ClipboardTextSegment[] = [];

  for (const segment of segments) {
    appendTextSegment(normalizedSegments, {
      text: segment.text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\u00a0/g, " "),
      marks: segment.marks,
      ...(segment.align ? { align: segment.align } : {}),
    });
  }

  while (normalizedSegments.length > 0) {
    const firstSegment = normalizedSegments[0];
    firstSegment.text = firstSegment.text.replace(/^\s+/, "");
    if (firstSegment.text) break;
    normalizedSegments.shift();
  }

  while (normalizedSegments.length > 0) {
    const lastSegment = normalizedSegments[normalizedSegments.length - 1];
    lastSegment.text = lastSegment.text.replace(/\s+$/, "");
    if (lastSegment.text) break;
    normalizedSegments.pop();
  }

  return normalizedSegments;
}

function getClipboardCellText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }

  if (!isCrossRealmHTMLElement(node)) {
    return "";
  }

  if (node.tagName === "BR") {
    return "\n";
  }

  const childText = Array.from(node.childNodes).map(getClipboardCellText).join("");

  if ((node.tagName === "P" || node.tagName === "DIV" || node.tagName === "LI") && childText && !childText.endsWith("\n")) {
    return `${childText}\n`;
  }

  return childText;
}

function withAlign(segment: ClipboardTextSegment, align: ClipboardTextAlign | undefined): ClipboardTextSegment {
  return align ? { ...segment, align } : segment;
}

function getClipboardCellSegments(
  node: Node,
  styleMap: ClipboardStyleMap,
  inheritedMarks?: JSONContent["marks"],
  inheritedAlign?: ClipboardTextAlign,
): ClipboardTextSegment[] {
  if (node.nodeType === Node.TEXT_NODE) {
    return [withAlign({ text: node.textContent ?? "", marks: inheritedMarks }, inheritedAlign)];
  }

  if (!isCrossRealmHTMLElement(node)) {
    return [];
  }

  if (node.tagName === "BR") {
    return [withAlign({ text: "\n", marks: inheritedMarks }, inheritedAlign)];
  }

  const styles = getElementStyleDeclarations(node, styleMap);
  const marks = mergeMarks(inheritedMarks, getElementInlineMarks(node, styles));
  const align = (TEXT_BLOCK_TAGS.has(node.tagName) ? getElementOwnTextAlign(node, styles) : null) ?? inheritedAlign;
  const segments: ClipboardTextSegment[] = [];

  for (const childNode of Array.from(node.childNodes)) {
    for (const segment of getClipboardCellSegments(childNode, styleMap, marks, align)) {
      appendTextSegment(segments, segment);
    }
  }

  if ((node.tagName === "P" || node.tagName === "DIV" || node.tagName === "LI") && segments.length > 0 && !segmentsEndWithNewline(segments)) {
    appendTextSegment(segments, withAlign({ text: "\n" }, align));
  }

  return segments;
}

function getClipboardCellChildSegments(
  cell: HTMLTableCellElement,
  styleMap: ClipboardStyleMap,
  inheritedMarks?: JSONContent["marks"],
) {
  const segments: ClipboardTextSegment[] = [];

  for (const childNode of Array.from(cell.childNodes)) {
    for (const segment of getClipboardCellSegments(childNode, styleMap, inheritedMarks)) {
      appendTextSegment(segments, segment);
    }
  }

  return normalizeClipboardTextSegments(segments);
}

/**
 * Text formatting a spreadsheet declares on the cell itself (Excel's `.xl65 { font-weight:700;
 * font-size:14pt }`). The cell background stays a cell attribute instead of becoming a highlight,
 * and `vertical-align` is cell alignment here, not subscript/superscript.
 */
function getTableCellTextMarks(styles: ClipboardStyleDeclarations, textColor: string): JSONContent["marks"] {
  const marks: NonNullable<JSONContent["marks"]> = [
    { type: "textStyle", attrs: { color: textColor, ...getTextStyleFontAttrs(styles) } },
  ];
  const fontWeight = styles.get("font-weight")?.toLowerCase();
  const fontStyle = styles.get("font-style")?.toLowerCase();
  const textDecoration = (styles.get("text-decoration") ?? styles.get("text-decoration-line"))?.toLowerCase();

  if (fontWeight === "bold" || fontWeight === "bolder" || (/^\d+$/.test(fontWeight ?? "") && Number(fontWeight) >= 600)) {
    marks.push({ type: "bold" });
  }
  if (fontStyle === "italic" || fontStyle === "oblique") marks.push({ type: "italic" });
  if (textDecoration?.includes("underline")) marks.push({ type: "underline" });
  if (textDecoration?.includes("line-through")) marks.push({ type: "strike" });

  return marks;
}

function getHtmlTableRows(table: HTMLTableElement, styleMap: ClipboardStyleMap): ClipboardTableRow[] {
  const tableTextAlign = getTableTextAlign(table, styleMap);
  const rows = Array.from(table.querySelectorAll("tr")).map((row) => {
    const rowTextAlign = getTableRowTextAlign(row, styleMap, tableTextAlign);

    return {
      attrs: getTableRowAttrs(row, getElementStyleDeclarations(row, styleMap)),
      cells: Array.from(row.children)
        .filter((cell): cell is HTMLTableCellElement => isCrossRealmTableCell(cell))
        .map((cell) => {
          const styles = getElementStyleDeclarations(cell, styleMap);
          const textColor = normalizeTextColorValue(styles.get("color")) ?? DEFAULT_HTML_TABLE_TEXT_COLOR;
          const inheritedMarks = getTableCellTextMarks(styles, textColor);
          const attrs = getTableCellAttrs(cell, styles, DEFAULT_HTML_TABLE_CELL_BACKGROUND_COLOR, rowTextAlign);
          const segments = ensureReadableSpreadsheetSegments(
            getClipboardCellChildSegments(cell, styleMap, inheritedMarks),
            attrs?.backgroundColor,
          );

          return {
            text: normalizeClipboardCellText(getClipboardCellText(cell)),
            isHeader: cell.tagName === "TH",
            attrs,
            segments: segments.length > 0 ? segments : undefined,
            textColor,
          };
        }),
    };
  });

  return rows.filter((row) => row.cells.length > 0);
}

function createTextMarks(cell: ClipboardTableCell) {
  return cell.textColor ? [{ type: "textStyle", attrs: { color: cell.textColor } }] : undefined;
}

function createParagraphContent(text: string, marks?: JSONContent["marks"]): JSONContent {
  return text
    ? {
        type: "paragraph",
        content: [{ type: "text", text, ...(marks ? { marks } : {}) }],
      }
    : { type: "paragraph" };
}

type ClipboardParagraph = {
  segments: ClipboardTextSegment[];
  align?: ClipboardTextAlign;
};

function splitSegmentsIntoParagraphs(segments: ClipboardTextSegment[]): ClipboardParagraph[] {
  const paragraphs: ClipboardParagraph[] = [{ segments: [] }];

  for (const segment of segments) {
    const parts = segment.text.split("\n");

    parts.forEach((part, index) => {
      const paragraph = paragraphs[paragraphs.length - 1];
      if (part) {
        paragraph.segments.push({ text: part, marks: segment.marks });
        // A paragraph takes the alignment of the block its first text came from.
        if (paragraph.segments.length === 1 && segment.align) paragraph.align = segment.align;
      }

      if (index < parts.length - 1) {
        paragraphs.push({ segments: [] });
      }
    });
  }

  return paragraphs;
}

function createParagraphJson(paragraph: ClipboardParagraph, textAlign?: ClipboardTextAlign | null): JSONContent {
  const content = paragraph.segments.map((segment) => ({
    type: "text",
    text: segment.text,
    ...(segment.marks ? { marks: segment.marks } : {}),
  }));

  return {
    type: "paragraph",
    ...(textAlign ? { attrs: { textAlign } } : {}),
    ...(content.length > 0 ? { content } : {}),
  };
}

/**
 * Resolves cell vs. paragraph alignment. A single effective alignment is stored on the cell, so
 * UEditor's cell alignment tools and `data-text-align` styling keep working. Mixed alignments are
 * stored per paragraph instead, because a cell-level `data-text-align` would override them.
 */
function createAlignedCellContent(cell: ClipboardTableCell, paragraphs: ClipboardParagraph[]) {
  const cellAlign = cell.attrs?.textAlign ?? null;
  const effectiveAligns = paragraphs.map((paragraph) => paragraph.align ?? cellAlign);
  const textAligns = new Set(effectiveAligns.filter((_, index) => paragraphs[index].segments.length > 0));

  if (textAligns.size <= 1) {
    const sharedAlign = textAligns.size === 1 ? Array.from(textAligns)[0] : cellAlign;
    const { textAlign: _textAlign, ...attrsWithoutAlign } = cell.attrs ?? {};
    const attrs: ClipboardTableCellAttrs = sharedAlign ? { ...attrsWithoutAlign, textAlign: sharedAlign } : attrsWithoutAlign;
    return {
      attrs: Object.keys(attrs).length > 0 ? attrs : undefined,
      content: paragraphs.map((paragraph) => createParagraphJson(paragraph)),
    };
  }

  const { textAlign: _textAlign, ...attrs } = cell.attrs ?? {};
  return {
    attrs: Object.keys(attrs).length > 0 ? attrs : undefined,
    content: paragraphs.map((paragraph, index) => createParagraphJson(paragraph, effectiveAligns[index])),
  };
}

function createTableCellContent(cell: ClipboardTableCell): JSONContent {
  const lines = cell.text.split("\n");
  const marks = createTextMarks(cell);
  const { attrs, content } =
    cell.segments && cell.segments.length > 0
      ? createAlignedCellContent(cell, splitSegmentsIntoParagraphs(cell.segments))
      : { attrs: cell.attrs, content: (lines.length > 0 ? lines : [""]).map((line) => createParagraphContent(line, marks)) };

  return {
    type: cell.isHeader ? "tableHeader" : "tableCell",
    ...(attrs ? { attrs } : {}),
    content: content.length > 0 ? content : [{ type: "paragraph" }],
  };
}

type PositionedTableCell = {
  startColumn: number;
  colspan: number;
  cell: ClipboardTableCell;
};

type PositionedTableRow = {
  cells: PositionedTableCell[];
  coveredColumns: boolean[];
  attrs?: ClipboardTableRow["attrs"];
};

function getRowspanLimitedCell(cell: ClipboardTableCell, remainingRowCount: number): ClipboardTableCell {
  const attrs = cell.attrs;
  if (!attrs?.rowspan || attrs.rowspan <= remainingRowCount) return cell;

  if (remainingRowCount <= 1) {
    const { rowspan: _rowspan, ...nextAttrs } = attrs;

    return {
      ...cell,
      attrs: Object.keys(nextAttrs).length > 0 ? nextAttrs : undefined,
    };
  }

  return {
    ...cell,
    attrs: {
      ...attrs,
      rowspan: remainingRowCount,
    },
  };
}

function normalizeTableRows(rows: ClipboardTableRow[]) {
  const positionedRows: PositionedTableRow[] = [];
  let rowspans: number[] = [];
  let columnCount = 0;

  rows.forEach((row, rowIndex) => {
    const coveredColumns = rowspans.map((span) => span > 0);
    const nextRowspans = rowspans.map((span) => Math.max(0, span - 1));
    const positionedCells: PositionedTableCell[] = [];
    let columnIndex = 0;

    for (const rawCell of row.cells) {
      while (coveredColumns[columnIndex]) columnIndex += 1;

      const remainingRowCount = rows.length - rowIndex;
      const cell = getRowspanLimitedCell(rawCell, remainingRowCount);
      const colspan = Math.max(1, cell.attrs?.colspan ?? 1);
      const rowspan = Math.max(1, cell.attrs?.rowspan ?? 1);

      positionedCells.push({ startColumn: columnIndex, colspan, cell });

      if (rowspan > 1) {
        for (let offset = 0; offset < colspan; offset += 1) {
          const spannedColumn = columnIndex + offset;
          nextRowspans[spannedColumn] = Math.max(nextRowspans[spannedColumn] ?? 0, rowspan - 1);
        }
      }

      columnIndex += colspan;
    }

    const lastCoveredColumn = coveredColumns.reduce((lastIndex, covered, index) => (covered ? index : lastIndex), -1);
    const lastFutureRowspanColumn = nextRowspans.reduce((lastIndex, span, index) => (span > 0 ? index : lastIndex), -1);
    columnCount = Math.max(columnCount, columnIndex, lastCoveredColumn + 1, lastFutureRowspanColumn + 1);

    positionedRows.push({
      attrs: row.attrs,
      cells: positionedCells,
      coveredColumns,
    });
    rowspans = nextRowspans;
  });

  return { positionedRows, columnCount };
}

function createNormalizedRowContent(
  row: PositionedTableRow,
  columnCount: number,
  fillerCellAttrs?: ClipboardTableCellAttrs,
) {
  const content: JSONContent[] = [];
  const cellByStartColumn = new Map(row.cells.map((cell) => [cell.startColumn, cell]));
  let columnIndex = 0;

  while (columnIndex < columnCount) {
    if (row.coveredColumns[columnIndex]) {
      columnIndex += 1;
      continue;
    }

    const positionedCell = cellByStartColumn.get(columnIndex);
    if (positionedCell) {
      content.push(createTableCellContent(positionedCell.cell));
      columnIndex += positionedCell.colspan;
      continue;
    }

    content.push(createTableCellContent({ text: "", isHeader: false, attrs: fillerCellAttrs }));
    columnIndex += 1;
  }

  return content;
}

function createTableContent(
  rows: ClipboardTableRow[],
  minColumnCount = 1,
  fillerCellAttrs?: ClipboardTableCellAttrs,
  layout?: ClipboardTableLayout,
): JSONContent | null {
  const tableRows = rows.filter((row) => row.cells.length > 0);
  if (tableRows.length === 0) return null;

  const { positionedRows, columnCount } = normalizeTableRows(tableRows);
  if (columnCount < minColumnCount) return null;
  const inferredColumnWeights = Array.from({ length: columnCount }, () => 100);
  positionedRows.forEach((row) => {
    row.cells.forEach(({ cell, colspan, startColumn }) => {
      const width = colspan === 1 ? cell.attrs?.colwidth?.[0] : null;
      if (typeof width === "number" && Number.isFinite(width) && width > 0) {
        inferredColumnWeights[startColumn] = width;
      }
    });
  });
  const columnRatios = normalizeColumnRatios(
    layout?.columnRatios?.length === columnCount ? layout.columnRatios : inferredColumnWeights,
    columnCount,
  );
  const widthBp = clampResponsiveTableWidthBp(layout?.widthBp, DEFAULT_RESPONSIVE_TABLE_WIDTH_BP);
  const offsetBp = resolveResponsiveTableOffsetBp(widthBp, null, layout?.offsetBp);

  return {
    type: "table",
    attrs: {
      widthMode: "responsive",
      widthBp,
      offsetBp,
      columnRatios,
    },
    content: positionedRows.map((row) => ({
      type: "tableRow",
      ...(row.attrs ? { attrs: row.attrs } : {}),
      content: createNormalizedRowContent(row, columnCount, fillerCellAttrs),
    })),
  };
}

export function getClipboardTableContent(dataTransfer: ClipboardDataLike) {
  const html = getClipboardData(dataTransfer, "text/html");
  if (!/<table(?:\s|>)/i.test(html)) return null;
  if (typeof DOMParser === "undefined") return null;

  const doc = new DOMParser().parseFromString(html, "text/html");
  const fragment = extractClipboardHtmlFragment(html);
  const fragmentDoc = new DOMParser().parseFromString(fragment, "text/html");
  const styleMap = parseClipboardCssClassStyles(doc);
  const sourceBody = fragmentDoc.querySelector("table") ? fragmentDoc.body : doc.body;
  const tables = sourceBody.querySelectorAll("table");
  if (tables.length !== 1 || hasMeaningfulContentOutsideTable(sourceBody)) return null;

  const table = tables[0];
  if (!isCrossRealmTable(table)) return null;
  const storedWidthValue = table.getAttribute("data-table-width-bp");
  const storedOffsetValue = table.getAttribute("data-table-offset-bp");
  const storedWidthBp = Number(storedWidthValue);
  const storedOffsetBp = Number(storedOffsetValue);
  const widthBp = storedWidthValue !== null && Number.isFinite(storedWidthBp) && storedWidthBp > 0
    ? storedWidthBp
    : parsePercentageToBasisPoints(table.getAttribute("data-table-width") ?? table.style.width)
      ?? DEFAULT_RESPONSIVE_TABLE_WIDTH_BP;
  const offsetBp = storedOffsetValue !== null && Number.isFinite(storedOffsetBp) && storedOffsetBp >= 0
    ? storedOffsetBp
    : parsePercentageToBasisPoints(table.getAttribute("data-table-offset") ?? table.style.marginLeft)
      ?? 0;

  return createTableContent(
    getHtmlTableRows(table, styleMap),
    1,
    { backgroundColor: DEFAULT_HTML_TABLE_CELL_BACKGROUND_COLOR },
    {
      widthBp,
      offsetBp,
      columnRatios: parseColumnRatios(table.getAttribute("data-table-column-ratios")),
    },
  );
}

function parseClipboardTsvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };

  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (inQuotes) {
      if (char === "\"" && nextChar === "\"") {
        field += "\"";
        index += 1;
        continue;
      }

      if (char === "\"") {
        inQuotes = false;
        continue;
      }

      field += char;
      continue;
    }

    if (char === "\"" && field.length === 0) {
      inQuotes = true;
      continue;
    }

    if (char === "\t") {
      pushField();
      continue;
    }

    if (char === "\n") {
      pushRow();
      continue;
    }

    field += char;
  }

  pushRow();

  while (rows.length > 0 && rows[rows.length - 1].every((cell) => cell === "")) {
    rows.pop();
  }

  return rows;
}

export function getClipboardTsvTableContent(dataTransfer: ClipboardDataLike) {
  const text = getClipboardData(dataTransfer, "text/plain")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  if (!text.includes("\t")) return null;

  const rows = parseClipboardTsvRows(text);
  return createTableContent(
    rows.map((row) => ({
      cells: row.map((cell) => ({ text: normalizeClipboardCellText(cell), isHeader: false })),
    })),
    2,
  );
}
