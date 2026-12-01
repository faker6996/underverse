<p align="center">
  <img src="https://underverse.infiniq.com.vn/logo.png" alt="Underverse UI" width="128" />
</p>

<h1 align="center">@underverse-ui/underverse</h1>

<p align="center">
  Production-focused React components for forms, data-heavy interfaces, overlays, scheduling, and rich-text editing.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@underverse-ui/underverse"><img src="https://img.shields.io/npm/v/@underverse-ui/underverse?style=flat-square&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@underverse-ui/underverse"><img src="https://img.shields.io/npm/dm/@underverse-ui/underverse?style=flat-square&label=downloads" alt="npm downloads" /></a>
  <a href="https://github.com/faker6996/underverse/actions/workflows/quality.yml"><img src="https://github.com/faker6996/underverse/actions/workflows/quality.yml/badge.svg" alt="quality checks" /></a>
  <a href="https://github.com/faker6996/underverse/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e?style=flat-square" alt="MIT license" /></a>
</p>

<p align="center">
  <a href="https://underverse.infiniq.com.vn/vi/docs/underverse">Documentation</a>
  ·
  <a href="https://github.com/faker6996/underverse">GitHub</a>
  ·
  <a href="https://github.com/faker6996/underverse/blob/main/packages/underverse/CHANGELOG.md">Changelog</a>
  ·
  <a href="https://github.com/faker6996/underverse/issues">Issues</a>
</p>

## Highlights

- More than 60 typed components, from basic controls to DataTable, CalendarTimeline, and UEditor.
- React 18+ support with ESM and CommonJS package outputs.
- Tailwind CSS 4 design tokens, dark-mode support, and global component configuration.
- Built-in English, Vietnamese, Korean, and Japanese UI messages.
- Keyboard and ARIA behavior covered by component interaction tests.
- Public API metadata and bundle budgets verified before publishing.

## Showcase

