import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

const WORD_HTML = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style><!--
 @font-face {font-family:"Cambria Math"; panose-1:2 4 5 3 5 4 6 3 2 4;}
 p.MsoNormal, li.MsoNormal, div.MsoNormal {margin:0cm; margin-bottom:8.0pt; line-height:107%; font-size:11.0pt; font-family:"Calibri",sans-serif;}
 h1 {margin-top:12.0pt; font-size:16.0pt; font-family:"Calibri Light",sans-serif; color:#2F5496;}
 span.Strong {font-weight:bold;}
 p.MsoListParagraphCxSpFirst, p.MsoListParagraphCxSpLast {margin-left:36.0pt; font-size:11.0pt; font-family:"Calibri",sans-serif;}
 @page WordSection1 {size:595.3pt 841.9pt; margin:72.0pt;}
 @list l0:level1 {mso-level-number-format:bullet; text-indent:-18.0pt; font-family:Symbol;}
--></style></head><body lang="VI"><!--StartFragment-->
<h1>Báo cáo quý</h1>
<p class="MsoNormal" align="center" style="text-align:center"><b><span style="font-size:16.0pt;color:#C00000">Tiêu đề đỏ</span></b></p>
<p class="MsoNormal" style="margin-left:72.0pt;text-align:justify"><span style="background:yellow;mso-highlight:yellow">Đánh dấu</span> <s>gạch ngang</s> H<sub>2</sub>O <span class="Strong">đậm qua class</span></p>
<p class="MsoListParagraphCxSpFirst" style="text-indent:-18.0pt;mso-list:l0 level1 lfo1"><!--[if !supportLists]--><span style="font-family:Symbol">·<span style="font:7.0pt &quot;Times New Roman&quot;">&nbsp;&nbsp;&nbsp; </span></span><!--[endif]-->Mục một</p>
<p class="MsoListParagraphCxSpLast" style="text-indent:-18.0pt;mso-list:l0 level2 lfo1"><!--[if !supportLists]--><span style="font-family:&quot;Courier New&quot;">o<span style="font:7.0pt &quot;Times New Roman&quot;">&nbsp;&nbsp;&nbsp; </span></span><!--[endif]-->Mục con</p>
<p class="MsoListParagraphCxSpFirst" style="text-indent:-18.0pt;mso-list:l1 level1 lfo2"><!--[if !supportLists]--><span>1.<span style="font:7.0pt &quot;Times New Roman&quot;">&nbsp;&nbsp; </span></span><!--[endif]-->Bước một</p>
<p class="MsoListParagraphCxSpLast" style="text-indent:-18.0pt;mso-list:l1 level1 lfo2"><!--[if !supportLists]--><span>2.<span style="font:7.0pt &quot;Times New Roman&quot;">&nbsp;&nbsp; </span></span><!--[endif]-->Bước hai</p>
<!--EndFragment--></body></html>`;

const GOOGLE_DOCS_HTML = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1a2b3c"><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;text-align: center;"><span style="font-size:20pt;font-family:Arial,sans-serif;color:#ff0000;background-color:#ffff00;font-weight:700;font-style:normal;text-decoration:none;vertical-align:baseline;white-space:pre-wrap;">Tiêu đề Docs</span></p><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:italic;text-decoration:underline;vertical-align:baseline;">nghiêng gạch chân</span><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;text-decoration:line-through;vertical-align:super;">mũ</span></p><ul style="margin-top:0;margin-bottom:0;padding-inline-start:48px;"><li dir="ltr" style="list-style-type:disc;font-size:11pt;font-family:Arial,sans-serif;color:#000000;" aria-level="1"><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;" role="presentation"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;font-weight:400;">Gạch đầu dòng</span></p></li></ul></b>`;

const WEB_HTML = `<html><body><!--StartFragment--><h2 style="color: rgb(32, 33, 36); font-family: Roboto, Arial, sans-serif; font-size: 24px; text-align: center;">Tiêu đề web</h2><p style="color: rgb(95, 99, 104); font-size: 14px; line-height: 1.6;">Đoạn <strong>đậm</strong> <span style="background-color: rgb(255, 255, 0);">tô nền</span> <span style="background-color: rgb(255, 255, 255);">nền trắng</span></p><div style="text-align: right; font-style: italic; color: rgb(0, 128, 0);">div phải</div><!--EndFragment--></body></html>`;

const EXCEL_HTML = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style><!--
td {padding-top:1px; color:black; font-size:11.0pt; font-weight:400; font-style:normal; font-family:Calibri, sans-serif; text-align:general; vertical-align:bottom; border:none; white-space:nowrap;}
.xl65 {font-size:14.0pt; font-weight:700; color:#C00000; font-family:Arial, sans-serif; text-align:center; vertical-align:middle; background:#FFF2CC; border:.5pt solid windowtext;}
.xl66 {font-style:italic; text-decoration:underline; text-align:right;}
--></style></head><body><!--StartFragment--><table border=0 cellpadding=0 cellspacing=0 style="border-collapse:collapse"><tr height=30 style="height:22.5pt"><td colspan=2 class=xl65 style="height:22.5pt">Tiêu đề Excel</td></tr><tr><td>Mặt hàng</td><td class=xl66 align=right>1,250,000</td></tr></table><!--EndFragment--></body></html>`;

const ONLYOFFICE_HTML = `<meta charset="utf-8"><div><p style="text-align:center;margin-bottom:10pt;line-height:115%;"><span style="font-family:'Arial';font-size:18pt;color:#1f3864;font-weight:bold;">OnlyOffice tiêu đề</span></p><p style="margin-left:36pt;text-align:justify;"><span style="font-family:'Times New Roman';font-size:12pt;background:#00ff00;">nền xanh lá</span><span style="font-family:'Times New Roman';font-size:12pt;letter-spacing:2pt;"> giãn chữ</span></p><table style="border-collapse:collapse;"><tr><td style="border:1px solid #000000;background-color:#d9e2f3;text-align:center;vertical-align:middle;"><p style="text-align:center;"><span style="font-weight:bold;font-size:12pt;color:#c00000;">Ô 1</span></p></td><td style="border:1px solid #000000;text-align:right;"><p><span style="font-size:10pt;font-style:italic;">Ô 2</span></p></td></tr></table></div>`;

function clipboardData(html, text = "") {
  return {
    files: [],
    items: [],
    types: ["text/html", "text/plain"],
    getData: (type) => (type === "text/html" ? html : type === "text/plain" ? text : ""),
  };
}

async function renderEditor(props = {}) {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const ref = React.createRef();
  const view = render(
    React.createElement(mod.default, {
      ref,
      content: "<p></p>",
      showToolbar: false,
      showBubbleMenu: false,
      showFloatingMenu: false,
      showCharacterCount: false,
      ...props,
    }),
  );
  const element = await waitFor(() => {
    const node = view.container.querySelector(".ProseMirror");
    assert.ok(node);
    assert.ok(ref.current?.editor);
    return node;
  });
  return { view, editor: ref.current.editor, element };
}

async function pasteInto(html, props = {}, select = (editor) => editor.commands.setTextSelection(1)) {
  const rendered = await renderEditor(props);
  // The editor loads the normalizer lazily on mount; wait for that same load before pasting.
  const { preloadPastedHtmlNormalizer } = await importTsModule(path.join(componentsRoot, "UEditor/paste-html-normalizer-loader.ts"));
  await preloadPastedHtmlNormalizer();
  select(rendered.editor);
  fireEvent.paste(rendered.element, { clipboardData: clipboardData(html, "plain") });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return rendered;
}

/** Parses editor HTML so assertions read like the rendered document. */
function parse(html) {
  const container = document.createElement("div");
  container.innerHTML = html;
  return container;
}

function findByText(root, selector, text) {
  const match = Array.from(root.querySelectorAll(selector)).find((element) => element.textContent?.includes(text));
  assert.ok(match, `${selector} containing "${text}" not found in:\n${root.innerHTML}`);
  return match;
}

function styleOf(element) {
  return element.getAttribute("style") ?? "";
}

function closestStyled(root, text, property) {
  const span = Array.from(root.querySelectorAll("span[style]")).find(
    (element) => element.textContent?.includes(text) && element.style.getPropertyValue(property),
  );
  assert.ok(span, `no span with ${property} around "${text}" in:\n${root.innerHTML}`);
  return span.style.getPropertyValue(property);
}

test("normalizePastedHtml leaves plain HTML untouched and is a no-op without rich markup", async () => {
  const { normalizePastedHtml } = await importTsModule(path.join(componentsRoot, "UEditor/paste-html-normalizer.ts"));
  assert.equal(normalizePastedHtml("<p>plain <strong>text</strong></p>", document), "<p>plain <strong>text</strong></p>");
  assert.equal(normalizePastedHtml("", document), "");
});

test("UEditor keeps Word styles, highlights, indent and converts Word lists to real lists", async () => {
  const { editor } = await pasteInto(WORD_HTML);
  const doc = parse(editor.getHTML());

  // Heading style comes from the `h1 { … }` stylesheet rule.
  const heading = findByText(doc, "h1", "Báo cáo quý");
  assert.equal(closestStyled(heading, "Báo cáo quý", "color"), "rgb(47, 84, 150)");
  assert.equal(closestStyled(heading, "Báo cáo quý", "font-size"), "16pt");
  assert.match(closestStyled(heading, "Báo cáo quý", "font-family"), /Calibri Light/);

  const title = findByText(doc, "p", "Tiêu đề đỏ");
  assert.match(styleOf(title), /text-align: center/);
  assert.equal(closestStyled(title, "Tiêu đề đỏ", "color"), "rgb(192, 0, 0)");
  assert.ok(title.querySelector("strong"));

  const body = findByText(doc, "p", "Đánh dấu");
  assert.match(styleOf(body), /text-align: justify/);
  assert.equal(body.getAttribute("data-indent"), "3");
  assert.equal(findByText(body, "mark", "Đánh dấu").getAttribute("data-color"), "yellow");
  assert.ok(findByText(body, "s", "gạch ngang"));
  assert.equal(findByText(body, "sub", "2").textContent, "2");
  assert.ok(findByText(body, "strong", "đậm qua class"), "class-based bold is kept");
  // Paragraph defaults from `p.MsoNormal` reach the text.
  assert.equal(closestStyled(body, "gạch ngang", "font-size"), "11pt");

  // Word list paragraphs become a bullet list with a nested item, then a separate ordered list.
  const bulletList = findByText(doc, "ul", "Mục một");
  assert.equal(bulletList.querySelectorAll(":scope > li").length, 1);
  assert.ok(findByText(bulletList, "li li", "Mục con"));
  const orderedList = findByText(doc, "ol", "Bước một");
  assert.equal(orderedList.querySelectorAll(":scope > li").length, 2);
  assert.ok(!bulletList.textContent.includes("Bước"));
  // Typed markers and their spacer spans are gone; list items are not indented a second time.
  assert.doesNotMatch(doc.textContent, /·|\b1\.\s|Symbol/);
  assert.equal(doc.querySelector("li p[data-indent]"), null);
});

test("UEditor keeps Google Docs alignment of the first pasted line, highlight and run styles", async () => {
  const { editor } = await pasteInto(GOOGLE_DOCS_HTML);
  const doc = parse(editor.getHTML());

  const title = findByText(doc, "p", "Tiêu đề Docs");
  assert.match(styleOf(title), /text-align: center/, "first pasted paragraph keeps its source alignment");
  assert.equal(findByText(title, "mark", "Tiêu đề Docs").getAttribute("data-color"), "rgb(255, 255, 0)");
  assert.equal(closestStyled(title, "Tiêu đề Docs", "font-size"), "20pt");
  assert.equal(closestStyled(title, "Tiêu đề Docs", "color"), "rgb(255, 0, 0)");
  assert.ok(title.querySelector("strong"));

  const line = findByText(doc, "p", "nghiêng");
  assert.ok(findByText(line, "em", "nghiêng gạch chân"));
  assert.ok(findByText(line, "u", "nghiêng gạch chân"));
  assert.ok(findByText(line, "s", "mũ"));
  assert.ok(findByText(line, "sup", "mũ"));
  assert.ok(findByText(doc, "ul li", "Gạch đầu dòng"));
  // Google Docs' `font-weight:normal` wrapper must not make everything bold.
  assert.equal(findByText(doc, "p", "nghiêng").querySelector("strong"), null);
});

test("UEditor keeps web page block styles, div alignment and inline backgrounds", async () => {
  const { editor } = await pasteInto(WEB_HTML);
  const doc = parse(editor.getHTML());

  const heading = findByText(doc, "h2", "Tiêu đề web");
  assert.match(styleOf(heading), /text-align: center/);
  assert.equal(closestStyled(heading, "Tiêu đề web", "font-size"), "24px");
  assert.equal(closestStyled(heading, "Tiêu đề web", "color"), "rgb(32, 33, 36)");

  const paragraph = findByText(doc, "p", "Đoạn");
  assert.equal(closestStyled(paragraph, "Đoạn", "line-height"), "1.6");
  assert.equal(closestStyled(paragraph, "đậm", "color"), "rgb(95, 99, 104)");
  assert.equal(findByText(paragraph, "mark", "tô nền").getAttribute("data-color"), "rgb(255, 255, 0)");
  // White "backgrounds" from copied page chrome are not turned into highlights.
  assert.equal(Array.from(paragraph.querySelectorAll("mark")).filter((mark) => mark.textContent.includes("nền trắng")).length, 0);

  const right = findByText(doc, "p", "div phải");
  assert.match(styleOf(right), /text-align: right/);
  assert.ok(right.querySelector("em"));
  assert.equal(closestStyled(right, "div phải", "color"), "rgb(0, 128, 0)");
});

test("UEditor keeps Excel cell fonts, emphasis and vertical alignment from the clipboard stylesheet", async () => {
  const { editor } = await pasteInto(EXCEL_HTML);
  const doc = parse(editor.getHTML());
  const cells = Array.from(doc.querySelectorAll("td"));
  assert.equal(cells.length, 3);

  const [title, label, amount] = cells;
  assert.equal(title.getAttribute("colspan"), "2");
  assert.equal(title.getAttribute("data-vertical-align"), "middle");
  assert.equal(title.getAttribute("data-text-align"), "center");
  assert.equal(title.getAttribute("data-background-color"), "#FFF2CC");
  assert.ok(title.querySelector("strong"));
  assert.equal(closestStyled(title, "Tiêu đề Excel", "font-size"), "14pt");
  assert.match(closestStyled(title, "Tiêu đề Excel", "font-family"), /Arial/);
  assert.equal(closestStyled(title, "Tiêu đề Excel", "color"), "rgb(192, 0, 0)");

  // Excel's default `td { … }` rule.
  assert.equal(label.getAttribute("data-vertical-align"), "bottom");
  assert.equal(closestStyled(label, "Mặt hàng", "font-size"), "11pt");
  assert.match(closestStyled(label, "Mặt hàng", "font-family"), /Calibri/);
  assert.equal(label.querySelector("strong"), null);

  assert.equal(amount.getAttribute("data-text-align"), "right");
  assert.ok(amount.querySelector("em"));
  assert.ok(amount.querySelector("u"));
});

test("UEditor keeps OnlyOffice paragraph and table styles in mixed clipboard content", async () => {
  const { editor } = await pasteInto(ONLYOFFICE_HTML);
  const doc = parse(editor.getHTML());

  assert.match(styleOf(findByText(doc, "p", "OnlyOffice tiêu đề")), /text-align: center/);
  const body = findByText(doc, "p", "nền xanh lá");
  assert.equal(body.getAttribute("data-indent"), "2");
  assert.equal(findByText(body, "mark", "nền xanh lá").getAttribute("data-color"), "rgb(0, 255, 0)");
  assert.equal(closestStyled(body, "giãn chữ", "letter-spacing"), "2pt");

  const [first, second] = Array.from(doc.querySelectorAll("td"));
  assert.equal(first.getAttribute("data-text-align"), "center");
  assert.equal(first.getAttribute("data-vertical-align"), "middle");
  assert.equal(first.getAttribute("data-background-color"), "rgb(217, 226, 243)");
  assert.equal(first.getAttribute("data-border-style"), "solid");
  assert.ok(first.querySelector("strong"));
  assert.equal(second.getAttribute("data-text-align"), "right");
  assert.ok(second.querySelector("em"));
});

test("UEditor keeps the target paragraph formatting when pasting into existing text", async () => {
  const { editor } = await pasteInto(
    '<p style="text-align:right">pasted</p>',
    { content: '<p style="text-align: center">before after</p>' },
    (instance) => instance.commands.setTextSelection(8),
  );
  const paragraph = findByText(parse(editor.getHTML()), "p", "pasted");
  assert.match(styleOf(paragraph), /text-align: center/);
});

test("UEditor copy and paste between UEditor documents does not change the document", async () => {
  const source = await renderEditor({
    content: [
      '<h2 style="text-align: center">Heading</h2>',
      '<p style="text-align: right"><span style="font-family: Arial; font-size: 18px; color: rgb(192, 0, 0)">Styled</span> <mark data-color="#fef08a" style="background-color: #fef08a; color: inherit">mark</mark> <strong>bold</strong></p>',
      '<p data-indent="1" style="margin-left: 2rem">Indented</p>',
      "<ul><li><p>One</p><ul><li><p>Nested</p></li></ul></li></ul>",
      "<ol><li><p>First</p></li></ol>",
      '<table><tbody><tr><td data-background-color="#FFF2CC" data-text-align="right" data-vertical-align="middle" data-text-color="#c00000"><p>Cell</p></td><td><p>Plain</p></td></tr></tbody></table>',
      '<div data-type="callout"><p>Callout text</p></div>',
    ].join(""),
  });
  const sourceHtml = source.editor.getHTML();
  cleanup();

  const { editor } = await pasteInto(sourceHtml);
  const pastedHtml = editor.getHTML();
  const withoutTable = (html) => html.replace(/<table[\s\S]*<\/table>/, "<table/>");
  assert.equal(withoutTable(pastedHtml), withoutTable(sourceHtml));

  // Re-parsing a table normalizes colors to rgb() and records column widths; the look is unchanged.
  const sourceCell = parse(sourceHtml).querySelector("td");
  const pastedCell = parse(pastedHtml).querySelector("td");
  for (const property of ["background-color", "color", "vertical-align", "text-align"]) {
    assert.equal(pastedCell.style.getPropertyValue(property), sourceCell.style.getPropertyValue(property), property);
  }
  assert.equal(pastedCell.getAttribute("data-text-align"), "right");
  assert.equal(pastedCell.getAttribute("data-vertical-align"), "middle");
});

test("UEditor still applies fontFamilyPolicy to fonts that came from clipboard stylesheets", async () => {
  const disallowed = [];
  const { editor } = await pasteInto(WORD_HTML, {
    fontFamilies: [{ id: "inter", label: "Inter", value: "Inter" }],
    fontFamilyPolicy: "sanitize-paste",
    disallowedFontFamilyBehavior: "remove",
    onDisallowedFontFamily: (event) => disallowed.push(event.fontFamily),
  });
  const html = editor.getHTML();
  assert.doesNotMatch(html, /Calibri/);
  assert.ok(disallowed.some((font) => /Calibri/.test(font)));
  // Other styles survive the font filter.
  assert.match(html, /rgb\(47, 84, 150\)/);
});

test("UEditor keeps pasted styles after saving and reopening the document", async () => {
  const { editor } = await pasteInto(WORD_HTML);
  const savedHtml = editor.getHTML();
  cleanup();

  const reopened = await renderEditor({ content: savedHtml });
  assert.equal(reopened.editor.getHTML(), savedHtml);
});

const EXCEL_BLOCK_HTML = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style><!--
td {color:black; font-size:11.0pt; font-family:Calibri, sans-serif; vertical-align:bottom; border:none;}
.xl70 {font-weight:700; background:#1F4E79; color:white; text-align:center; border:.5pt solid windowtext;}
.xl71 {color:#C00000; text-align:right; font-size:12.0pt;}
.font6 {color:#00B050; font-weight:700;}
--></style></head><body><!--StartFragment--><table><col width=80 span=3><tr><td colspan=2 class=xl70>Tiêu đề gộp</td><td class=xl70>Mã</td></tr><tr><td>Hàng <font class="font6">xanh đậm</font></td><td class=xl71>1,250,000</td><td>x</td></tr><tr><td>Dòng 3</td><td>b3</td><td>c3</td></tr></table><!--EndFragment--></body></html>`;

test("UEditor pastes an Excel block into an existing table with formatting, merges and growth", async () => {
  const { editor } = await pasteInto(
    EXCEL_BLOCK_HTML,
    {
      content: [
        "<table><tbody>",
        "<tr><td colwidth=\"150\"><p>a1</p></td><td colwidth=\"90\"><p>b1</p></td></tr>",
        "<tr><td colwidth=\"150\"><p>a2</p></td><td colwidth=\"90\"><p>b2</p></td></tr>",
        "</tbody></table><p>after</p>",
      ].join(""),
    },
    (instance) => {
      let pos = null;
      instance.state.doc.descendants((node, nodePos) => {
        if (pos == null && node.isText && node.text === "a1") pos = nodePos + 1;
      });
      instance.commands.setTextSelection(pos);
    },
  );

  const doc = parse(editor.getHTML());
  assert.equal(doc.querySelectorAll("table").length, 1, "pasted into the existing table");
  const rows = Array.from(doc.querySelectorAll("tr"));
  assert.equal(rows.length, 3, "the table grows to fit the copied rows");

  const [title, code] = Array.from(rows[0].querySelectorAll("td"));
  assert.equal(title.textContent, "Tiêu đề gộp");
  assert.equal(title.getAttribute("colspan"), "2");
  assert.equal(title.getAttribute("data-background-color"), "#1F4E79");
  assert.equal(title.getAttribute("data-text-align"), "center");
  assert.equal(title.getAttribute("data-border-style"), "solid");
  assert.ok(title.querySelector("strong"));
  assert.equal(code.textContent, "Mã");

  const [label, amount] = Array.from(rows[1].querySelectorAll("td"));
  assert.ok(findByText(label, "strong", "xanh đậm"), "rich text runs inside a cell keep their format");
  assert.equal(closestStyled(label, "xanh đậm", "color"), "rgb(0, 176, 80)");
  assert.equal(amount.getAttribute("data-text-align"), "right");
  assert.equal(closestStyled(amount, "1,250,000", "color"), "rgb(192, 0, 0)");
  assert.equal(closestStyled(amount, "1,250,000", "font-size"), "12pt");
  assert.equal(rows[2].textContent, "Dòng 3b3c3");
  assert.ok(findByText(doc, "p", "after"), "content after the table is untouched");

  // The existing columns keep their widths; Excel's widths do not resize the target table.
  const widths = Array.from(rows[1].querySelectorAll("td")).map((cell) => cell.getAttribute("colwidth"));
  assert.deepEqual(widths.slice(0, 2), ["150", "90"]);

  // One undo step restores the table as it was before the paste.
  editor.commands.undo();
  const restored = parse(editor.getHTML());
  assert.equal(restored.querySelectorAll("tr").length, 2);
  assert.equal(restored.querySelector("td").textContent, "a1");
});

test("UEditor keeps Google Sheets table fonts and column widths and skips hidden rows", async () => {
  const html = [
    '<meta charset="utf-8"><google-sheets-html-origin><style type="text/css"><!--td {border: 1px solid #cccccc;}br {mso-data-placement:same-cell;}--></style>',
    '<table xmlns="http://www.w3.org/1999/xhtml" cellspacing="0" cellpadding="0" dir="ltr" border="1" style="table-layout:fixed;font-size:10pt;font-family:Arial;width:0px;border-collapse:collapse;border:none">',
    '<colgroup><col width="200"/><col width="100"/></colgroup><tbody>',
    '<tr style="height:21px;"><td style="overflow:hidden;padding:2px 3px 2px 3px;vertical-align:bottom;background-color:#ff0000;font-weight:bold;">Đỏ đậm</td><td style="overflow:hidden;padding:2px 3px 2px 3px;vertical-align:bottom;text-align:right;">42</td></tr>',
    '<tr style="display:none"><td>ẩn</td><td>ẩn</td></tr>',
    '<tr style="height:21px;"><td style="overflow:hidden;vertical-align:top;font-style:italic;font-size:14pt;">Nghiêng 14</td><td style="overflow:hidden;">b</td></tr>',
    "</tbody></table></google-sheets-html-origin>",
  ].join("");
  const { editor } = await pasteInto(html);
  const doc = parse(editor.getHTML());

  assert.equal(doc.querySelectorAll("tr").length, 2, "hidden rows are not pasted");
  assert.doesNotMatch(doc.textContent, /ẩn/);
  assert.equal(doc.querySelector("table").getAttribute("data-table-column-ratios"), "6667,3333");

  const [first, second] = Array.from(doc.querySelectorAll("tr")[0].querySelectorAll("td"));
  assert.equal(first.getAttribute("data-background-color"), "#ff0000");
  assert.ok(first.querySelector("strong"));
  assert.match(closestStyled(first, "Đỏ đậm", "font-family"), /Arial/);
  assert.equal(closestStyled(first, "Đỏ đậm", "font-size"), "10pt", "table-level font size reaches the cell");
  assert.equal(second.getAttribute("data-text-align"), "right");

  const italic = doc.querySelectorAll("tr")[1].querySelector("td");
  assert.ok(italic.querySelector("em"));
  assert.equal(closestStyled(italic, "Nghiêng 14", "font-size"), "14pt", "cell font size overrides the table");
  assert.equal(italic.getAttribute("data-vertical-align"), "top");
});
