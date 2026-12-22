# Changelog

All notable changes to `@underverse-ui/underverse` are documented in this file.

## [2.3.3] - 2026-12-22

### Changed

- **No stale frame after a prop change**: pickers, `Calendar`, `CalendarTimeline`, `ColorPicker`, `DataTable`, `OverlayControls`, `SmartImage`, and the UEditor menus now apply a new value, page, size, or default in the same render. Before, they painted the previous value once and then rendered again.
- **`Breadcrumb`** collapses a long trail in the server-rendered HTML, so it no longer shrinks after hydration.
- **`FallingIcons`** no longer restarts its animation when a parent re-renders with an inline `sizeRange` or `speedRange`.

### Fixed

- **Typing a range in `DateRangePicker`**: the field no longer erases the end date after the first digit of its year.
- **Default labels without a provider**: a locale detected from `<html lang>` no longer stays active after a `TranslationProvider` with another locale takes over.

## [2.3.2] - 2026-12-22

### Changed

- The package is built and tested against TipTap 3.35.3, React 19.3, Tailwind CSS 4.3, and `lucide-react` 1.95. Peer dependency ranges are unchanged.
- npm metadata now describes the public package.

## [2.3.1] - 2026-12-10

### Fixed

- **Responsive UEditor tables with TipTap 3.32.1 and newer**: TipTap now always returns its own pixel-based table view, which replaced the responsive UEditor view while column resizing was enabled. UEditor yields to its own view again, so percentage-width tables keep their width mode.

## [2.3.0] - 2026-12-02

### Changed

- **Default corner radius is now `smooth` (8px) instead of `pill`**: `Button`, `Input`/`Textarea`, `TagInput`, `Combobox`, `MultiCombobox`, `CategoryTreeSelect`, `DatePicker`, `DateTimePicker`, `LunarDatePicker`, `TimePicker`, `MonthYearPicker`, `ColorPicker`, and `RadioGroup` fall back to `smooth` when no `borderMode` is set on the component or in `UnderverseConfigProvider`. Icon-size buttons stay circular. To keep the previous look, set it globally: `<UnderverseConfigProvider config={{ borderMode: "pill", button: { borderMode: "pill" } }}>`.
- **`secondary` Button and Badge are neutral**: they now use a neutral gray fill (`bg-muted` / `bg-foreground/10`) with foreground text instead of a solid `--secondary` fill, so a secondary action no longer competes with the primary one. `secondary-soft` badges and gradients still use the `--secondary` brand color.
- **Button hover overlay is off by default**: `noHoverOverlay` now defaults to `true`; pass `noHoverOverlay={false}` to restore the hover gradient. The `ghost` variant has a more visible hover background.
- **Less decorative blur**: removed `backdrop-blur` from opaque surfaces (`default`/`outline`/`ghost` buttons, `Card`, `Tabs` containers), and reduced the `Modal` and `Sheet` backdrop blur from 8px to 2px.
- **Consistent picker footers**: `DatePicker`, `LunarDatePicker`, `TimePicker`, and `MonthYearPicker` footers use quiet text actions ("Today"/"Now" in the primary color, "Clear" in muted text) instead of gradient pills. Clearing a value is no longer styled as a destructive action. `MonthYearPicker` keeps a solid primary "Done".
- **Calmer motion**: removed hover scale/lift effects from day cells, month navigation, time options, switches, tree items, timeline events, and badge remove buttons, and replaced colored glow shadows (`shadow-primary/25` and similar) with neutral shadows. Press feedback (`active:scale-*`) is unchanged.
- **No more `transition-all`**: all 130 uses now transition only what they change. Most use Tailwind's `transition` (colors, opacity, shadow, transform), so layout properties no longer animate by accident. Progress bars, `Slider` fills, `Carousel` dots, and the UEditor table drag preview keep explicit size/position transitions. `CalendarTimeline` events no longer lag behind the pointer while resizing.
- **Keyboard-only focus rings on buttons**: `Slider`, `Breadcrumb`, `Modal` close, `Toast` actions, interactive `Badge`, emoji/sticker grid buttons, and the UEditor menu bar use `focus-visible` rings, so a mouse click no longer leaves a ring. Text inputs keep their focus ring.

