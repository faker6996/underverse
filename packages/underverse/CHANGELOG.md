# Changelog

All notable changes to `@underverse-ui/underverse` are documented in this file.

## [Unreleased] — planned as 2.1.0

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
