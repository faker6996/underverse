import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { cleanup, render, waitFor } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

function findBulletListNode(editor) {
  let listNode = null;
  editor.state.doc.descendants((node) => {
    if (listNode === null && node.type.name === "bulletList") {
      listNode = node;
      return false;
    }
    return true;
  });
  assert.ok(listNode, "BulletList node should exist");
  return listNode;
}

test("CustomBulletList parses data-bullet-style='dash' and renders list-style-type", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/index.ts"));
  const UEditor = mod.default;
  const ref = React.createRef();

  const initialHtml = `<ul data-bullet-style="dash">
    <li><p>Item 1</p></li>
    <li><p>Item 2</p></li>
  </ul>`;

  render(React.createElement(UEditor, {
    ref,
    content: initialHtml,
    showToolbar: false,
    showBubbleMenu: false,
    showFloatingMenu: false,
  }));

  await waitFor(() => assert.ok(ref.current?.editor));
  const editor = ref.current.editor;

  const listNode = findBulletListNode(editor);
  assert.equal(listNode.attrs.bulletStyle, "dash");

  const html = editor.getHTML();
  assert.ok(html.includes('data-bullet-style="dash"'));
});

test("toggleBulletListStyle sets and updates bullet list style attributes (dash, circle, square, disc)", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/index.ts"));
  const UEditor = mod.default;
  const ref = React.createRef();

  const initialHtml = `<p>Test line</p>`;

  render(React.createElement(UEditor, {
    ref,
    content: initialHtml,
    showToolbar: false,
    showBubbleMenu: false,
    showFloatingMenu: false,
  }));

  await waitFor(() => assert.ok(ref.current?.editor));
  const editor = ref.current.editor;

  editor.commands.selectAll();

  // Set dash style
  editor.commands.toggleBulletListStyle("dash");
  let listNode = findBulletListNode(editor);
  assert.equal(listNode.attrs.bulletStyle, "dash");

  // Switch to circle style
  editor.commands.toggleBulletListStyle("circle");
  listNode = findBulletListNode(editor);
  assert.equal(listNode.attrs.bulletStyle, "circle");

  // Switch to square style
  editor.commands.toggleBulletListStyle("square");
  listNode = findBulletListNode(editor);
  assert.equal(listNode.attrs.bulletStyle, "square");

  // Switch back to disc style
  editor.commands.toggleBulletListStyle("disc");
  listNode = findBulletListNode(editor);
  assert.equal(listNode.attrs.bulletStyle, "disc");
});
