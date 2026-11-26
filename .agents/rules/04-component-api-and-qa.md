# Component API, Accessibility & Pre-Ship QA Rules

Unified engineering standards combining `vercel-composition-patterns`, `vercel-react-best-practices`, `web-design-guidelines`, `break-ui`, and Underverse's CI quality gates.

## 1. Component API & Composition
- **Avoid boolean prop proliferation on new components:** Prefer explicit variants (`variant`, `size`) or compound subcomponents sharing React Context over stacking mutually exclusive boolean flags (`isCompact`, `isFloating`, `isInline`, `withIconOnly`, ...).
- **Backward compatibility first:** When improving existing published components, add composable APIs alongside legacy props instead of removing or changing existing prop behavior.
- **Typed public surface:** Export explicit `*Props` interfaces/types and concise JSDoc comments in `packages/underverse/src/index.ts` (so `api-reference.json` and docs generation stay accurate).
- **React performance:** Avoid creating inline object/array/function identities inside hot render loops (`DataTable`, `CalendarTimeline`, virtualized lists); memoize derived collections and keep `pointermove`/`scroll` handlers off React state.

## 2. Overlay, Scrollbar & Focus Discipline
- **Portals:** Respect `overlay-portal-context` and `UEditorPortalContext` so popovers, tooltips, dropdowns, and color pickers inside modals/editors layer and position cleanly without clipping.
- **OverlayScrollbars:** Keep `OverlayScrollbarProvider` opt-in (`useOverlayScrollbar`) and component-scoped; never introduce global DOM scanners or attach overlay scrollbars to `html`, `body`, `[role="dialog"]`, or `[aria-modal="true"]`.
- **Keyboard & Focus:**
  - Every interactive element MUST have a clear `:focus-visible` indicator using `--ring` (appearing instantly, never hidden with `outline: none` without a replacement).
  - Support `Escape` to dismiss overlays, `Arrow` keys + `Home`/`End` for menus/tabs/pickers, and focus restoration to the trigger on close.
  - Provide accessible names (`aria-label`, `aria-labelledby`, `<Label htmlFor>`) for icon-only buttons, inputs, and dialogs (`role="dialog"`, `aria-modal="true"`).

## 3. Layout Resilience & Worst-Case Data (`break-ui` Floor)
Every component and docs screen should withstand realistic production edge cases by default:
- **Flex & Grid overflow safety:**
  - Put `min-w-0` on flex text children and `minmax(0, 1fr)` on grid tracks that hold text or media.
  - Put `shrink-0` on avatars, icons, status badges, and fixed-size action buttons so they never squish into ovals.
  - Apply `break-words` (`overflow-wrap: break-word`) or explicit `truncate` + tooltip on user-generated strings, emails, and long Vietnamese/CJK/German labels.
- **Numeric stability:** Use `tabular-nums` (`font-variant-numeric: tabular-nums`) for counts, prices, pagination indices, timestamps, and progress indicators so numbers don't jitter on update.
- **State completeness:** Verify every UI surface across:
  - Empty (0 items), single item (1 item / pluralization), and large datasets (virtualization or pagination).
  - Missing optional fields (avatar, subtitle, description, badge).
  - Loading, disabled, read-only, and inline error states.
  - Light & dark modes, narrow width (`320px`), and `200%` text zoom.

## 4. Verification Gates Before Completion
Run the relevant checks after edits and fix all failures before reporting done:

- **Library component changes (`packages/underverse/src/**`):**
  1. `npm run typecheck:underverse`
  2. `npm run check:package-boundaries`
  3. Targeted tests: `node --test --experimental-strip-types packages/underverse/tests/<target>.test.mjs` (or `npm run test:underverse`)
- **Public API or export changes (`packages/underverse/src/index.ts`, subpath entries):**
  1. `npm run docs:generate-api` (if API changed) and `npm run docs:check`
  2. `npm --prefix packages/underverse run build` (runs typecheck, boundaries, API gen, `tsup`, export verify, and tree-shaking checks)
- **Docs / app changes (`app/**`, `components/**`):**
  1. `npm run typecheck` and `npm run typecheck:app`
  2. `npm run lint`
- **Locale changes (`i18n/locales/**` or `packages/underverse/locales/**`):**
  1. `npm run i18n:check` and `npm run i18n:check-locales`
- **Full pre-merge / release confidence:** `npm run check`
