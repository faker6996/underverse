import { isCrossRealmHTMLElement } from "./table-dom-utils.ts";

/**
 * Rewrites clipboard HTML from Word, Google Docs, Excel, OnlyOffice, LibreOffice and web pages so the
 * UEditor schema can read the styles the source document shows:
 *
 * 1. Stylesheet rules shipped in the clipboard (`<style>`, e.g. `p.MsoNormal`, `.xl65`) become inline
 *    styles, because ProseMirror only reads inline styles.
 * 2. Word "fake" lists (`mso-list` paragraphs with a typed marker) become real `ul`/`ol` lists.
 * 3. Inline-only `div`s become paragraphs so their alignment/indent survive.
 * 4. Inline background colors become `<mark>` highlights (the toolbar's highlight model).
 * 5. Text styles declared on blocks (`<p style="color:…">`, `<h2 style="font-size:…">`) move to a
 *    `<span>` around the text, because text styles are marks in the editor and only spans carry them.
 */

type StyleRule = {
  selector: string;
  specificity: number;
  order: number;
  declarations: Array<[string, string, boolean]>;
};

const BLOCK_TAGS = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "BODY",
  "CAPTION",
  "DD",
  "DETAILS",
  "DIV",
  "DL",
  "DT",
  "FIELDSET",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "FORM",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "HTML",
  "LI",
  "MAIN",
  "NAV",
  "OL",
  "P",
  "PRE",
  "SECTION",
  "TABLE",
  "TBODY",
  "TD",
  "TFOOT",
  "TH",
  "THEAD",
  "TR",
  "UL",
]);

/** Properties worth copying out of clipboard stylesheets. Layout-only and `mso-*` rules are ignored. */
const INLINEABLE_PROPERTIES = new Set([
  "background",
  "background-color",
  "border",
  "border-bottom",
  "border-color",
  "border-left",
  "border-right",
  "border-style",
  "border-top",
  "border-width",
  "color",
  "font",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "line-height",
  "margin-left",
  "text-align",
  "text-decoration",
  "text-decoration-line",
  "vertical-align",
]);

/** Text styles the editor stores as `textStyle` mark attributes. */
const PUSHED_TEXT_PROPERTIES = ["color", "font-family", "font-size", "letter-spacing", "line-height"] as const;

const HIGHLIGHT_SOURCE_TAGS = new Set(["A", "B", "CODE", "EM", "FONT", "I", "S", "SPAN", "STRIKE", "STRONG", "SUB", "SUP", "U"]);