### Build

- **UTF-8 output**: the tsup build, the per-module ESM build, and the bundle-size checks (`verify:root-tree-shaking`, `check:treeshake`) now use `charset: "utf8"`, so Vietnamese, Korean, and Japanese strings ship as UTF-8 instead of `\uXXXX` escapes. This matches what Next.js and webpack emit and keeps the root UEditor consumer bundle at about 643 KB against the 660 KB budget.

### Fixed

- **English labels in Vietnamese, Korean, and Japanese apps**: `useGlobalI18n()` now layers built-in `vi`/`ko`/`ja` defaults for every `GlobalI18nConfig` key (placeholders, empty states, "Clear all", selected counts, ARIA labels, …) under the app's own `i18n` config, using the active locale (next-intl, `TranslationProvider`, or `<html lang>`). `Combobox`, `MultiCombobox`, `CategoryTreeSelect`, `SearchInput`, `TimePicker`, `MonthYearPicker`, `Carousel`, `Modal`, `Toast`, and other components that read it no longer show English in those locales. App-provided values still win, explicit `undefined` values are ignored, and English output is unchanged. `MonthYearPicker` month names and the selected value also follow the locale (for example "Tháng 2 năm 2026", "2026년 2월").
- **`DateTimePicker` footer placement**: on medium screens the Clear/Done row rendered as a column beside the time picker; it now always sits below. "Done" uses the primary variant.
- **`Pagination` page-size label** no longer wraps onto two lines, and uses full muted-foreground contrast.

## [2.2.3] - 2026-12-01

### Fixed

- **Breadcrumb Next.js SSR crash (HTTP 500)**: Removed the dynamic `require("next/link")` shim from `Breadcrumb` (`dist/` now has zero `__require(` calls). Previously, Node SSR loaded a second React instance through `next/dist/client/link.js`, causing an Invalid Hook Call error on any page rendering a `Breadcrumb` item with `href`.
- **Hardcoded English defaults**: Replaced hardcoded English default labels with `useGlobalI18n()` lookups (with English fallback only when unset and explicit component props always taking precedence) across `DateRangePicker`, `LunarDateRangePicker`, `TimePicker` (placeholder, presets, `Now`, `Clear`, `Period`, `Valid time selected`), `MonthYearPicker` (placeholder, column labels, `This Month`, `Clear`, `Done`, `monthNames`), `SelectDropdown`, `SearchInput`, and `AccessDenied`.
- **Badge wrapping & ARIA live-region noise**: Added `whitespace-nowrap` to `Badge` base classes so multi-word badges no longer break onto two lines in narrow table columns, and removed the default `role="status"` / `aria-live="polite"` from non-live badges. Pass `live` (to opt into `role="status" aria-live="polite"`) or an explicit `role` prop when a badge should announce status updates.

### Added

- **`linkComponent` configuration**: Added optional `linkComponent?: React.ElementType` to `BreadcrumbProps`, `SimpleBreadcrumbProps`, and `UnderverseUIConfig` (`UnderverseConfigProvider`). Defaults to `"a"`; pass `next/link` globally via `<UnderverseConfigProvider config={{ linkComponent: Link }}>` or per-instance via `<Breadcrumb linkComponent={Link} />`.
- **New `GlobalI18nConfig` keys**:
  - `dateRangePlaceholder` (`DateRangePicker`, default `"Select date range..."`)
  - `lunarDateRangePlaceholder` (`LunarDateRangePicker`, default `"Select lunar date range..."`)
  - `timePresetMorning`, `timePresetAfternoon`, `timePresetEvening`, `timePresetNight` (`TimePicker` presets)
  - `timeNow`, `periodLabel` (`TimePicker` actions/headers)
  - `monthLabel`, `yearLabel`, `thisMonth`, `done` (`MonthYearPicker` headers/actions)
  - `search` (`SearchInput` search button `aria-label` in `mode="button"`)
  - `accessDeniedTitle`, `accessDeniedDescription` (`AccessDenied` default title & description)
  - Existing keys now also wired to component defaults: `selectTime` (`TimePicker` placeholder), `selectMonthYear` (`MonthYearPicker` placeholder), `selectPlaceholder` (`SelectDropdown` placeholder), `searchPlaceholder` (`SearchInput` placeholder), `validTimeSelected` (`TimePicker` success text), `clear`, `monthNames`.
