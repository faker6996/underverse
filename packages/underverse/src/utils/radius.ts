export const STANDARD_BORDER_MODES = ["none", "sm", "md", "lg", "xl", "2xl", "3xl", "full"] as const;

// Bản đồ các mode quy chuẩn (3 nấc) & tương thích ngược theo thương hiệu
export const CUSTOM_BORDER_MAP = {
  sharp: "rounded", // Nấc thấp nhất: bo nhẹ 4px
  smooth: "rounded-lg", // Nấc ở giữa: bo vừa 8px
  pill: "rounded-full", // Nấc cao nhất: bo tròn viên thuốc 9999px
  daewoo: "rounded", // Alias tương thích ngược
  infiniq: "rounded-full", // Alias tương thích ngược
} as const;

export const BORDER_MODE_DOCS_TYPE = `"${STANDARD_BORDER_MODES.join('" | "')}" | "${Object.keys(CUSTOM_BORDER_MAP).join('" | "')}"`;

export type StandardBorderMode = typeof STANDARD_BORDER_MODES[number];
export type CustomBorderMode = keyof typeof CUSTOM_BORDER_MAP;
export type BorderMode = StandardBorderMode | CustomBorderMode | (string & {});

export function getBorderRadiusClass(borderMode: BorderMode | undefined = "full") {
  if (!borderMode) return "rounded-full";

  if (borderMode in CUSTOM_BORDER_MAP) {
    return CUSTOM_BORDER_MAP[borderMode as CustomBorderMode];
  }

  if (STANDARD_BORDER_MODES.includes(borderMode as StandardBorderMode)) {
    return `rounded-${borderMode}`;
  }

  return borderMode;
}

export function getPanelBorderRadiusClass(borderMode: BorderMode | undefined = "lg") {
  const resolved = borderMode ?? "lg";
  if (resolved === "full" || resolved === "infiniq" || resolved === "pill") {
    return "rounded-2xl";
  }
  return getBorderRadiusClass(resolved);
}
