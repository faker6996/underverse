import assert from "node:assert/strict";

// When an assertion on a DOM node fails, node:assert prints the node with every property it can
// reach: the whole jsdom window plus the React and ProseMirror trees behind it. One failure takes
// gigabytes of memory and minutes of CPU, and inside `waitFor` it repeats on every retry.
// Compare nodes by identity instead and describe them in one line.

const isDomNode = (value) => typeof value === "object" && value !== null && typeof value.nodeType === "number" && typeof value.nodeName === "string";

function describe(value) {
  if (!isDomNode(value)) return typeof value === "string" ? JSON.stringify(value) : String(value);
  if (value.nodeType !== 1) return value.nodeName;
  const attributes = Array.from(value.attributes, ({ name, value: text }) => ` ${name}="${text.slice(0, 60)}"`).join("");
  return `<${value.localName}${attributes.slice(0, 300)}>`;
}

export function installLightDomAssertions() {
  const originals = {};
  const patch = (name, holds, relation) => {
    const original = assert[name];
    originals[name] = original;
    const patched = (actual, expected, message) => {
      if (!isDomNode(actual) && !isDomNode(expected)) return original(actual, expected, message);
      if (holds(actual, expected)) return undefined;
      if (message instanceof Error) throw message;
      throw new assert.AssertionError({
        message: `${message ? `${message}\n` : ""}Expected ${describe(actual)} ${relation} ${describe(expected)}`,
        operator: name,
        stackStartFn: patched,
      });
    };
    assert[name] = patched;
  };

  patch("equal", Object.is, "to be");
  patch("strictEqual", Object.is, "to be");
  patch("notEqual", (actual, expected) => !Object.is(actual, expected), "not to be");
  patch("notStrictEqual", (actual, expected) => !Object.is(actual, expected), "not to be");

  return () => Object.assign(assert, originals);
}
