"use client";

import React, { useMemo, useRef } from "react";
import { useRenderSync } from "../../hooks/useRenderSync";
import { useSmartTranslations } from "../../hooks/useSmartTranslations";
import { Check, Palette, Paintbrush, Grid } from "lucide-react";
import { cn } from "../../utils/cn";
import { Tooltip } from "../Tooltip";
import { FigmaHighlighterIcon } from "./figma-toolbar-icons";

export type UEditorColorOption = { name: string; color: string; cssClass?: string; automatic?: boolean };

export const TextColorIcon = ({ color }: { color?: string }) => {
  const underlineColor = color && color !== "inherit" ? color : "currentColor";

  return (
    <span className="relative flex h-5 w-5 items-center justify-center leading-none">
      <span className="text-[15px] font-semibold leading-none">A</span>
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full"
        style={{ backgroundColor: underlineColor }}
      />
    </span>
  );
};

export const HighlightColorIcon = ({ color }: { color?: string }) => {
  const underlineColor = color || "currentColor";

  return (
    <span className="relative flex h-5 w-5 items-center justify-center leading-none">
      <FigmaHighlighterIcon className="h-4 w-4" />
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full"
        style={{ backgroundColor: underlineColor }}
      />
    </span>
  );
};

export const CellBgColorIcon = ({ color }: { color?: string }) => {
  const underlineColor = color && color !== "inherit" ? color : "currentColor";

  return (
    <span className="relative flex h-5 w-5 items-center justify-center leading-none">
      <Paintbrush className="h-4 w-4" />
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full"
        style={{ backgroundColor: underlineColor }}
      />
    </span>
  );
};

export const CellBorderIcon = ({ color }: { color?: string }) => {
  const underlineColor = color && color !== "inherit" ? color : "currentColor";

  return (
    <span className="relative flex h-5 w-5 items-center justify-center leading-none">
      <Grid className="h-4 w-4" />
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full"
        style={{ backgroundColor: underlineColor }}
      />
    </span>
  );
};

const EDITOR_COLOR_SWATCHES = [
  "#000000",
  "#3f3f46",
  "#713f12",
  "#14532d",
  "#164e63",
  "#1e3a8a",
  "#3730a3",
  "#404040",
  "#b91c1c",
  "#c2410c",
  "#a16207",
  "#15803d",
  "#0f766e",
  "#2563eb",
  "#4f46e5",
  "#737373",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#7c3aed",
  "#a3a3a3",
  "#f43f5e",
  "#f59e0b",
  "#facc15",
  "#00e676",
  "#22d3ee",
  "#06b6d4",
  "#be185d",
  "#bdbdbd",
  "#f9a8d4",
  "#fecaca",
  "#fde68a",
  "#bbf7d0",
  "#a7f3d0",
  "#bae6fd",
  "#c4b5fd",
  "#f5f5f5",
];

function buildColorOptions(colors: string[]): UEditorColorOption[] {
  return colors.map((color) => ({ name: color.toUpperCase(), color }));
}

function getSwatchCheckClass(color: string) {
  return /^#(?:fff|ffffff)$/i.test(color) ? "text-foreground" : "text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]";
}

export const useEditorColors = () => {
  const t = useSmartTranslations("UEditor");

  const textColors = useMemo<UEditorColorOption[]>(
    () => [
      { name: t("colors.default"), color: "inherit", cssClass: "text-foreground" },
      { name: t("colors.muted"), color: "var(--muted-foreground)", cssClass: "text-muted-foreground" },
      { name: t("colors.primary"), color: "var(--primary)", cssClass: "text-primary" },
      { name: t("colors.secondary"), color: "var(--secondary)", cssClass: "text-secondary" },
      { name: t("colors.success"), color: "var(--success)", cssClass: "text-success" },
      { name: t("colors.warning"), color: "var(--warning)", cssClass: "text-warning" },
      { name: t("colors.destructive"), color: "var(--destructive)", cssClass: "text-destructive" },
      { name: t("colors.info"), color: "var(--info)", cssClass: "text-info" },
      { name: t("colors.accent"), color: "var(--accent-foreground)", cssClass: "text-accent-foreground" },
      ...buildColorOptions(EDITOR_COLOR_SWATCHES),
    ],
    [t],
  );

  const highlightColors = useMemo<UEditorColorOption[]>(
    () => [
      { name: t("colors.default"), color: "", cssClass: "" },
      { name: t("colors.muted"), color: "var(--muted)", cssClass: "bg-muted" },
      { name: t("colors.primary"), color: "color-mix(in oklch, var(--primary) 20%, transparent)", cssClass: "bg-primary/20" },
      { name: t("colors.secondary"), color: "color-mix(in oklch, var(--secondary) 20%, transparent)", cssClass: "bg-secondary/20" },
      { name: t("colors.success"), color: "color-mix(in oklch, var(--success) 20%, transparent)", cssClass: "bg-success/20" },
      { name: t("colors.warning"), color: "color-mix(in oklch, var(--warning) 20%, transparent)", cssClass: "bg-warning/20" },
      { name: t("colors.destructive"), color: "color-mix(in oklch, var(--destructive) 20%, transparent)", cssClass: "bg-destructive/20" },
      { name: t("colors.info"), color: "color-mix(in oklch, var(--info) 20%, transparent)", cssClass: "bg-info/20" },
      { name: t("colors.accent"), color: "var(--accent)", cssClass: "bg-accent" },
      ...buildColorOptions(EDITOR_COLOR_SWATCHES),
    ],
    [t],
  );

  return { textColors, highlightColors, cellBgColors: highlightColors };
};

