<p align="center">
  <a href="https://underverse.infiniq.com.vn/en/docs/underverse">
    <img src="https://underverse.infiniq.com.vn/logo.png" alt="Underverse UI" width="112" />
  </a>
</p>

<h1 align="center">Underverse UI Free</h1>

<p align="center">
  Typed React components for forms, data-rich interfaces, scheduling, overlays, and document editing.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@underverse-ui/underverse"><img src="https://img.shields.io/npm/v/@underverse-ui/underverse?style=flat-square&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@underverse-ui/underverse"><img src="https://img.shields.io/npm/dm/@underverse-ui/underverse?style=flat-square&label=downloads" alt="npm downloads" /></a>
  <img src="https://img.shields.io/badge/license-MIT-22c55e?style=flat-square" alt="MIT license" />
  <img src="https://img.shields.io/badge/React-18%2B-149eca?style=flat-square" alt="React 18 or newer" />
</p>

<p align="center">
  <a href="https://underverse.infiniq.com.vn/en/docs/underverse">Documentation</a>
  ·
  <a href="https://underverse.infiniq.com.vn/en/docs/underverse#featured-workflows">Featured workflows</a>
  ·
  <a href="https://underverse.infiniq.com.vn/en/docs/underverse#components">Component catalog</a>
</p>

> **Release note:** `2.0.24` is a documentation-only registry refresh built from the published `2.0.23` artifact. Its runtime JavaScript, type declarations, component assets, and MIT license are unchanged.

## What is included

- More than 60 typed components covering inputs, navigation, overlays, data display, media, scheduling, and rich-text editing.
- React 18+ support with ESM, CommonJS, and TypeScript declarations.
- Tailwind CSS 4 semantic tokens with light and dark themes.
- Built-in English, Vietnamese, Korean, and Japanese messages.
- Keyboard and ARIA behavior covered by component interaction tests.
- A generated API index and integration metadata for development tools.

## Featured component systems

| Component | Included capabilities |
| --- | --- |
| `DataTable` | Typed columns, grouped headers, sorting, selection, pagination, sticky columns, and virtualized rows. |
| `UEditor` | Tiptap-based editing, slash commands, uploads, advanced tables, formulas, cell formatting, resizing, and spreadsheet paste. |
| `CalendarTimeline` | Resource scheduling, month/week/day views, event creation, drag, resize, lanes, and large timeline virtualization. |

[Explore the visual workflows](https://underverse.infiniq.com.vn/en/docs/underverse#featured-workflows) or browse the [complete component catalog](https://underverse.infiniq.com.vn/en/docs/underverse#components).

## Installation

```bash
npm install @underverse-ui/underverse
```

Use React 18 or newer. Install only the optional peer integrations used by your application.

## Quick start

```tsx
"use client";

import {
  Button,
  DatePicker,
  TranslationProvider,
  UnderverseConfigProvider,
} from "@underverse-ui/underverse";

export function Example() {
  return (
    <TranslationProvider locale="en">
      <UnderverseConfigProvider config={{ borderMode: "lg" }}>
        <div className="flex items-center gap-3">
          <DatePicker onChange={(date) => console.log(date)} />
          <Button>Continue</Button>
        </div>
      </UnderverseConfigProvider>
    </TranslationProvider>
  );
}
```

`TranslationProvider` is optional. Components fall back to English when it is not mounted.

## Tailwind CSS setup

Tailwind ignores dependencies in `node_modules` during automatic source detection. Register the package from the stylesheet that imports Tailwind:

```css
@import "tailwindcss";
@source "../node_modules/@underverse-ui/underverse/dist";
```

The source path is relative to that stylesheet. Adjust `../` when the stylesheet lives in a deeper directory.

## Public imports

Use the root entry for the standard component API:

```tsx
import { Button, DataTable, CalendarTimeline } from "@underverse-ui/underverse";
```

Use the explicit editor entry when an application only needs UEditor:

```tsx
import UEditor, { type UEditorRef } from "@underverse-ui/underverse/ueditor";
```

Do not import files under `dist` or unpublished source paths. Only the root and `/ueditor` entries are public contracts for this release.

## UEditor example

```tsx
"use client";

import { useRef, useState } from "react";
import UEditor, { type UEditorRef } from "@underverse-ui/underverse/ueditor";

export function ArticleEditor() {
  const editorRef = useRef<UEditorRef>(null);
  const [html, setHtml] = useState("<p>Start writing…</p>");

  return (
    <UEditor
      ref={editorRef}
      content={html}
      onHtmlChange={setHtml}
      outputDebounceMs={120}
      placeholder="Type '/' for commands…"
      showCharacterCount
    />
  );
}
```

Use `outputDebounceMs` for large controlled documents. Before persisting base64 images, call `editorRef.current?.prepareContentForSave()` with an upload handler.

## Internationalization

```tsx
import { TranslationProvider } from "@underverse-ui/underverse";

<TranslationProvider locale="vi">{children}</TranslationProvider>;
```

Supported locale codes are `en`, `vi`, `ko`, and `ja`. A `next-intl` application can use `NextIntlAdapter` inside `NextIntlClientProvider`.

## Compatibility

| Runtime | Supported version |
| --- | --- |
| React | 18 and newer |
| Node.js | 18 and newer |
| Next.js | 13 and newer |
| Tailwind CSS | 4.x |
| Modules | ESM and CommonJS |
| TypeScript | Declarations included |

## Package metadata

The package ships `api-reference.json`, `llms.txt`, `agent-recipes.json`, and `AGENTS.md` alongside its runtime and type declarations. These files describe the public API and integration rules without requiring access to the source repository.

## Documentation and support

- [Overview and installation](https://underverse.infiniq.com.vn/en/docs/underverse)
- [Component catalog](https://underverse.infiniq.com.vn/en/docs/underverse#components)
- [UEditor documentation](https://underverse.infiniq.com.vn/en/docs/underverse/ueditor)
- [DataTable documentation](https://underverse.infiniq.com.vn/en/docs/underverse/data-table)
- [CalendarTimeline documentation](https://underverse.infiniq.com.vn/en/docs/underverse/calendar-timeline)

## License

The runtime distributed in this package is licensed under the MIT License.