- **Badge soft variants**: Added `"primary-soft"`, `"secondary-soft"`, `"success-soft"`, `"warning-soft"`, `"danger-soft"`, `"destructive-soft"`, and `"info-soft"` variants backed by semantic `*-soft` theme tokens, plus exported `BadgeProps`, `NotificationBadgeProps`, `BreadcrumbItem`, and `BreadcrumbProps`.

### Changed

- **Semantic tokens without arbitrary opacity overrides**: Updated `Badge` variant borders/hovers to use `border-transparent`, `border-border`, `hover:bg-accent`, and `hover:opacity-90` instead of opacity-tinted borders/hovers (`border-*/20`, `border-border/50`, `hover:bg-*/80`), and replaced raw Tailwind palette gradients (`from-amber-400`, `from-orange-400`, `to-rose-400`, etc.) in `TimePicker` presets with semantic surface/accent tokens.

## [2.1.0] - 2026-11-16

### Changed

- **Module-preserving ESM build**: `dist/` now contains one ESM file per source module (`dist/components/Button.js`, `dist/utils/cn.js`, `dist/locales/en.js`, …) and `dist/index.js` only re-exports them. Previously `dist/index.js` was a ~12,300-line module that statically imported every heavy chunk, so bundlers that tree-shake per module (Turbopack, webpack) loaded far more than a page used. Measured with esbuild: `import { Button }` drops from 77.2 KB to 12.6 KB gzip, `import { cn }` from 77.2 KB to 8.7 KB, and a typical public page (`Button, Modal, Pagination, Breadcrumb, SearchInput, ToastProvider, useToast, cn`) from 97.3 KB to 73.4 KB. In a sample Next.js 16 app built with Turbopack, the library JS on a `Button`-only page drops from ~77 KB to ~15 KB gzip.
- **`"use client"` directives**: modules that use React client APIs now begin with `"use client"`; pure modules (`cn`, `DateUtils`, `LunarUtils`, constants, `underverseMessages`/`getUnderverseMessages`, UEditor content helpers such as `prepareUEditorContentForSave`) do not, so they can be imported from React Server Components. Client components can also be rendered directly from Server Components without app-side wrapper files.
- `/ueditor`, `/data-table`, and `/calendar-timeline` ESM subpaths now re-export the same modules as the root entry, so mixing root and subpath imports no longer duplicates component code or React contexts.
- The CommonJS build (`dist/*.cjs`) and the declaration files are unchanged.

### Added

- `npm run check:treeshake` (also part of `npm run build` and therefore CI) bundles typical consumers with esbuild and fails if TipTap, ProseMirror, lowlight, highlight.js, or the UEditor/DataTable/CalendarTimeline/Calendar/EmojiPicker modules reach a page that does not use them, or if the gzip budget (150 KB) is exceeded.
- `dist/module-manifest.json` lists client (`"use client"`) and server-safe modules.

### Notes

- No public export was renamed or removed. Only undocumented deep imports into `dist/chunk-*.js` (never part of the `exports` map) stop working.

## [2.0.50] - 2026-09-15

### Added