Recorded from the real components with fictional data. Every example lives in the [documentation](https://underverse.infiniq.com.vn/vi/docs/underverse).

### DataTable

Server-friendly querying (sort, filter, paginate), row selection, sticky header, density and column controls.

<p align="center">
  <img src="https://underverse.infiniq.com.vn/readme/datatable.gif" alt="DataTable: sorting by salary, selecting rows and filtering by name" width="900" />
</p>

### UEditor

Notion-style rich-text editor: menu bar, slash commands, lists, to-dos, quotes, tables and character count.

<p align="center">
  <img src="https://underverse.infiniq.com.vn/readme/ueditor.gif" alt="UEditor: adding a bullet and a to-do item with the slash menu" width="900" />
</p>

### CalendarTimeline

Resource timeline with month, week and day views, grouped rows, drag-to-move, resize and drag-to-create.

<p align="center">
  <img src="https://underverse.infiniq.com.vn/readme/calendar.gif" alt="CalendarTimeline: dragging an event to another room and day, switching views" width="900" />
</p>

### Forms and overlays

Input, Combobox, DatePicker, DropdownMenu, Modal and Toast working together.

<p align="center">
  <img src="https://underverse.infiniq.com.vn/readme/forms.gif" alt="Filling a form with Combobox and DatePicker, then saving with a toast and confirming in a modal" width="900" />
</p>

| DataTable | UEditor |
|---|---|
| <img src="https://underverse.infiniq.com.vn/readme/datatable.png" alt="DataTable" width="440" /> | <img src="https://underverse.infiniq.com.vn/readme/ueditor.png" alt="UEditor" width="440" /> |
| **CalendarTimeline** | **Combobox and DatePicker** |
| <img src="https://underverse.infiniq.com.vn/readme/calendar.png" alt="CalendarTimeline" width="440" /> | <img src="https://underverse.infiniq.com.vn/readme/forms.png" alt="Combobox and DatePicker" width="440" /> |

**Dark mode** uses the same design tokens:

| | |
|---|---|
| <img src="https://underverse.infiniq.com.vn/readme/datatable-dark.png" alt="DataTable in dark mode" width="440" /> | <img src="https://underverse.infiniq.com.vn/readme/calendar-dark.png" alt="CalendarTimeline in dark mode" width="440" /> |

## Installation

```bash
npm install @underverse-ui/underverse
```

The package declares its framework and feature integrations as peer dependencies. Use React 18 or newer and Tailwind CSS 4 in the consuming application.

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

Tailwind ignores dependencies in `node_modules` during automatic source detection. Register Underverse from the stylesheet that imports Tailwind:

```css
@import "tailwindcss";
@source "../node_modules/@underverse-ui/underverse/dist";
```

The source path is relative to that stylesheet, so adjust `../` when the file lives under `src/app` or another nested directory. See Tailwind's [explicit source registration](https://tailwindcss.com/docs/detecting-classes-in-source-files#explicitly-registering-sources) documentation.

Underverse uses semantic Tailwind tokens. Applications that already use shadcn-style tokens can reuse them. A minimal starter map looks like this:

<details>
<summary>Show starter theme tokens</summary>

```css
:root {
  --background: oklch(0.98 0.005 255);
  --foreground: oklch(0.22 0.012 255);
  --card: oklch(1 0 0);
  --card-foreground: var(--foreground);
  --popover: oklch(1 0 0);
  --popover-foreground: var(--foreground);
  --primary: oklch(0.55 0.18 255);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.58 0.12 280);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.955 0.01 255);
  --muted-foreground: oklch(0.4 0.012 255);
  --accent: color-mix(in oklch, var(--primary) 16%, var(--background));
  --accent-foreground: var(--foreground);
  --destructive: oklch(0.56 0.19 22);
  --destructive-foreground: oklch(0.985 0 0);
  --success: oklch(0.52 0.16 145);
  --success-foreground: oklch(0.985 0 0);
  --warning: oklch(0.62 0.16 60);
  --warning-foreground: oklch(0.16 0.012 255);
  --info: oklch(0.52 0.14 210);
  --info-foreground: oklch(0.985 0 0);
  --border: oklch(0.7 0.01 255 / 22%);
  --input: oklch(0.7 0.01 255 / 30%);
  --ring: color-mix(in oklch, var(--primary) 70%, var(--background));
  --primary-soft: color-mix(in oklab, var(--primary) 12%, var(--background));
  --secondary-soft: color-mix(in oklab, var(--secondary) 12%, var(--background));
  --destructive-soft: color-mix(in oklab, var(--destructive) 12%, var(--background));
  --success-soft: color-mix(in oklab, var(--success) 12%, var(--background));
  --warning-soft: color-mix(in oklab, var(--warning) 14%, var(--background));
  --info-soft: color-mix(in oklab, var(--info) 12%, var(--background));
  --input-focus: var(--ring);
  --input-disabled: var(--muted);
  --input-invalid: var(--destructive);
  --surface-0: var(--background);
  --surface-1: oklch(0.99 0.006 255);
  --surface-2: oklch(0.98 0.007 255);
  --surface-3: oklch(0.97 0.008 255);
  --shadow-xs: 0 1px 2px rgb(0 0 0 / 5%);
  --shadow-sm: 0 1px 3px rgb(0 0 0 / 10%);
  --shadow-md: 0 4px 6px rgb(0 0 0 / 10%);
  --shadow-lg: 0 10px 15px rgb(0 0 0 / 10%);
  --shadow-xl: 0 20px 25px rgb(0 0 0 / 12%);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary-soft: var(--primary-soft);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-secondary-soft: var(--secondary-soft);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-destructive-soft: var(--destructive-soft);
  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-success-soft: var(--success-soft);
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-warning-soft: var(--warning-soft);
  --color-info: var(--info);
  --color-info-foreground: var(--info-foreground);
  --color-info-soft: var(--info-soft);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-input-focus: var(--input-focus);
  --color-input-disabled: var(--input-disabled);
  --color-input-invalid: var(--input-invalid);
  --color-surface-0: var(--surface-0);
  --color-surface-1: var(--surface-1);
  --color-surface-2: var(--surface-2);
  --color-surface-3: var(--surface-3);
  --shadow-xs: var(--shadow-xs);
  --shadow-sm: var(--shadow-sm);
  --shadow-md: var(--shadow-md);
  --shadow-lg: var(--shadow-lg);
  --shadow-xl: var(--shadow-xl);
  --ease-soft: cubic-bezier(0.25, 1, 0.5, 1);
}
```

For the complete light/dark palette, see the [Underverse color system](https://github.com/faker6996/underverse/blob/main/docs/COLOR_SYSTEM.md).

</details>

## Imports and bundle size

The root entry is the standard public API:

```tsx
import { Button, DataTable, UEditor, CalendarTimeline } from "@underverse-ui/underverse";
```

It is tree-shakeable, backward-compatible, and protected by package bundle budgets. Existing applications do not need to change their imports when upgrading.

The ESM build keeps one file per source module (`dist/components/Button.js`, `dist/utils/cn.js`, …) and `dist/index.js` only re-exports them, so bundlers that tree-shake per module (Turbopack, webpack) load only the components a page imports. Importing `Button` does not pull in UEditor (TipTap/ProseMirror), DataTable, CalendarTimeline, Calendar, or EmojiPicker. `npm run check:treeshake` enforces this on every build.

### Server Components

Modules that use React client APIs (hooks, context, refs, event handlers) ship with `"use client"`. Pure modules do not, so React Server Components can import them straight from the root entry:

```tsx
// app/page.tsx (Server Component)
import { cn, DateUtils, LunarUtils, getUnderverseMessages, Button } from "@underverse-ui/underverse";

export default function Page() {
  // cn/DateUtils/LunarUtils/getUnderverseMessages run on the server;
  // Button is rendered as a client component — no wrapper file needed.
  return <Button className={cn("mt-4")}>Save</Button>;
}
```

`dist/module-manifest.json` lists which modules are client modules and which are server-safe.

### Subpath Entries (Code-Splitting)

For applications prioritizing minimal bundle overhead or explicit module boundaries, dedicated subpath entries are available:

```tsx
// Rich-text editor
import UEditor, { type UEditorRef } from "@underverse-ui/underverse/ueditor";

// Data table & virtualized table utilities
import DataTable, { type DataTableProps, type DataTableColumn } from "@underverse-ui/underverse/data-table";

// Resource calendar & timeline scheduling
import CalendarTimeline, { type CalendarTimelineProps } from "@underverse-ui/underverse/calendar-timeline";
```

Do not deep-import files under `dist` or `src`; only the root (`.`), `/ueditor`, `/data-table`, and `/calendar-timeline` entries are public contracts.

### Zero-Footprint Media Assets (CDN-Powered)

- **Emojis**: 740+ Apple Glossy 3D emojis are served on-demand via jsDelivr global CDN (`emoji-datasource-apple@15.1.2`) with immutable browser caching. Customize the base URL anytime using `setEmojiBaseUrl()`.
- **Stickers**: 336 high-resolution WebP stickers across 7 popular Telegram packs (Pepe, Broken Cats, Spotty Dog, Memes, Hamsters, Waddles, Monkey) are served directly via Cloudflare CDN. Customize the base URL using `setStickerBaseUrl()`.
- **No Local Bloat**: The package contains zero local image bloat and requires no `postinstall` asset copying scripts.

## UEditor

UEditor is a Tiptap-based rich-text editor with slash commands, menus, uploads, tables, formulas, cell formatting, resizing, and spreadsheet paste support.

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

[Read the UEditor guide](https://github.com/faker6996/underverse/blob/main/docs/underverseui-usage/UEditor.md) · [Read the table guide](https://github.com/faker6996/underverse/blob/main/docs/underverseui-usage/UEditor-Table-HuongDanSuDung.md)

## Internationalization

Standalone React applications can use the built-in provider:

```tsx
import { TranslationProvider } from "@underverse-ui/underverse";

<TranslationProvider locale="vi">{children}</TranslationProvider>;
```

Supported locales:

| Code | Language |
| --- | --- |
| `en` | English |
| `vi` | Tiếng Việt |
| `ko` | 한국어 |
| `ja` | 日本語 |

For a `next-intl` application, mount `NextIntlAdapter` inside `NextIntlClientProvider`. The adapter reads the active locale and messages, then falls back to the package's built-in locale messages for missing component strings.

### Global flat i18n overrides (`i18n` prop)

Pass `i18n` (`GlobalI18nConfig`) to `UnderverseNextIntlProvider` or `TranslationProvider` to localize built-in component defaults (component-level props such as `placeholder` or `title` always take precedence):

```tsx
<UnderverseNextIntlProvider
  i18n={{
    selectPlaceholder: "Chọn...",
    searchPlaceholder: "Tìm kiếm…",
    search: "Tìm kiếm",
    dateRangePlaceholder: "Chọn khoảng ngày...",
    lunarDateRangePlaceholder: "Chọn khoảng ngày âm lịch...",
    selectTime: "Chọn thời gian",
    timePresetMorning: "Sáng",
    timePresetAfternoon: "Chiều",
    timePresetEvening: "Tối",
    timePresetNight: "Đêm",
    timeNow: "Hiện tại",
    periodLabel: "Buổi",
    validTimeSelected: "Thời gian hợp lệ",
    selectMonthYear: "Chọn tháng/năm",
    monthLabel: "Tháng",
    yearLabel: "Năm",
    thisMonth: "Tháng này",
    clear: "Xóa",
    done: "Xong",
    accessDeniedTitle: "Quyền truy cập bị hạn chế",
    accessDeniedDescription: "Bạn không có quyền truy cập khu vực này.",
  }}
>
  {children}
</UnderverseNextIntlProvider>
```

### Custom link component (`next/link`)

`Breadcrumb` renders native `<a>` tags by default so it stays SSR-safe without runtime `require("next/link")` calls. To use Next.js client-side routing globally, pass `linkComponent` via `UnderverseConfigProvider` (or per-instance via `<Breadcrumb linkComponent={Link} />`):

```tsx
"use client";

import Link from "next/link";
import { UnderverseConfigProvider } from "@underverse-ui/underverse";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <UnderverseConfigProvider config={{ linkComponent: Link }}>
      {children}
    </UnderverseConfigProvider>
  );
}
```

## Optional integrations

Install and configure only the integrations used by your application:

| Feature | Integration |
| --- | --- |
| Forms | `react-hook-form` (add a resolver such as `@hookform/resolvers` + `zod` if you need schema validation) |
| UEditor | Tiptap, Lowlight, and Tippy peers declared by the package |
| Overlay scrollbars | `overlayscrollbars` and its stylesheet |
| Next.js image/i18n adapters | `next`, `next-intl` |

Overlay scrollbars are opt-in and component-scoped:

```tsx
import "overlayscrollbars/overlayscrollbars.css";
import {
  OverlayScrollbarProvider,
  ScrollArea,
} from "@underverse-ui/underverse";

<OverlayScrollbarProvider autoHide="leave">
  <ScrollArea className="h-64" useOverlayScrollbar>
    {content}
  </ScrollArea>
</OverlayScrollbarProvider>;
```

When a `Combobox` is rendered inside a secondary browser window, point its
portal at that window's document. Existing usages can omit this prop and keep
using the current document body.

```tsx
const popupContainerRef = useRef<HTMLDivElement>(null);

<Combobox
  usePortal
  getPortalContainer={() =>
    popupContainerRef.current?.ownerDocument.body ?? null
  }
  value={value}
  options={options}
  onChange={setValue}
/>;
```

## Component families

| Area | Components |
| --- | --- |
| Inputs | Input, Textarea, CheckBox, RadioGroup, Switch, Slider, TagInput |
| Selection | Combobox, MultiCombobox, CategoryTreeSelect, ColorPicker |
| Date and time | Calendar, DatePicker, DateRangePicker, DateTimePicker, TimePicker, MonthYearPicker |
| Data | Table, DataTable, Pagination, Grid, List, Timeline |
| Navigation | Tabs, Breadcrumb, DropdownMenu, Section, ScrollArea |
| Overlays | Modal, Sheet, Popover, Tooltip, Toast, Alert |
| Media and content | SmartImage, ImageUpload, FileUpload, Carousel, EmojiPicker, StickerPicker, UEditor |
| Scheduling | CalendarTimeline |

Browse every component, example, and generated API contract in the [live documentation](https://underverse.infiniq.com.vn/vi/docs/underverse).

## Compatibility

| Runtime | Support |
| --- | --- |
| React | 18 and newer |
| Node.js | 18 and newer |
| Next.js | 13 and newer |
| Tailwind CSS | 4.x |
| Module formats | ESM and CommonJS |
| TypeScript | Type declarations included |

## Package metadata

The npm package also ships:

- `api-reference.json` for a generated machine-readable export index.
- `llms.txt` and `agent-recipes.json` for coding assistants.
- `AGENTS.md` for package integration rules.

## Support

- [Documentation](https://underverse.infiniq.com.vn/vi/docs/underverse)
- [Issue tracker](https://github.com/faker6996/underverse/issues)
- [Security policy](https://github.com/faker6996/underverse/blob/main/SECURITY.md)
- [Contributing guide](https://github.com/faker6996/underverse/blob/main/CONTRIBUTING.md)

## License

[MIT](https://github.com/faker6996/underverse/blob/main/LICENSE) © Tran Van Bach
