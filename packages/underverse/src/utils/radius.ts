export const STANDARD_BORDER_MODES = ["none", "sm", "md", "lg", "xl", "2xl", "3xl", "full"] as const;

/** Recommended 4-tier preset modes exposed in UI switchers and theme configs. */
export const BORDER_MODE_PRESETS = ["none", "sharp", "smooth", "pill"] as const;

// Bản đồ các mode quy chuẩn (3 nấc) & tương thích ngược theo thương hiệu
export const CUSTOM_BORDER_MAP = {
  sharp: "rounded", // Nấc thấp nhất: bo nhẹ 4px
  smooth: "rounded-lg", // Nấc ở giữa: bo vừa 8px
  pill: "rounded-full", // Nấc cao nhất: bo tròn viên thuốc 9999px
  daewoo: "rounded", // Alias tương thích ngược
  infiniq: "rounded-full", // Alias tương thích ngược
} as const;

export const BORDER_MODE_DOCS_TYPE = `"${STANDARD_BORDER_MODES.join('" | "')}" | "${Object.keys(CUSTOM_BORDER_MAP).join('" | "')}"`;

export type StandardBorderMode = (typeof STANDARD_BORDER_MODES)[number];
export type CustomBorderMode = keyof typeof CUSTOM_BORDER_MAP;
export type BorderModePreset = (typeof BORDER_MODE_PRESETS)[number];
export type BorderMode = StandardBorderMode | CustomBorderMode | (string & {});
export type BorderRadiusSide = "t" | "b" | "l" | "r";

type NormalizedRadiusKey = "none" | "sm" | "sharp" | "md" | "lg" | "xl" | "2xl" | "3xl" | "full";

function normalizeBorderMode(borderMode: BorderMode): NormalizedRadiusKey | null {
  switch (borderMode) {
    case "none":
      return "none";
    case "sm":
      return "sm";
    case "sharp":
    case "daewoo":
      return "sharp";
    case "md":
      return "md";
    case "lg":
    case "smooth":
      return "lg";
    case "xl":
      return "xl";
    case "2xl":
      return "2xl";
    case "3xl":
      return "3xl";
    case "full":
    case "pill":
    case "infiniq":
      return "full";
    default:
      return null;
  }
}

// Explicit static class maps so Tailwind CSS 4 always detects and emits every utility class.
const CONTROL_RADIUS_MAP: Record<NormalizedRadiusKey, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  sharp: "rounded",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  "3xl": "rounded-3xl",
  full: "rounded-full",
};

const PANEL_RADIUS_MAP: Record<NormalizedRadiusKey, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  sharp: "rounded",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  "3xl": "rounded-3xl",
  full: "rounded-2xl",
};

const ITEM_RADIUS_MAP: Record<NormalizedRadiusKey, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  sharp: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-md",
  xl: "rounded-lg",
  "2xl": "rounded-xl",
  "3xl": "rounded-xl",
  full: "rounded-xl",
};

const BADGE_RADIUS_MAP: Record<NormalizedRadiusKey, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  sharp: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-md",
  xl: "rounded-lg",
  "2xl": "rounded-xl",
  "3xl": "rounded-2xl",
  full: "rounded-full",
};

const CHECKBOX_RADIUS_MAP: Record<NormalizedRadiusKey, string> = {
  none: "rounded-none",
  sm: "rounded-xs",
  sharp: "rounded-xs",
  md: "rounded-sm",
  lg: "rounded-md",
  xl: "rounded-md",
  "2xl": "rounded-md",
  "3xl": "rounded-lg",
  full: "rounded-md",
};

const SWITCH_RADIUS_MAP: Record<NormalizedRadiusKey, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  sharp: "rounded",
  md: "rounded-md",
  lg: "rounded-full",
  xl: "rounded-full",
  "2xl": "rounded-full",
  "3xl": "rounded-full",
  full: "rounded-full",
};

const DIRECTIONAL_CONTROL_MAP: Record<BorderRadiusSide, Record<NormalizedRadiusKey, string>> = {
  t: {
    none: "rounded-t-none",
    sm: "rounded-t-sm",
    sharp: "rounded-t",
    md: "rounded-t-md",
    lg: "rounded-t-lg",
    xl: "rounded-t-xl",
    "2xl": "rounded-t-2xl",
    "3xl": "rounded-t-3xl",
    full: "rounded-t-full",
  },
  b: {
    none: "rounded-b-none",
    sm: "rounded-b-sm",
    sharp: "rounded-b",
    md: "rounded-b-md",
    lg: "rounded-b-lg",
    xl: "rounded-b-xl",
    "2xl": "rounded-b-2xl",
    "3xl": "rounded-b-3xl",
    full: "rounded-b-full",
  },
  l: {
    none: "rounded-l-none",
    sm: "rounded-l-sm",
    sharp: "rounded-l",
    md: "rounded-l-md",
    lg: "rounded-l-lg",
    xl: "rounded-l-xl",
    "2xl": "rounded-l-2xl",
    "3xl": "rounded-l-3xl",
    full: "rounded-l-full",
  },
  r: {
    none: "rounded-r-none",
    sm: "rounded-r-sm",
    sharp: "rounded-r",
    md: "rounded-r-md",
    lg: "rounded-r-lg",
    xl: "rounded-r-xl",
    "2xl": "rounded-r-2xl",
    "3xl": "rounded-r-3xl",
    full: "rounded-r-full",
  },
};