- **Subpath Exports**: Added `@underverse-ui/underverse/data-table` and `@underverse-ui/underverse/calendar-timeline` entry points for fine-grained tree-shaking and isolated imports alongside `@underverse-ui/underverse/ueditor`.
- **Telegram WebP Stickers**: Replaced local sticker collections with 7 curated Telegram WebP sticker packs (336 stickers total: Pepe, Broken Cats, Spotty Dog, Memes, Hamsters, Waddles, Monkey) delivered on-demand via direct Cloudflare CDN with thumbnail (`96/`) and full display variants.
- Exported `getStickerImageUrl` and `setStickerBaseUrl` for runtime customization of sticker CDN endpoints.

### Changed

- **Package Size Optimization**: Reduced npm package tarball from 29.3 MB down to **1.3 MB** (-95.6%) and unpacked size from 42.1 MB down to **6.9 MB** (-83.6%), cutting total packaged files from 4,234 to 46.
- **Emoji Delivery**: Apple Glossy emojis are now resolved directly from jsDelivr CDN (`emoji-datasource-apple@15.1.2`) on demand, eliminating 26 MB of local image files from the package.
- **Zero Local Footprint**: Removed `postinstall` script and deleted all local sticker/emoji asset directories (`packages/underverse/stickers`, `public/stickers`).
- **Sourcemap Optimization**: Disabled default production sourcemap generation in `tsup.config.ts` (active only during `--watch`), eliminating 10.5 MB of sourcemap bloat.
- Root bundle `dist/index.js` reduced from 905 KB to 505 KB through entry-point chunking.

### Fixed

- `DataTable` sortable headers now keep their titles visually centered while the sort control remains aligned to the trailing edge.
- Package export verification (`verify-package-exports.mjs`) and smoke tests updated to cover all subpath entries in both ESM and CJS environments.

## [2.0.32] - 2026-09-09

### Added

- Added `UEditor.bubbleMenuPlacement` to keep the selection bubble menu above, below, or automatically positioned around the selection.

### Fixed

- Hardened `UEditor` table selection and layout resolution against external HTML table cells and invalid `posAtDOM()` positions, including cross-realm popup and iframe documents.

## [2.0.2] - 2026-07-28

### Added

- `CategoryTreeSelect` now supports `showTreeLines` to show or hide dashed hierarchy guide lines in recursive and virtualized trees.
- `DataTable` columns now support `headerAlign` for per-column header alignment.

### Changed

- `DataTable` headers now default to centered alignment.
- `DataTable` body cells now default to left alignment, with per-column overrides through `align`.

## [2.0.0] - 2026-07-26

### Highlights

- Preserved the existing `@underverse-ui/underverse` entry while adding the explicit `@underverse-ui/underverse/ueditor` entry for editor-focused applications.
- Hardened UEditor table, selection, indentation, formula, resize, text-wrap, and output-serialization behavior with interaction coverage.
- Added generated API contracts, package export verification, bundle budgets, and multi-version Node.js quality gates.
- Reworked the GitHub and npm READMEs around consumer installation, Tailwind setup, imports, i18n, and compatibility.

### Changed

- `Avatar` now defaults to a native `<img>` element (`imageStrategy="img"`) instead of SmartImage/next/image. This eliminates `/_next/image` requests on remount and prevents avatar flicker in dense chat/message lists. Pass `imageStrategy="next-image"` to restore the previous behaviour for large avatars that need CDN optimization.
- `Avatar` image element now has `draggable={false}` to prevent accidental drag in UI.
- `Avatar` `fallback` prop now displays only the first character (uppercased). Any string is accepted; only the first character is rendered.
- `Avatar` is now wrapped in `React.memo` to skip re-renders when props are stable.
- `Avatar` exposes `imageLoading` (`"lazy" | "eager"`, default `"lazy"`) and `imageFetchPriority` (`"high" | "low" | "auto"`) props for above-the-fold or priority avatars.
- `SmartImage` `transition` prop added (default `false`). Previous hardcoded `transition-all duration-300` made image reloads visually obvious; transition is now opt-in.
- `SmartImage` `unoptimized` prop added (default `false`). Passes through to next/image to skip CDN optimization when not needed.
- `SmartImage` `normalize` is now stable via `useCallback([fallbackSrc])` and the sync `useEffect` uses a functional update to skip redundant state writes.
- `SmartImage` error handler now also catches `.jpeg` extensions (previously only `.jpg`) and converts them to `.png`.

