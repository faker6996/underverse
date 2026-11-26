# UI Skill Orchestration & Conflict Resolution

This project has access to 22 UI/Frontend skills. To avoid contradictory guidance, every task has **one primary owner skill** and explicit conflict-resolution rules.

## 1. Authority Ladder (Highest to Lowest)
1. **Underverse Core Invariants** (`.agents/rules/01-underverse-core.md`) — Always wins.
2. **Explicit User Request** — If the user explicitly names a skill or design direction, honor it within Core Invariants.
3. **Primary Task-Scoped Skill** — Chosen from the Routing Matrix below.
4. **Supporting Reference Skills** — Used only for their narrow specialty (never overriding the primary owner).

## 2. Single-Owner Skill Routing Matrix

| Task / Surface | Primary Skill | Supporting Skills (Optional) |
| --- | --- | --- |
| Library component UI polish & micro-interactions (`packages/underverse/src/`) | `emil-design-eng` | `web-design-guidelines`, `mobile-native` |
| New component API design / refactoring boolean prop bloat | `vercel-composition-patterns` | `vercel-react-best-practices` |
| Existing docs/demo pages (`app/**`): UX review, layout, visual polish, copy | `impeccable` | `nextjs`, `vercel-react-best-practices` |
| Brand-new standalone showcase/marketing page | `impeccable` (`Persuade`) | `hallmark` (**only if user names Hallmark**) |
| Single element animation from scratch | `animate` | `animation-performance` |
| Multi-element motion, stagger, view swap, enter/exit sync | `choreograph` | `animate`, `animation-performance` |
| Drag, swipe, sheet, drawer, pull-to-refresh, hold-to-confirm | `gestures` | `apple-design` (math only), `mobile-native` |
| Dropped frames, jank, GPU layer / frame budget debugging | `animation-performance` | — |
| Motion audit / planning / finding places to animate (read-only) | `improve-animations` or `find-animation-opportunities` | — |
| Removing sluggish / excessive animations (subtract-only) | `remove-animations` | — |
| Naming a motion effect | `animation-vocabulary` | — |
| Route / page transitions in Next.js docs app (`app/` only) | `vercel-react-view-transitions` | `nextjs` |
| Adversarial worst-case data stress test | `break-ui` | `web-design-guidelines` |
| Accessibility (ARIA, keyboard, focus, semantics) review | `web-design-guidelines` | `impeccable` (`audit`) |
| Mobile browser / touch native feel fixes | `mobile-native` | `gestures` |
| Fluid physics math, optical typography, reduced-transparency | `apple-design` (reference only) | `emil-design-eng` |

### Impeccable Surface Mode Mapping for `app/`
- Docs pages (`app/[locale]/(pages)/docs/**`) → **Read** mode (comprehension, scanability, calm typography).
- Interactive playgrounds, `UEditor`, `DataTable`, `CalendarTimeline` demos → **Operate** mode (precision, restraint, familiar patterns).
- Home / showcase landing page (`app/[locale]/page.tsx`) → **Persuade** or **Experience** mode.

## 3. Explicitly Inactive Skills in This Repo
Do NOT activate these unless the user explicitly asks about a separate mobile/external project:
- `animate-expo`, `vercel-react-native-skills`, `expo-module`, `expo-api-routes`, `write-swift` (React Native / iOS native — not applicable to this web library).
- `ask-sonner` (Underverse ships its own `Toast` component — never introduce Sonner).

## 4. Pairwise Conflict Resolution Rules

### A. `hallmark` vs `impeccable` vs Underverse Tokens
- **Never** run `hallmark` on existing components or existing docs pages unless the user explicitly invokes `/hallmark` or names Hallmark.
- **Never** let `hallmark` scaffold `tokens.css`/`base.css`, overwrite `app/globals.css`, or insert Hallmark header stamps into `packages/underverse/`.
- When both could apply to a new page inside `app/`, default to `impeccable` so Underverse's existing OKLCH design system is preserved.

### B. `apple-design` vs Underverse Brand-Agnostic Palette
- Borrow `apple-design` for **interaction physics** (momentum projection, rubber-band formula, velocity handoff, interruptibility), **optical typography** (tighter display tracking, inverse line-height), and **media queries** (`prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`).
- **Ignore** its hardcoded `rgba(255, 255, 255, 0.6)` glass recipes, mandatory translucent navbars, or forced `system-ui` overrides when they conflict with Underverse's OKLCH tokens. Use `color-mix(in oklch, var(--popover) 80%, transparent)` if translucency is desired.

### C. `animate` / `gestures` / `emil-design-eng` vs Zero-Dependency Package
- Follow their CSS/WAAPI/Pointer-Events rules and design principles **100%**.
- **Ignore** recommendations to install `motion/react`, `vaul`, or `sonner` inside `packages/underverse/`. Translate spring/drag specs into native Pointer Events + `requestAnimationFrame` + CSS transitions (e.g., Vaul's CSS curve `cubic-bezier(0.32, 0.72, 0, 1)`).

### D. `vercel-composition-patterns` vs React 18 Peer & Semver
- Apply composition and compound-component patterns to **new components** and **additive subcomponents**.
- **Ignore** `react19-no-forwardref` inside `packages/underverse/src/` (must remain React 18+ compatible).
- **Never** delete existing boolean props on published components in minor/patch changes.

### E. `break-ui` vs Production Code
- Keep `break-ui` worst-case datasets and `"Demo data / Worst case"` toggles strictly dev-only (or inside temporary scratch/prototype routes). Never ship them in `packages/underverse/src/` or production docs UI.

### F. Output Formatting Consistency
- When invoking skills that suggest a standalone greeting ("Initial Response"), skip the greeting whenever the user already gave a concrete task.
- Keep review tables concise and compatible with terminal width limits.
