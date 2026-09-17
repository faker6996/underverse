import assert from "node:assert/strict";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import React from "./helpers/workspace-react.mjs";
import { act, cleanup, fireEvent, render } from "@testing-library/react";

import { importTsModule } from "./helpers/import-ts-module.mjs";
import { installJSDOM } from "./helpers/setup-jsdom.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const slashCommandPath = path.resolve(import.meta.dirname, "../src/components/UEditor/slash-command.tsx");

test("buildSlashCommandMessages includes categorized section messages", async () => {
  const mod = await importTsModule(slashCommandPath);
  const messages = mod.buildSlashCommandMessages((key) => {
    if (key === "slashCommand.style") return "Style";
    if (key === "slashCommand.insert") return "Insert";
    if (key === "slashCommand.upload") return "Upload";
    if (key === "slashCommand.forms") return "Forms";
    return key;
  });

  assert.equal(messages.style, "Style");
  assert.equal(messages.insert, "Insert");
  assert.equal(messages.upload, "Upload");
  assert.equal(messages.forms, "Forms");
  assert.ok(messages.text);
  assert.ok(messages.heading1);
  assert.ok(messages.image);
});

test("buildSlashCommandItems groups items into style, insert, upload, and forms categories", async () => {
  const mod = await importTsModule(slashCommandPath);
  const messages = mod.buildSlashCommandMessages((key) => key);
  const items = mod.buildSlashCommandItems({ query: "", messages });

  assert.ok(items.length >= 19);

  const styleItems = items.filter((item) => item.category === "style");
  const insertItems = items.filter((item) => item.category === "insert");
  const uploadItems = items.filter((item) => item.category === "upload");
  const formsItems = items.filter((item) => item.category === "forms");

  assert.ok(styleItems.length >= 8, "Should have style items (Text, Headings, Lists, etc.)");
  assert.ok(insertItems.length >= 5, "Should have insert items (Table, Callout, Date, etc.)");
  assert.ok(uploadItems.length >= 2, "Should have upload items (Image, File Attachment)");
  assert.ok(formsItems.length >= 3, "Should have forms items (Checkboxes, Radio)");

  // Test search filtering
  const headingQueryItems = mod.buildSlashCommandItems({ query: "h1", messages });
  assert.ok(headingQueryItems.some((item) => item.title === messages.heading1));

  const tableQueryItems = mod.buildSlashCommandItems({ query: "table", messages });
  assert.ok(tableQueryItems.some((item) => item.title === messages.table));

  const imageQueryItems = mod.buildSlashCommandItems({ query: "image", messages });
  assert.ok(imageQueryItems.some((item) => item.title === messages.image));
});

test("SlashCommandList renders categorized sections with compact modern layout and supports keyboard navigation", async () => {
  const mod = await importTsModule(slashCommandPath);
  const messages = mod.buildSlashCommandMessages((key) => {
    if (key === "slashCommand.style") return "Style";
    if (key === "slashCommand.insert") return "Insert";
    if (key === "slashCommand.upload") return "Upload";
    if (key === "slashCommand.forms") return "Forms";
    return key;
  });
  const items = mod.buildSlashCommandItems({ query: "", messages });

  let executedItem = null;
  const listRef = React.createRef();

  const { container } = render(
    React.createElement(mod.SlashCommandList, {
      ref: listRef,
      items,
      messages,
      command: (item) => {
        executedItem = item;
      },
    })
  );

  // Check section headers are rendered
  const textContent = container.textContent || "";
  assert.ok(textContent.includes("Style"));
  assert.ok(textContent.includes("Insert"));
  assert.ok(textContent.includes("Upload"));
  assert.ok(textContent.includes("Forms"));

  // Check option buttons exist and have aria attributes
  const options = container.querySelectorAll('[role="option"]');
  assert.equal(options.length, items.length);
  assert.equal(options[0].getAttribute("aria-selected"), "true");

  // Arrow navigation
  act(() => {
    listRef.current?.onKeyDown({ event: new KeyboardEvent("keydown", { key: "ArrowDown" }) });
  });
  assert.equal(options[1].getAttribute("aria-selected"), "true");

  // Enter to execute
  act(() => {
    listRef.current?.onKeyDown({ event: new KeyboardEvent("keydown", { key: "Enter" }) });
  });
  assert.equal(executedItem, items[1]);

  // Mouse hover updates active item
  act(() => {
    fireEvent.mouseEnter(options[3]);
  });
  assert.equal(options[3].getAttribute("aria-selected"), "true");
});

test("SlashCommandList does not repeat category headers when items have undefined category", async () => {
  const mod = await importTsModule(slashCommandPath);
  const messages = mod.buildSlashCommandMessages((key) => key);
  const itemsWithoutCategory = [
    { title: "Item 1", description: "desc 1", icon: () => null, command: () => {} },
    { title: "Item 2", description: "desc 2", icon: () => null, command: () => {} },
    { title: "Item 3", description: "desc 3", icon: () => null, command: () => {} },
  ];

  const { container } = render(
    React.createElement(mod.SlashCommandList, {
      items: itemsWithoutCategory,
      messages,
      command: () => {},
    })
  );

  // Style header should only be rendered ONCE for all 3 items, not 3 times!
  const headerElements = container.querySelectorAll("span.text-xs");
  assert.equal(headerElements.length, 1);
});

