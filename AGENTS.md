# Underverse UI — Workspace Agent Instructions

This repository is the monorepo for **Underverse UI**: the publishable npm package `@underverse-ui/underverse` (`packages/underverse/`) and its Next.js App Router docs/demo site (`app/`).

## Rule System & Priority Order

Modular project rules live in `.agents/rules/`. Always read and apply them in strict priority order:

1. `.agents/rules/01-underverse-core.md` — **Non-negotiable invariants (always win over any skill):** package boundaries, React 18+ library compatibility, zero unauthorized runtime deps, OKLCH semantic tokens, Tailwind CSS 4, dual-tier i18n, semver stability.
2. `.agents/rules/02-ui-skill-routing.md` — **UI skill orchestration & conflict resolution:** single-owner routing across all UI/motion/design skills, inactive skills list, and pairwise conflict rules.
3. `.agents/rules/03-motion-and-interaction.md` — **Motion, gesture & mobile-native contract:** frequency/purpose gate, CSS/WAAPI/Pointer-Events ladder, curves/durations, reduced-motion, and touch ergonomics.
4. `.agents/rules/04-component-api-and-qa.md` — **Component API, accessibility & QA:** composition patterns, overlay/portal/focus rules, worst-case layout resilience, and verification commands.

## Quick Guardrails (Always Active)

- **Source of truth:** Edit library components in `packages/underverse/src/components/`. Keep `components/ui/` as thin re-exports (except the 7 app-only components). Never edit `packages/underverse/dist/`.
- **Do not pollute consumer metadata:** `packages/underverse/AGENTS.md` is shipped on npm for library consumers — keep contributor rules here and in `.agents/rules/`.
- **Zero-dep UI library:** Inside `packages/underverse/`, never add `motion`, `framer-motion`, `vaul`, `sonner`, or `@radix-ui/*` even if a skill suggests them; translate their principles to CSS / WAAPI / native Pointer Events.
- **React 18+ inside library:** Keep `forwardRef` and `useContext` inside `packages/underverse/src/`; reserve React 19-only APIs (`use()`, `<ViewTransition>`) for `app/`.
- **Skill conflict guard:** Never auto-run `hallmark` on existing UI (only when explicitly named). Use `emil-design-eng` for library component craft, `impeccable` for `app/` pages, and `apple-design` for physics/typography reference only.
- **Verify before finishing:** Always run `npm run typecheck`, `npm run typecheck:underverse`, `npm run check:package-boundaries`, and relevant tests in `packages/underverse/tests/`.

## I18n Agent Instructions

When editing translations in `i18n/locales/` or `packages/underverse/locales/`, read the locale-specific rule file before changing any locale JSON:

- `vi`: read `i18n/Vietnamese_rule.md`
- `ko`: read `i18n/Korean_rule.md`
- `ja`: read `i18n/Japanese_rule.md`

For `en`, use concise, natural product UI English and keep terminology aligned with the module.

Always translate by UI context, not literal word matching. Preserve JSON keys, placeholders, ICU syntax, and namespace structure exactly. Run `npm run i18n:check` after editing locales.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