export const EditorColorPalette = ({
  colors,
  currentColor = "",
  onSelect,
  onCustomColorSelect,
  label,
  className,
}: {
  colors: UEditorColorOption[];
  currentColor?: string | null;
  onSelect: (color: string) => void;
  onCustomColorSelect?: (color: string) => void;
  label: string;
  className?: string;
}) => {
  const t = useSmartTranslations("UEditor");
  const colorInputRef = useRef<HTMLInputElement>(null);
  const automaticColor = colors[0]?.color ?? "";
  const paletteColors = colors.slice(1);
  const customColorSelect = onCustomColorSelect ?? onSelect;
  const safeCurrentColor = currentColor ?? "";
  const normalizedCurrentColor = safeCurrentColor.toLowerCase();
  const [hexInput, setHexInput] = React.useState(safeCurrentColor.startsWith("#") ? safeCurrentColor : "");

  useRenderSync([safeCurrentColor], () => {
    setHexInput(safeCurrentColor.startsWith("#") ? safeCurrentColor : "");
  });

  const commitHex = (val: string) => {
    let formatted = val.trim();
    if (!formatted) return;
    if (!formatted.startsWith("#")) formatted = `#${formatted}`;
    if (/^#([0-9A-F]{3}){1,2}$/i.test(formatted)) {
      customColorSelect(formatted);
    }
  };

  React.useEffect(() => {
    const input = colorInputRef.current;
    if (!input) return;

    const commitColor = () => {
      customColorSelect(input.value);
      setHexInput(input.value);
    };
    input.addEventListener("change", commitColor);
    return () => input.removeEventListener("change", commitColor);
  }, [customColorSelect]);

  React.useEffect(() => {
    const input = colorInputRef.current;
    if (input) input.value = safeCurrentColor.startsWith("#") ? safeCurrentColor : "#000000";
  }, [safeCurrentColor]);

  const isAutomaticSelected = normalizedCurrentColor === (automaticColor ?? "").toLowerCase();

  return (
    <div className={cn("w-56 p-2", className)} data-ueditor-keep-open>
      <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onSelect(automaticColor)}
        className={cn(
          "mt-2 flex h-9 w-full items-center gap-3 rounded-md border px-2 text-sm transition-colors",
          "bg-muted/50 hover:bg-muted",
          isAutomaticSelected ? "border-primary text-primary" : "border-transparent text-foreground",
        )}
      >
        <span className="flex h-5 w-5 items-center justify-center rounded border border-border bg-background">
          {isAutomaticSelected && <Check className="h-3.5 w-3.5" />}
        </span>
        <span className="flex-1 text-center">{t("colors.automatic")}</span>
      </button>

      <div className="mt-2 grid grid-cols-8 gap-1">
        {paletteColors.map((c) => {
          const isSelected = normalizedCurrentColor === (c.color ?? "").toLowerCase();
          return (
            <Tooltip
              key={`${c.name}-${c.color}`}
              placement="top"
              content={<span className={cn("text-xs font-medium", c.name.startsWith("#") && "font-mono")}>{c.name}</span>}
            >
              <button
                type="button"
                aria-label={c.name}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelect(c.color)}
                className={cn(
                  "relative h-5 w-5 rounded-[3px] border transition-transform hover:scale-110",
                  isSelected ? "border-primary ring-2 ring-primary/25" : "border-border/70",
                )}
                style={{ backgroundColor: c.color || "transparent" }}
              >
                {isSelected && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <Check className={cn("h-3.5 w-3.5", getSwatchCheckClass(c.color))} />
                  </span>
                )}
              </button>
            </Tooltip>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="flex h-8 flex-1 items-center gap-1.5 rounded-md border border-input bg-muted/30 px-2">
          <span
            className="h-4 w-4 shrink-0 rounded-[2px] border border-border"
            style={{ backgroundColor: hexInput.startsWith("#") ? hexInput : safeCurrentColor.startsWith("#") ? safeCurrentColor : "transparent" }}
          />
          <input
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            onBlur={() => commitHex(hexInput)}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") {
                e.preventDefault();
                commitHex(hexInput);
              }
            }}
            placeholder="#HEX"
            className="h-full w-full bg-transparent text-xs font-mono text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => colorInputRef.current?.click()}
          title={t("colors.moreColors")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-input bg-muted/30 text-foreground transition-colors hover:bg-muted"
        >
          <Palette className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      <input
        ref={colorInputRef}
        type="color"
        defaultValue={safeCurrentColor.startsWith("#") ? safeCurrentColor : "#000000"}
        className="sr-only"
        tabIndex={-1}
      />
    </div>
  );
};
