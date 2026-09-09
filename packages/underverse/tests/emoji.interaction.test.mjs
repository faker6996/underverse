import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React, { createRoot } from "./helpers/workspace-react.mjs";
import { fireEvent, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { importTsModule, requireTempModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const { NextIntlClientProvider } = requireTempModule("next-intl");
const { act } = React;

const restoreDom = installJSDOM();
after(() => restoreDom());
let mountedRoots = [];

afterEach(async () => {
  for (const entry of mountedRoots) {
    await act(async () => {
      entry.root.unmount();
    });
    entry.container.remove();
  }
  mountedRoots = [];
  document.documentElement.lang = "en";
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");
const contextsRoot = path.resolve(import.meta.dirname, "../src/contexts");

async function renderElement(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mountedRoots.push({ root, container });

  await act(async () => {
    root.render(element);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  return { container, root };
}

test("EmojiPicker filters emoji results and calls onEmojiSelect", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "EmojiPicker.tsx"));
  const EmojiPicker = mod.default;
  const user = userEvent.setup({ document: window.document });
  const selections = [];
  document.documentElement.lang = "en";

  const view = await renderElement(
    React.createElement(EmojiPicker, {
      onEmojiSelect: (emoji) => selections.push(emoji),
    }),
  );

  const searchInput = await waitFor(() => {
    const input = within(view.container).getByPlaceholderText("Search emoji");
    assert.ok(input);
    return input;
  });
  await user.type(searchInput, "heart");

  const matchingEmojiButton = await waitFor(() => {
    const button = within(window.document.body).getByRole("button", { name: "heart eyes" });
    assert.ok(button);
    return button;
  });

  await user.click(matchingEmojiButton);

  assert.deepEqual(selections, ["😍"]);
  assert.equal(searchInput.value, "");
});

test("EmojiPicker renders the configured number of columns via grid template", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "EmojiPicker.tsx"));
  const EmojiPicker = mod.default;
  document.documentElement.lang = "en";

  const view = await renderElement(
    React.createElement(EmojiPicker, {
      onEmojiSelect: () => {},
      columns: 9,
    }),
  );

  const firstCategoryGrid = await waitFor(() => {
    const grid = view.container.querySelector("[style*='grid-template-columns']");
    assert.ok(grid);
    return grid;
  });

  assert.equal(firstCategoryGrid.style.gridTemplateColumns, "repeat(9, minmax(0, 1fr))");
});

test("UEditor lazily loads the embedded callout emoji picker", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor/emoji-picker.tsx"));
  const EmbeddedEmojiPicker = mod.EmojiPicker;
  const user = userEvent.setup({ document: window.document });
  const selections = [];

  const view = await renderElement(
    React.createElement(EmbeddedEmojiPicker, {
      onSelect: (emoji) => selections.push(emoji),
    }),
  );
  const emojiButton = await waitFor(() => {
    const button = within(view.container).getByRole("button", { name: "heart eyes" });
    assert.ok(button);
    return button;
  });

  await user.click(emojiButton);
  assert.deepEqual(selections, ["😍"]);
});

test("EmojiPicker uses localized placeholder and empty state", async () => {
  const pickerMod = await importTsModule(path.join(componentsRoot, "EmojiPicker.tsx"));
  const EmojiPicker = pickerMod.default;
  const user = userEvent.setup({ document: window.document });
  document.documentElement.lang = "vi";

  const view = await renderElement(React.createElement(EmojiPicker, { onEmojiSelect: () => {} }));

  const searchInput = await waitFor(() => {
    const input = within(view.container).getByPlaceholderText("Tìm kiếm biểu tượng cảm xúc");
    assert.ok(input);
    return input;
  });
  await user.type(searchInput, "khong-co-emoji");

  await waitFor(() => {
    assert.ok(within(view.container).getByText("Không tìm thấy emoji"));
    assert.ok(within(view.container).getByText("Thử từ khóa khác"));
  });
});

test("EmojiPicker prefers NextIntlAdapter messages over document locale fallback", async () => {
  const pickerMod = await importTsModule(path.join(componentsRoot, "EmojiPicker.tsx"));
  const adapterMod = await importTsModule(path.join(contextsRoot, "NextIntlAdapter.tsx"));
  const EmojiPicker = pickerMod.default;
  const { NextIntlAdapter } = adapterMod;
  const user = userEvent.setup({ document: window.document });
  document.documentElement.lang = "en";

  const view = await renderElement(
    React.createElement(
      NextIntlClientProvider,
      {
        locale: "ko",
        onError: () => {},
        messages: {
          UEditor: {
            emojiPicker: {
              searchPlaceholder: "브리지 이모지 검색",
              noResults: "브리지 결과 없음",
              tryDifferentSearch: "브리지 다른 키워드",
            },
          },
        },
      },
      React.createElement(
        NextIntlAdapter,
        null,
        React.createElement(EmojiPicker, { onEmojiSelect: () => {} }),
      ),
    ),
  );

  const searchInput = await waitFor(() => {
    const input = within(view.container).getByPlaceholderText("브리지 이모지 검색");
    assert.ok(input);
    return input;
  });
  await user.type(searchInput, "khong-co-emoji");

  await waitFor(() => {
    assert.ok(within(view.container).getByText("브리지 결과 없음"));
    assert.ok(within(view.container).getByText("브리지 다른 키워드"));
  });
});