function stripCssComments(css: string) {
  return css.replace(/<!--|-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Splits top-level CSS into `selector { body }` rules, dropping at-rules (`@font-face`, `@page`, `@list`, `@media`). */
function splitCssRules(css: string) {
  const rules: Array<{ selector: string; body: string }> = [];
  let index = 0;

  while (index < css.length) {
    const open = css.indexOf("{", index);
    if (open < 0) break;

    const prelude = css.slice(index, open).trim();
    let depth = 1;
    let cursor = open + 1;
    while (cursor < css.length && depth > 0) {
      if (css[cursor] === "{") depth += 1;
      else if (css[cursor] === "}") depth -= 1;
      cursor += 1;
    }

    const body = css.slice(open + 1, cursor - 1);
    // A statement at-rule (`@import …;`) can precede the next rule in the same prelude.
    const selector = prelude.slice(prelude.lastIndexOf(";") + 1).trim();
    if (selector && !selector.startsWith("@")) rules.push({ selector, body });
    index = cursor;
  }

  return rules;
}

function parseDeclarations(body: string) {
  const declarations: Array<[string, string, boolean]> = [];

  for (const declaration of body.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator <= 0) continue;

    const property = declaration.slice(0, separator).trim().toLowerCase();
    let value = declaration.slice(separator + 1).trim();
    if (!INLINEABLE_PROPERTIES.has(property) || !value) continue;

    const important = /!\s*important\s*$/i.test(value);
    value = value.replace(/!\s*important\s*$/i, "").trim();
    if (!value || /[<>{}]/.test(value) || /\b(?:expression|url)\s*\(/i.test(value)) continue;

    declarations.push([property, value, important]);
  }

  return declarations;
}

function getSelectorSpecificity(selector: string) {
  const withoutStrings = selector.replace(/"[^"]*"|'[^']*'/g, "");
  const ids = (withoutStrings.match(/#[\w-]+/g) ?? []).length;
  const classes = (withoutStrings.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) ?? []).length;
  const elements = (withoutStrings.replace(/#[\w-]+|\.[\w-]+|\[[^\]]*\]|::?[\w-]+(?:\([^)]*\))?/g, " ").match(/[a-z][\w-]*/gi) ?? []).length;
  return ids * 10000 + classes * 100 + elements;
}

function collectStyleRules(doc: Document): StyleRule[] {
  const rules: StyleRule[] = [];
  let order = 0;

  for (const styleElement of Array.from(doc.querySelectorAll("style"))) {
    for (const { selector: selectorList, body } of splitCssRules(stripCssComments(styleElement.textContent ?? ""))) {
      const declarations = parseDeclarations(body);
      if (declarations.length === 0) continue;

      for (const rawSelector of selectorList.split(",")) {
        const selector = rawSelector.trim();
        if (!selector || selector.includes("::")) continue;
        rules.push({ selector, specificity: getSelectorSpecificity(selector), order: order++, declarations });
      }
    }
  }

  return rules;
}

/** Copies clipboard stylesheet rules onto matching elements. Inline styles always win over rules. */
export function inlineClipboardStylesheet(doc: Document) {
  const rules = collectStyleRules(doc);
  if (rules.length === 0) return;

  const byElement = new Map<HTMLElement, Array<{ rank: [number, number, number]; property: string; value: string }>>();
  for (const rule of rules) {
    let matches: Element[];
    try {
      matches = Array.from(doc.body.querySelectorAll(rule.selector));
    } catch {
      continue;
    }

    for (const element of matches) {
      if (!isCrossRealmHTMLElement(element)) continue;
      const entries = byElement.get(element) ?? [];
      for (const [property, value, important] of rule.declarations) {
        entries.push({ rank: [important ? 1 : 0, rule.specificity, rule.order], property, value });
      }
      byElement.set(element, entries);
    }
  }

  for (const [element, entries] of byElement) {
    const inlineProperties = new Set(
      (element.getAttribute("style") ?? "")
        .split(";")
        .map((declaration) => declaration.slice(0, declaration.indexOf(":")).trim().toLowerCase())
        .filter(Boolean),
    );
    const applied = new Set<string>();
    entries.sort((left, right) =>
      right.rank[0] - left.rank[0] || right.rank[1] - left.rank[1] || right.rank[2] - left.rank[2],
    );

    for (const { property, value } of entries) {
      if (applied.has(property) || inlineProperties.has(property)) continue;
      applied.add(property);
      element.style.setProperty(property, value);
    }
  }
}

function isBlockElement(element: Element) {
  return BLOCK_TAGS.has(element.tagName);
}

function getStyleValue(element: HTMLElement, property: string) {
  return element.style.getPropertyValue(property).trim();
}

function isTransparentOrWhite(color: string) {
  return /^(?:transparent|inherit|initial|unset|none|auto|white|#fff|#ffffff|rgba?\(\s*255\s*,\s*255\s*,\s*255\s*(?:,\s*1(?:\.0+)?\s*)?\)|rgba\([^)]*,\s*0(?:\.0+)?\s*\))$/i.test(
    color.trim(),
  );
}

function getInlineHighlightColor(element: HTMLElement) {
  const color = getStyleValue(element, "background-color");
  if (color && !isTransparentOrWhite(color)) return color;

  // Word marks highlights with `mso-highlight` next to (or instead of) `background`.
  const msoHighlight = (element.getAttribute("style") ?? "").match(/mso-highlight\s*:\s*([^;]+)/i)?.[1]?.trim();
  return msoHighlight && !isTransparentOrWhite(msoHighlight) && msoHighlight.toLowerCase() !== "none" ? msoHighlight : null;
}

function convertInlineBackgroundsToHighlights(doc: Document) {
  for (const element of Array.from(doc.body.querySelectorAll("*"))) {
    if (!isCrossRealmHTMLElement(element) || !HIGHLIGHT_SOURCE_TAGS.has(element.tagName)) continue;
    if (element.closest("mark")) continue;

    const color = getInlineHighlightColor(element);
    if (!color || !(element.textContent ?? "").trim()) continue;

    const mark = doc.createElement("mark");
    mark.setAttribute("data-color", color);
    while (element.firstChild) mark.appendChild(element.firstChild);
    element.appendChild(mark);
    element.style.removeProperty("background");
    element.style.removeProperty("background-color");
  }
}

function hasBlockChild(element: Element) {
  return Array.from(element.children).some(isBlockElement);
}

function convertInlineDivsToParagraphs(doc: Document) {
  // Deepest first, so a wrapper div is examined after its children were converted.
  for (const div of Array.from(doc.body.querySelectorAll("div")).reverse()) {
    if (!isCrossRealmHTMLElement(div) || hasBlockChild(div)) continue;
    // UEditor's own node views (callouts, file cards, bookmarks…) are divs with a data-type.
    if (div.hasAttribute("data-type") || div.closest("[data-type]")) continue;
    if (!(div.textContent ?? "").trim() && !div.querySelector("img, br")) continue;

    const paragraph = doc.createElement("p");
    for (const attribute of Array.from(div.attributes)) paragraph.setAttribute(attribute.name, attribute.value);
    while (div.firstChild) paragraph.appendChild(div.firstChild);
    div.replaceWith(paragraph);
  }
}

/* ---------------------------------- Word lists ---------------------------------- */

const WORD_LIST_PARAGRAPH_ATTR = "data-ueditor-word-list-paragraph";

/** List nesting replaces Word's paragraph indent, which stylesheet inlining may have re-added. */
function clearWordListParagraphIndent(doc: Document) {
  for (const paragraph of Array.from(doc.body.querySelectorAll(`[${WORD_LIST_PARAGRAPH_ATTR}]`))) {
    if (!isCrossRealmHTMLElement(paragraph)) continue;
    paragraph.style.removeProperty("margin-left");
    paragraph.style.removeProperty("text-indent");
    paragraph.removeAttribute(WORD_LIST_PARAGRAPH_ATTR);
  }
}

type WordListItem = {
  paragraph: HTMLElement;
  listId: string;
  level: number;
  ordered: boolean;
};

function getWordListInfo(paragraph: HTMLElement) {
  const match = (paragraph.getAttribute("style") ?? "").match(/mso-list\s*:\s*(l\d+)\s+level(\d+)/i);
  if (!match) return null;
  return { listId: match[1].toLowerCase(), level: Math.max(1, Number.parseInt(match[2], 10) || 1) };
}

function isWordListMarkerStart(node: Node) {
  return node.nodeType === 8 && /\[if\s+!supportLists\]/i.test(node.textContent ?? "");
}

function isWordListMarkerEnd(node: Node) {
  return node.nodeType === 8 && /\[endif\]/i.test(node.textContent ?? "");
}

/** Removes Word's typed list marker ("·", "1.", "a)") and returns its text. */
function removeWordListMarker(paragraph: HTMLElement) {
  let markerText = "";
  const walker = paragraph.ownerDocument.createTreeWalker(paragraph, 128 /* NodeFilter.SHOW_COMMENT */);
  let start = walker.nextNode();
  while (start && !isWordListMarkerStart(start)) start = walker.nextNode();

  if (start && isWordListMarkerStart(start)) {
    let node = start.nextSibling;
    while (node && !isWordListMarkerEnd(node)) {
      const next = node.nextSibling;
      markerText += node.textContent ?? "";
      node.parentNode?.removeChild(node);
      node = next;
    }
    node?.parentNode?.removeChild(node);
    start.parentNode?.removeChild(start);
  } else {
    for (const ignored of Array.from(paragraph.querySelectorAll("[style*='mso-list'][style*='Ignore' i]"))) {
      markerText += ignored.textContent ?? "";
      ignored.remove();
    }
  }

  return markerText.replace(/ /g, " ").trim();
}

function isOrderedMarker(marker: string) {
  return /^\(?(?:\d+|[a-z]{1,3}|[ivxlcdm]+)[.)]/i.test(marker);
}

function convertWordLists(doc: Document) {
  const paragraphs = Array.from(doc.body.querySelectorAll("p, h1, h2, h3, h4, h5, h6")).filter(
    (element): element is HTMLElement => isCrossRealmHTMLElement(element) && getWordListInfo(element) !== null,
  );
  if (paragraphs.length === 0) return;

  const items: WordListItem[] = paragraphs.map((paragraph) => {
    const info = getWordListInfo(paragraph)!;
    const ordered = isOrderedMarker(removeWordListMarker(paragraph));
    paragraph.setAttribute(WORD_LIST_PARAGRAPH_ATTR, "");
    return { paragraph, listId: info.listId, level: info.level, ordered };
  });

  // Group consecutive list paragraphs (siblings with nothing meaningful in between).
  let index = 0;
  while (index < items.length) {
    const group = [items[index]];
    while (index + group.length < items.length) {
      const previous = group[group.length - 1].paragraph;
      const candidate = items[index + group.length];
      // Word reuses one list id across nesting levels; a new id starts a separate list.
      if (candidate.listId !== group[0].listId) break;
      let between = previous.nextSibling;
      while (between && between !== candidate.paragraph && between.nodeType !== 1 && !(between.textContent ?? "").trim()) {
        between = between.nextSibling;
      }
      if (between !== candidate.paragraph) break;
      group.push(candidate);
    }

    buildList(doc, group);
    index += group.length;
  }
}

function buildList(doc: Document, group: WordListItem[]) {
  const first = group[0].paragraph;
  const stack: Array<{ list: HTMLElement; level: number; lastItem: HTMLElement | null }> = [];
  const root = doc.createElement(group[0].ordered ? "ol" : "ul");
  first.parentNode?.insertBefore(root, first);
  stack.push({ list: root, level: group[0].level, lastItem: null });

  for (const item of group) {
    let frame = stack[stack.length - 1];

    while (item.level < frame.level && stack.length > 1) {
      stack.pop();
      frame = stack[stack.length - 1];
    }

    if (item.level > frame.level && frame.lastItem) {
      const nested = doc.createElement(item.ordered ? "ol" : "ul");
      frame.lastItem.appendChild(nested);
      frame = { list: nested, level: item.level, lastItem: null };
      stack.push(frame);
    }

    const listItem = doc.createElement("li");
    listItem.appendChild(item.paragraph);
    frame.list.appendChild(listItem);
    frame.lastItem = listItem;
  }
}

/* ------------------------------ Block text styles ------------------------------ */

function isRelativeFontSize(value: string) {
  return /%|em$|^(?:smaller|larger|inherit|initial|unset)$/i.test(value.trim()) && !/rem$/i.test(value.trim());
}

function getProvidedTextStyle(element: HTMLElement, property: (typeof PUSHED_TEXT_PROPERTIES)[number]) {
  const value = getStyleValue(element, property);
  if (!value || /^(?:inherit|initial|unset|normal)$/i.test(value) && property !== "line-height") return null;
  if (property === "font-size" && isRelativeFontSize(value)) return null;
  if (property === "line-height" && /^(?:inherit|initial|unset)$/i.test(value)) return null;
  // Table cells keep their text color as a cell attribute.
  if (property === "color" && (element.tagName === "TD" || element.tagName === "TH")) return null;
  return value;
}

function pushBlockTextStylesToSpans(doc: Document) {
  const walker = doc.createTreeWalker(doc.body, 4 /* NodeFilter.SHOW_TEXT */);
  const textNodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    // Keep spaces between styled words in the same font, but skip formatting whitespace between blocks.
    const parent = node.parentElement;
    if ((node.textContent ?? "").trim() || (parent && !isBlockElement(parent))) textNodes.push(node as Text);
  }

  for (const textNode of textNodes) {
    const effective = new Map<string, string>();
    let needsSpan = false;

    for (const property of PUSHED_TEXT_PROPERTIES) {
      for (let ancestor = textNode.parentElement; ancestor && ancestor !== doc.body; ancestor = ancestor.parentElement) {
        if (!isCrossRealmHTMLElement(ancestor)) continue;
        const value = getProvidedTextStyle(ancestor, property);
        if (!value) continue;

        effective.set(property, value);
        // Only spans become text-style marks; any other provider needs a span around the text.
        if (ancestor.tagName !== "SPAN") needsSpan = true;
        break;
      }
    }

    if (!needsSpan || !textNode.parentNode) continue;
    const span = doc.createElement("span");
    span.setAttribute("style", Array.from(effective, ([property, value]) => `${property}: ${value}`).join("; "));
    textNode.parentNode.insertBefore(span, textNode);
    span.appendChild(textNode);
  }
}

/* ------------------------------------ Entry ------------------------------------ */

function looksLikeRichClipboardHtml(html: string) {
  return /<style|style\s*=|<div|mso-/i.test(html);
}

/** Normalizes pasted HTML before ProseMirror parses it. Returns the input unchanged when nothing applies. */
export function normalizePastedHtml(html: string, ownerDocument?: Document | null) {
  if (!html || !looksLikeRichClipboardHtml(html)) return html;

  const DOMParserCtor = ownerDocument?.defaultView?.DOMParser ?? (typeof DOMParser !== "undefined" ? DOMParser : null);
  if (!DOMParserCtor) return html;

  const doc = new DOMParserCtor().parseFromString(html, "text/html");
  if (!doc.body) return html;

  // Word list markers live in `mso-list`, which the CSSOM drops once inlining rewrites a style attribute.
  convertWordLists(doc);
  inlineClipboardStylesheet(doc);
  clearWordListParagraphIndent(doc);
  convertInlineDivsToParagraphs(doc);
  convertInlineBackgroundsToHighlights(doc);
  pushBlockTextStylesToSpans(doc);

  return doc.body.innerHTML;
}