### Fixed

- `Tooltip` now closes immediately when its trigger is pressed, when `Escape` is pressed, or when document-level pointer interactions show the pointer is outside the trigger. This prevents portal tooltips from sticking on screen after opening dropdowns, popovers, modals, or when a modal/portal layout misses the trigger `mouseleave`.

## [1.0.34] - 2026-02-24

### Changed

- Switched OverlayScrollbars architecture to strict component-level opt-in.
- `OverlayScrollbarProvider` is now config-only (no global DOM scan, no global MutationObserver).
- Added dedicated `OverlayScrollArea` wrapper for heavy scroll zones.
- Added `useOverlayScrollbar?: boolean` (default `false`) on:
  - `ScrollArea`
  - `Table`
  - `DataTable`
  - `Combobox`
  - `MultiCombobox`
  - `CategoryTreeSelect`
- Hard skip safety kept for:
  - `html`, `body`
  - `[data-radix-portal]`
  - `[role=\"dialog\"]`
  - `[aria-modal=\"true\"]`
  - `[data-sonner-toaster]`
- Removed global selector behavior from docs/recipes and marked `selector` prop deprecated (ignored).

## [1.0.32] - 2026-02-24

### Changed

- Standardized OverlayScrollbars initialization to explicit marker targeting only:
  - Provider now initializes only on `[data-os-scrollbar]`.
  - Removed generic overflow class scanning (`.overflow-*`).
- Hardened provider behavior for production:
  - No initialization on `document.body` / `document.documentElement`.
  - Excludes portal / modal / toast trees:
    - `[data-radix-portal]`
    - `[role="dialog"]`
    - `[aria-modal="true"]`
    - `[data-sonner-toaster]`
  - Supports node-level opt-out with `data-os-ignore`.
- Added provider configuration props:
  - `enabled` (default `true`)
  - `theme` (default `os-theme-underverse`)
  - `visibility`
  - `autoHide`
  - `autoHideDelay`
  - `dragScroll`
  - `clickScroll`
  - `selector` (default `.overflow-auto, .overflow-y-auto, .overflow-x-auto, .overflow-scroll, .overflow-y-scroll, .overflow-x-scroll, textarea, [data-os-scrollbar]`)
  - `exclude` (default `html, body, [data-os-ignore], [data-radix-portal], [role='dialog'], [aria-modal='true'], [data-sonner-toaster]`)
- Exported provider prop type:
  - `OverlayScrollbarProviderProps`

### Updated Components

- Provider now covers common scrollable surfaces by default via global selector, so Underverse components do not require per-component manual marker wiring.

### Internal

- `Popover` now sets `role="dialog"` only when `modal=true`, avoiding accidental exclusion for non-modal popovers.
- Moved to default global selector behavior, so apps no longer need to add `data-os-scrollbar` manually to each Underverse component.

### Testing

- Added controller-level tests for:
  - selector initialization
  - exclude behavior
  - dynamic add/remove cleanup
  - portal safety with wide selectors
  - destroy cleanup (memory leak prevention)

### Migration

- Mount a single `OverlayScrollbarProvider` from the package at app root.
- Remove app-local DOM-scanning scrollbar providers.
- Keep `overlayscrollbars/overlayscrollbars.css` imported globally.
- Default is already global selector mode. Override `selector` only if you need custom scope.
- For app-specific opt-out nodes, use `data-os-ignore`.