const DIRECTIONAL_PANEL_MAP: Record<BorderRadiusSide, Record<NormalizedRadiusKey, string>> = {
  t: {
    none: "rounded-t-none",
    sm: "rounded-t-sm",
    sharp: "rounded-t",
    md: "rounded-t-md",
    lg: "rounded-t-lg",
    xl: "rounded-t-xl",
    "2xl": "rounded-t-2xl",
    "3xl": "rounded-t-3xl",
    full: "rounded-t-2xl",
  },
  b: {
    none: "rounded-b-none",
    sm: "rounded-b-sm",
    sharp: "rounded-b",
    md: "rounded-b-md",
    lg: "rounded-b-lg",
    xl: "rounded-b-xl",
    "2xl": "rounded-b-2xl",
    "3xl": "rounded-b-3xl",
    full: "rounded-b-2xl",
  },
  l: {
    none: "rounded-l-none",
    sm: "rounded-l-sm",
    sharp: "rounded-l",
    md: "rounded-l-md",
    lg: "rounded-l-lg",
    xl: "rounded-l-xl",
    "2xl": "rounded-l-2xl",
    "3xl": "rounded-l-3xl",
    full: "rounded-l-2xl",
  },
  r: {
    none: "rounded-r-none",
    sm: "rounded-r-sm",
    sharp: "rounded-r",
    md: "rounded-r-md",
    lg: "rounded-r-lg",
    xl: "rounded-r-xl",
    "2xl": "rounded-r-2xl",
    "3xl": "rounded-r-3xl",
    full: "rounded-r-2xl",
  },
};

/** Resolve control-level radius class (buttons, inputs, triggers, tabs). */
export function getBorderRadiusClass(borderMode: BorderMode | undefined = "full") {
  if (!borderMode) return "rounded-full";
  const key = normalizeBorderMode(borderMode);
  if (key) return CONTROL_RADIUS_MAP[key];
  return borderMode;
}

/** Resolve panel/surface radius class (cards, modals, popovers, tables, editors). Safely caps `pill`/`full` to `rounded-2xl`. */
export function getPanelBorderRadiusClass(borderMode: BorderMode | undefined = "lg") {
  const resolved = borderMode ?? "lg";
  const key = normalizeBorderMode(resolved);
  if (key) return PANEL_RADIUS_MAP[key];
  return resolved;
}

/** Resolve concentric inner-item radius class (dropdown rows, alerts, toasts, tooltips, calendar cells, toolbar buttons). */
export function getItemBorderRadiusClass(borderMode: BorderMode | undefined = "md") {
  const resolved = borderMode ?? "md";
  const key = normalizeBorderMode(resolved);
  if (key) return ITEM_RADIUS_MAP[key];
  return resolved;
}

/** Resolve badge/chip/tag/progress radius class. */
export function getBadgeBorderRadiusClass(borderMode: BorderMode | undefined = "md") {
  const resolved = borderMode ?? "md";
  const key = normalizeBorderMode(resolved);
  if (key) return BADGE_RADIUS_MAP[key];
  return resolved;
}

/** Resolve checkbox square-control radius class. */
export function getCheckboxBorderRadiusClass(borderMode: BorderMode | undefined = "lg") {
  const resolved = borderMode ?? "lg";
  const key = normalizeBorderMode(resolved);
  if (key) return CHECKBOX_RADIUS_MAP[key];
  return resolved;
}

/** Resolve switch track & thumb radius class. Keeps pill shape on `smooth`/`pill`, crisp square/rounded on `none`/`sharp`. */
export function getSwitchBorderRadiusClass(borderMode: BorderMode | undefined = "full") {
  const resolved = borderMode ?? "full";
  const key = normalizeBorderMode(resolved);
  if (key) return SWITCH_RADIUS_MAP[key];
  return resolved;
}

/** Resolve single-side directional radius class (e.g. `rounded-t-*`, `rounded-r-*`). */
export function getDirectionalBorderRadiusClass(
  side: BorderRadiusSide,
  borderMode: BorderMode | undefined = "lg",
  options?: { panel?: boolean },
) {
  const resolved = borderMode ?? "lg";
  const key = normalizeBorderMode(resolved);
  if (key) {
    return options?.panel ? DIRECTIONAL_PANEL_MAP[side][key] : DIRECTIONAL_CONTROL_MAP[side][key];
  }
  return resolved;
}
