"use client";

import React from "react";
import type { Editor } from "@tiptap/core";
import { cn } from "../../utils/cn";
import { useSmartTranslations } from "../../hooks/useSmartTranslations";
import { CellBgColorIcon, EditorColorPalette, HighlightColorIcon, TextColorIcon, useEditorColors } from "./colors";
import {
  getTableColumnBackgroundColor,
  getTableColumnHighlightColor,
  getTableColumnTextColor,
  getTableRowBackgroundColor,
  getTableRowHighlightColor,
  getTableRowTextColor,
  setTableColumnBackgroundColor,
  setTableColumnHighlightColor,
  setTableColumnTextColor,
  setTableRowBackgroundColor,
  setTableRowHighlightColor,
  setTableRowTextColor,
} from "./table-cell-commands";

type ColorTab = "cellBg" | "text" | "highlight";
type Axis = "row" | "column";

const COLOR_GETTERS = {
  row: { cellBg: getTableRowBackgroundColor, text: getTableRowTextColor, highlight: getTableRowHighlightColor },
  column: { cellBg: getTableColumnBackgroundColor, text: getTableColumnTextColor, highlight: getTableColumnHighlightColor },
} as const;

const COLOR_SETTERS = {
  row: { cellBg: setTableRowBackgroundColor, text: setTableRowTextColor, highlight: setTableRowHighlightColor },
  column: { cellBg: setTableColumnBackgroundColor, text: setTableColumnTextColor, highlight: setTableColumnHighlightColor },
} as const;

export interface TableAxisColorMenuProps {
  editor: Editor;
  type: Axis;
  cellPos: number | null | undefined;
  index: number;
  onClose: () => void;
}

/** Cell background / text / highlight color picker for a whole table row or column. */
export const TableAxisColorMenu: React.FC<TableAxisColorMenuProps> = ({ editor, type, cellPos, index, onClose }) => {
  const t = useSmartTranslations("UEditor");
  const { textColors, highlightColors } = useEditorColors();
  const [activeTab, setActiveTab] = React.useState<ColorTab>("cellBg");

  const getters = COLOR_GETTERS[type];
  const current: Record<ColorTab, string> = {
    cellBg: getters.cellBg(editor, cellPos, index) || "",
    text: getters.text(editor, cellPos, index) || "inherit",
    highlight: getters.highlight(editor, cellPos, index) || "",
  };

  const applyColor = (color: string) => {
    COLOR_SETTERS[type][activeTab](editor, cellPos, index, color || null);
  };

  // Picking a swatch closes the menu; the custom color input applies live and keeps it open.
  const handleSelect = (color: string) => {
    applyColor(color);
    onClose();
  };

  const tabs: Array<{ key: ColorTab; title: string; label: string; icon: React.ReactNode }> = [
    {
      key: "cellBg",
      title: t("tableMenu.cellBackground"),
      label: t("tableMenu.cellBackgroundShort") || "Nền ô",
      icon: <CellBgColorIcon color={current.cellBg} />,
    },
    {
      key: "text",
      title: t("colors.textColor"),
      label: t("colors.textColorShort") || "Màu chữ",
      icon: <TextColorIcon color={current.text} />,
    },
    {
      key: "highlight",
      title: t("colors.textBackground") || t("colors.highlight"),
      label: t("colors.textBackgroundShort") || "Nền chữ",
      icon: <HighlightColorIcon color={current.highlight} />,
    },
  ];

  const colors = activeTab === "text" ? textColors : highlightColors;
  const paletteLabel = activeTab === "cellBg"
    ? t("tableMenu.cellBackground")
    : activeTab === "text"
      ? t("colors.textColor")
      : (t("colors.textBackground") || t("colors.highlight"));

  return (
    <div className="w-56 p-2" data-ueditor-keep-open>
      <div className="flex items-center p-0.5 mb-2 bg-muted/60 rounded-lg gap-0.5 border border-border/40" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            onMouseDown={(e) => e.preventDefault()}
            title={tab.title}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 text-xs font-medium rounded-md transition-colors cursor-pointer select-none outline-none focus:outline-none",
              activeTab === tab.key
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-background/40",
            )}
          >
            {tab.icon}
            <span className="truncate text-[11px]">{tab.label}</span>
          </button>
        ))}
      </div>

      <EditorColorPalette
        colors={colors}
        currentColor={current[activeTab]}
        onSelect={handleSelect}
        onCustomColorSelect={applyColor}
        label={paletteLabel}
        className="w-full p-0"
      />
    </div>
  );
};
