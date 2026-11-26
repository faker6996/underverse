# Motion, Gesture & Mobile-Native Contract

Unified rules synthesized from `emil-design-eng`, `animate`, `choreograph`, `gestures`, `animation-performance`, `apple-design`, and `mobile-native` — adapted to Underverse's zero-motion-library package architecture.

## 1. Pre-Animation Gate (Run Before Writing Motion Code)
1. **Frequency Gate:**
   - **100+ times/day or keyboard-triggered** (shortcuts, slash command popup toggle, rapid cell navigation, table row focus) → **No animation.** Instant response wins.
   - **Tens of times/day** (hover states, dropdowns, comboboxes, tabs) → Minimal, fast, subtle (`125–200ms`) or none.
   - **Occasional** (modals, sheets/drawers, toasts, popovers) → Standard purposeful transition.
   - **Rare / showcase** (onboarding, landing hero, celebration) → Delight budget allowed.
2. **Purpose Gate:** Name the exact purpose: *Feedback*, *Spatial consistency*, *State indication*, *Preventing jarring change*, *Explanation*, or *Delight* (rare only). Never animate data the user is actively reading/editing (tables, calendar grids, editor content) just for decoration.

## 2. Tool Selection Ladder (Cheapest That Works)
Pick the first option that satisfies the interaction inside `packages/underverse/src/`:
1. **CSS `transition`** — Hover, press, color, opacity/transform toggles, rapidly-triggered states (toasts, switches, popovers).
2. **CSS `@starting-style`** — Mount-only entry transitions without JS state.
3. **CSS `@keyframes`** — Continuous/predetermined motion (spinners, skeletons, progress shimmer) that stays on the compositor under main-thread load. **Never** use `@keyframes` on gesture-driven or rapidly-retriggered overlays (they restart from zero on interrupt).
4. **WAAPI (`element.animate()`)** — Programmatic sequencing or interruptible animation without adding a library.
5. **Pointer Events (`setPointerCapture`) + `requestAnimationFrame`** — 1:1 drag/swipe/sheet/scrubber tracking with direct `ref.current.style.transform` writes.

## 3. Canonical Curves & Durations
- **Use design tokens, not ad-hoc magic curves.** Reuse `--ease-soft` (`cubic-bezier(0.25, 1, 0.5, 1)`) or standardize semantic tokens:
  - Strong UI `ease-out` (enter/exit): `cubic-bezier(0.23, 1, 0.32, 1)`
  - Strong `ease-in-out` (on-screen move/morph): `cubic-bezier(0.77, 0, 0.175, 1)`
  - Edge-attached sheet/drawer curve: `cubic-bezier(0.32, 0.72, 0, 1)`
  - Hover / color shift: `ease` | Constant progress / hold-to-confirm: `linear`
- **Never use `ease-in` on UI entrances or exits** (delays initial movement and feels sluggish).
- **Duration budgets:**
  - Button press `:active`: `100–160ms` (`scale(0.97)`)
  - Tooltips & small popovers: `125–200ms` (skip delay on subsequent tooltip hovers within a toolbar)
  - Dropdowns, comboboxes, selects: `150–220ms`
  - Modals, floating drawers, toasts: `200–350ms` (up to `500ms` only for full-width edge-attached mobile sheets)
- **Legacy `packages/underverse/src/utils/animations.ts` note:** Do NOT copy legacy anti-patterns from `animations.ts` into new components (such as uniform `.dropdown-item` stagger, `ease-in` `comboboxClose`, or bouncy modal overshoot). Clean them up incrementally when refactoring those components.

## 4. Non-Negotiable Motion & Performance Floor
- **Composite-only properties:** Animate `transform` and `opacity` (plus `clip-path` when justified; `height` only for accordions). Never animate `width`, `height`, `top`, `left`, `margin`, `padding`, or `border-width`.
- **Never `transition: all`:** Always specify exact properties (e.g., `transition-colors`, `transition-transform`, `transition-[transform,opacity]`).
- **Never `scale(0)`:** Enter from `scale(0.92–0.97)` + `opacity: 0`.
- **Origin & Axis:**
  - Trigger-anchored overlays (`Popover`, `DropdownMenu`, `Tooltip`, `Combobox`) scale from their trigger edge (`transform-origin`). `Modal` stays `center`.
  - Enter and exit along the **same axis** (a toast/sheet entering from bottom dismisses downward).
- **Choreography:**
  - One entrance per container: if a panel slides in, its items are already visible (never animate container + stagger children).
  - Never stagger high-frequency UI (dropdown items, menu rows, tabs, table rows).
  - Keep `will-change` off by default; add only after observing a real 1px shift or dropped frame.

## 5. Gesture & Drag Rules
- **Split Track vs Release:**
  - *Track phase (pointer down):* 1:1 tracking via `ref.current.style.transform`. Zero easing, zero React `setState` per `pointermove`, and NEVER drive child movement via an inherited parent CSS variable.
  - *Release phase (pointer up):* Dismiss on distance (`~40–50%`) **OR** velocity (flick). Snap back fast when cancelled.
  - *Boundaries:* Use progressive rubber-band resistance past edges rather than a hard wall.
  - *Hold gestures:* `linear` while holding (honest time visualization), fast `ease-out` on cancel.
- **Interruptibility:** Never lock out input during a transition; always retarget from the live presentation value.

## 6. Accessibility & Mobile-Native Platform Floor
Every interactive component and animation MUST ship with:
- **`prefers-reduced-motion: reduce`:** Replace travel/slide/scale/bounce with a short opacity cross-fade or instant state change (gentler, not broken).
- **`prefers-reduced-transparency: reduce` / `prefers-contrast: more`:** Increase background opacity and drop blur on translucent overlays.
- **Hover gating:** Prevent sticky hover on touch. Tailwind v4 `hover:` already compiles to `@media (hover: hover)`; in raw CSS, wrap hover transforms in `@media (hover: hover) and (pointer: fine)`.
- **Touch ergonomics:**
  - Interactive touch targets `>= 44x44px` (use an invisible `::before` hit area for compact icon buttons).
  - Set explicit `touch-action` (`pan-y` on horizontal carousels, `pan-x` on vertical sheets, `manipulation` on tap controls).
  - Keep mobile `<input>` / `<textarea>` / `<select>` font-size `>= 16px` (or responsive `text-base sm:text-sm`) to prevent iOS auto-zoom without disabling pinch-zoom.
  - Use `100dvh` (app shells/drawers) or `100svh` (heroes) instead of `100vh`.
  - Respect `env(safe-area-inset-*)` on edge-pinned bars and bottom sheets.
  - Apply `select-none` (`user-select: none`) on buttons/tabs/drag handles only — NEVER on readable body or table text.
