# Underverse — Claude Code Instructions

## Project overview

Underverse UI is a React/Next.js component library (78+ components) maintained as a monorepo. It ships both a **Next.js demo/docs app** and a **publishable npm package** (`@underverse-ui/underverse`).

## Architecture

```
underverse/
├── app/                    # Next.js App Router — demo & docs site
├── components/ui/          # Thin re-exports of package components + a few app-only components
├── i18n/                   # next-intl config + app-level locale messages
│   └── locales/            # {en,vi,ko,ja}.json — app translations
├── packages/underverse/    # Published npm package
│   ├── src/                # Component source code (the source of truth)
│   ├── tests/              # node:test + jsdom unit/interaction tests
│   ├── dist/               # Build output (do not edit)
│   └── locales/            # {en,vi,ko,ja}.json — component-level translations
├── lib/                    # Utilities and helpers
├── hooks/                  # Custom React hooks
├── contexts/               # React context providers
├── tests/e2e/              # Playwright E2E tests for the docs site
└── scripts/                # i18n check/cleanup scripts
```

## Key commands

```bash
npm run dev              # Start dev server
npm run build            # Build Next.js app
npm run typecheck        # tsc for the docs app (package: npm run typecheck:underverse)
npm run lint             # ESLint
npm run check            # Full CI gate: lint, types, docs, i18n, all package tests
npm run i18n:check       # Validate all locale keys are in sync
npm run i18n:dedupe      # Remove duplicate keys
npm run release:underverse  # Prepare a patch release (commit + tag); CI publishes when the tag is pushed
```

## Package exports & subpaths

The published package `@underverse-ui/underverse` supports root and tree-shaken subpath imports:
- `@underverse-ui/underverse` — Root export (backward compatible, all components)
- `@underverse-ui/underverse/ueditor` — Tiptap rich-text editor
- `@underverse-ui/underverse/data-table` — DataTable and virtualized table utilities
- `@underverse-ui/underverse/calendar-timeline` — Resource calendar and timeline

## Media assets & CDN architecture

- **Emojis**: 740+ Apple Glossy emojis loaded on demand via jsDelivr CDN (`emoji-datasource-apple@15.1.2`). Configurable via `setEmojiBaseUrl()`.
- **Stickers**: 336 Telegram WebP stickers (7 packs) loaded on demand via direct Cloudflare CDN (`tlgrm.eu`). Configurable via `setStickerBaseUrl()`.
- **Zero local asset bloat**: No local PNG/WebP assets shipped in `dist/` or npm package tarball; no `postinstall` script needed.

## Component conventions

- Component logic lives in `packages/underverse/src/components/`. Files in `components/ui/` only re-export from there — never add logic to them.
- Exception: app-only components in `components/ui/` (`ColorThemeCustomizer`, `FallingIconsToggle`, `FloatingContacts`, `GlobalFallingIcons`, `LanguageSwitcher`, `ProductImageUpload`, `ThemeToggle`, `UnderverseLogo`) are not part of the package.
- Do not deep-import from `packages/underverse/dist/` or internal paths.
- Tailwind CSS 4 — use CSS custom properties for theming, not hardcoded colors.
- React 19 + Next.js App Router — no legacy patterns (`getServerSideProps`, etc.).
- `tsup` build generates sourcemaps only in `--watch` mode to keep production tarball small.

## i18n — IMPORTANT

There are two separate locale directories:

| Path | Purpose |
|---|---|
| `i18n/locales/{en,vi,ko,ja}.json` | App-level (docs site, pages) |
| `packages/underverse/locales/{en,vi,ko,ja}.json` | Component strings (bundled in npm package) |

**Before editing any locale file, read the matching rule file:**

- `vi` → `i18n/Vietnamese_rule.md`
- `ko` → `i18n/Korean_rule.md`
- `ja` → `i18n/Japanese_rule.md`
- `en` → use concise, natural product UI English

After editing locales, run `npm run i18n:check` to verify key sync.

## Testing

- Package tests use `node:test` + jsdom + Testing Library in `packages/underverse/tests/*.test.mjs`. Run all with `npm run test:underverse`, or one file with `node --test --experimental-strip-types packages/underverse/tests/<name>.test.mjs`.
- New test files are picked up automatically by the glob — no need to register a script.
- Playwright (`npm run test:e2e`) only covers the docs site.
- Always run `npm run typecheck` and `npm run typecheck:underverse` before considering a task done.