test("UEditor emoji suggestion inserts the selected emoji", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const UEditor = mod.default;
  const user = userEvent.setup({ document: window.document });
  document.documentElement.lang = "en";

  const view = await renderElement(
    React.createElement(UEditor, {
      content: "",
      showBubbleMenu: false,
      showFloatingMenu: false,
      showCharacterCount: false,
    }),
  );

  const editorElement = await waitFor(() => {
    const element = view.container.querySelector(".ProseMirror");
    assert.ok(element);
    return element;
  });

  await user.click(editorElement);
  await user.type(editorElement, ":heart");

  const suggestionButton = await waitFor(() => {
    const button = within(window.document.body).getByRole("button", { name: "heart eyes" });
    assert.ok(button);
    return button;
  });

  await user.click(suggestionButton);

  await waitFor(() => {
    const textContent = editorElement.textContent ?? "";
    assert.match(textContent, /😍/);
    assert.doesNotMatch(textContent, /:heart/);
  });
});

test("UEditor emoji suggestion localizes the empty state", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const UEditor = mod.default;
  const user = userEvent.setup({ document: window.document });
  document.documentElement.lang = "vi";

  const view = await renderElement(
    React.createElement(UEditor, {
      content: "",
      showBubbleMenu: false,
      showFloatingMenu: false,
      showCharacterCount: false,
    }),
  );

  const editorElement = await waitFor(() => {
    const element = view.container.querySelector(".ProseMirror");
    assert.ok(element);
    return element;
  });

  await user.click(editorElement);
  await user.type(editorElement, ":khongco");

  await waitFor(() => {
    assert.ok(within(window.document.body).getByText("Không tìm thấy emoji"));
  });
});

test("UEditor emoji suggestion prefers NextIntlAdapter messages over document locale fallback", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const adapterMod = await importTsModule(path.join(contextsRoot, "NextIntlAdapter.tsx"));
  const UEditor = mod.default;
  const { NextIntlAdapter } = adapterMod;
  const user = userEvent.setup({ document: window.document });
  document.documentElement.lang = "en";

  const view = await renderElement(
    React.createElement(
      NextIntlClientProvider,
      {
        locale: "ko",
        onError: () => {},
        messages: {
          UEditor: {
            emojiSuggestion: {
              title: "브리지 이모지",
              noResults: "브리지 제안 없음",
              showingCount: "브리지 {shown}/{total}",
            },
          },
        },
      },
      React.createElement(
        NextIntlAdapter,
        null,
        React.createElement(UEditor, {
          content: "",
          showBubbleMenu: false,
          showFloatingMenu: false,
          showCharacterCount: false,
        }),
      ),
    ),
  );

  const editorElement = await waitFor(() => {
    const element = view.container.querySelector(".ProseMirror");
    assert.ok(element);
    return element;
  });

  await user.click(editorElement);
  await user.type(editorElement, ":khongco");

  await waitFor(() => {
    assert.ok(within(window.document.body).getByText("브리지 제안 없음"));
  });
});

test("UEditor slash command inserts a table block", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const UEditor = mod.default;
  const user = userEvent.setup({ document: window.document });
  document.documentElement.lang = "en";

  const view = await renderElement(
    React.createElement(UEditor, {
      content: "",
      showBubbleMenu: false,
      showFloatingMenu: false,
      showCharacterCount: false,
    }),
  );

  const editorElement = await waitFor(() => {
    const element = view.container.querySelector(".ProseMirror");
    assert.ok(element);
    return element;
  });

  await user.click(editorElement);
  await user.type(editorElement, "/table");

  const tableCommandButton = await waitFor(() => {
    const description = within(window.document.body).getByText("Add a table");
    const button = description.closest("button");
    assert.ok(button);
    return button;
  });

  await user.click(tableCommandButton);

  await waitFor(() => {
    const table = view.container.querySelector("table");
    assert.ok(table);
    assert.equal(table.querySelectorAll("tr").length, 3);
  });
});

test("UEditor slash command inserts a calendar control that opens its date picker on click", async () => {
  const mod = await importTsModule(path.join(componentsRoot, "UEditor.tsx"));
  const UEditor = mod.default;
  const user = userEvent.setup({ document: window.document });
  document.documentElement.lang = "en";

  const view = await renderElement(
    React.createElement(UEditor, {
      content: "",
      showBubbleMenu: false,
      showFloatingMenu: false,
      showCharacterCount: false,
    }),
  );
  const editorElement = await waitFor(() => {
    const element = view.container.querySelector(".ProseMirror");
    assert.ok(element);
    return element;
  });

  await user.click(editorElement);
  await user.type(editorElement, "/date");
  const dateCommandButton = await waitFor(() => {
    const description = within(window.document.body).getByText("Insert a date from the calendar");
    const button = description.closest("button");
    assert.ok(button);
    return button;
  });

  await user.click(dateCommandButton);
  const dateControl = await waitFor(() => {
    const button = view.container.querySelector("[data-ueditor-date-picker='true'] button");
    assert.ok(button);
    return button;
  });

  assert.equal(window.document.querySelector("input[type='date']"), null);
  await user.click(dateControl);
  const todayButton = await waitFor(() => {
    const button = within(window.document.body).getByText("Today");
    assert.ok(button);
    return button;
  });
  await user.click(todayButton);

  await waitFor(() => {
    const dateNode = view.container.querySelector("[data-ueditor-date-picker='true']");
    assert.ok(dateNode);
    assert.match(dateNode.getAttribute("data-date") || "", /^\d{4}-\d{2}-\d{2}$/);
    assert.match(editorElement.textContent || "", /^\d{4}\/\d{2}\/\d{2}$/);
  });
});
