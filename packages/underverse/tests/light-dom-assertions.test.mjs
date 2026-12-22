import assert from "node:assert/strict";
import test, { after } from "node:test";

import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());

test("a failed assertion on a DOM node reports one short line", () => {
  document.body.innerHTML = '<button id="save" class="primary">Save</button>';
  const button = document.getElementById("save");

  assert.equal(button, document.querySelector("button"));
  assert.notEqual(button, null);
  assert.throws(() => assert.equal(button, null), {
    name: "AssertionError",
    message: 'Expected <button id="save" class="primary"> to be null',
  });
  assert.throws(() => assert.notEqual(button, button), assert.AssertionError);
  assert.throws(() => assert.equal(button, null, "menu must close"), /menu must close/);
});

test("other values keep the standard assertion output", () => {
  assert.throws(() => assert.equal(1, 2), /1 !== 2/);
  assert.throws(() => assert.equal("a", null), assert.AssertionError);
});
