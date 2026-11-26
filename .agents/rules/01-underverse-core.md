# Underverse UI — Core Project Invariants (Priority Level 1)

These invariants ALWAYS take precedence over any external skill recommendation. If a skill contradicts anything below, follow this file and adapt the skill's principles to fit Underverse.

## 1. Repository & Package Boundaries
- **Single source of truth:** All library component logic lives in `packages/underverse/src/components/`.
- **App wrappers:** Files in `components/ui/` must ONLY re-export from `packages/underverse/src/components/` (except the 8 app-only components: `ColorThemeCustomizer`, `FallingIconsToggle`, `FloatingContacts`, `GlobalFallingIcons`, `LanguageSwitcher`, `ProductImageUpload`, `ThemeToggle`, `UnderverseLogo`).
- **Strict isolation:** Inside `packages/underverse/src/`, NEVER import from `@/`, `components/ui/`, `lib/`, or `packages/underverse/dist/`.
- **Public entrypoints only:** Only `.`, `./ueditor`, `./data-table`, and `./calendar-timeline` are public contracts. Never deep-import internal paths.
- **Consumer docs untouched:** `packages/underverse/AGENTS.md` is published on npm for library consumers. Keep internal contributor rules in root `AGENTS.md` and `.agents/rules/`.

## 2. Runtime & Dependency Discipline
- **React 18+ compatibility in library:** `@underverse-ui/underverse` declares `"react": ">=18"`. Inside `packages/underverse/src/`:
  - Keep `React.forwardRef` when ref forwarding is needed; use `useContext` (not React 19-only `use()`).
  - Do NOT use React 19-only `<ViewTransition>` inside library components.
  - Inside `app/` (docs/demo site), React 19 and Next.js App Router features are allowed.
- **Zero unauthorized runtime deps:** Underverse IS the UI library. NEVER install `motion`, `framer-motion`, `vaul`, `sonner`, or `@radix-ui/*` into `packages/underverse/package.json` just because a skill defaults to them. Implement animations and gestures with CSS, WAAPI, or native Pointer Events unless the user explicitly approves a new dependency.
- **Tree-shaking & assets:** Preserve `"sideEffects": false`, keep exports tree-shakeable, and keep emojis/stickers CDN-loaded with zero local image bloat in `dist/`.
- **Semver & API stability:** Never silently remove or rename exported components, types, or props in `packages/underverse/src/index.ts`.

## 3. Styling & OKLCH Semantic Token System
- **Brand-agnostic tokens:** Follow `app/globals.css` and `docs/COLOR_SYSTEM.md`. Use semantic tokens (`bg-background`, `text-foreground`, `bg-card`, `bg-popover`, `bg-surface-*`, `bg-muted`, `text-muted-foreground`, `border-border`, `border-input`, `ring-ring`, `bg-primary`, `bg-primary-soft`, `bg-destructive`, `bg-success`, `bg-warning`, `bg-info`, etc.).
- **No hardcoded colors:** Never hardcode hex/rgb/rgba colors or overwrite `:root` brand presets (`--brand-h`, `--brand-c`, `--neutral-h`, `--secondary-h`) inside library components.
- **Tailwind CSS 4:** Prefer standard Tailwind v4 utilities over arbitrary values (e.g., `w-10` instead of `w-[40px]`). Never rely on external generated `tokens.css` / `base.css` scaffolds inside the library.
- **Global config & dark mode:** Respect `UnderverseConfigProvider` (e.g., `borderMode`) and ensure WCAG AA contrast (>= 4.5:1 for text) in both light and `.dark` modes.

## 4. Dual-Tier Internationalization (i18n)
- Two separate locale directories exist:
  - `i18n/locales/{en,vi,ko,ja}.json` — Docs/demo app strings.
  - `packages/underverse/locales/{en,vi,ko,ja}.json` — Component strings bundled in the npm package.
- Before editing ANY locale JSON, read the corresponding rule file:
  - `vi`: `i18n/Vietnamese_rule.md`
  - `ko`: `i18n/Korean_rule.md`
  - `ja`: `i18n/Japanese_rule.md`
  - `en`: concise, natural product UI English aligned with the module.
- Translate by UI context, not literal word matching. Preserve JSON keys, placeholders, ICU syntax, and namespace structure exactly. Always run `npm run i18n:check` after locale edits.
- Components must still work cleanly without `next-intl` via `useSmartTranslations` fallback strings.
