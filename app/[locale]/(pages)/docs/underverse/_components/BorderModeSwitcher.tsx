"use client";

import React from "react";
import { Square, SquareRoundCorner, Circle, Sparkles } from "lucide-react";
import { DropdownMenu, DropdownMenuItem, type BorderModePreset } from "@underverse-ui/underverse";
import { cn } from "@/lib/utils/cn";

export type DocsBorderModeOption = "default" | BorderModePreset;

interface BorderModeSwitcherProps {
  value: DocsBorderModeOption;
  onChange: (value: DocsBorderModeOption) => void;
}

const OPTIONS: Array<{
  value: DocsBorderModeOption;
  label: string;
  hint: string;
  previewClass: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "default", label: "Default", hint: "Component default", previewClass: "rounded-lg", icon: Sparkles },
  { value: "none", label: "None", hint: "0px — Square", previewClass: "rounded-none", icon: Square },
  { value: "sharp", label: "Sharp", hint: "4px — Subtle", previewClass: "rounded", icon: SquareRoundCorner },
  { value: "smooth", label: "Smooth", hint: "8px — Balanced", previewClass: "rounded-lg", icon: SquareRoundCorner },
  { value: "pill", label: "Pill", hint: "Full / 16px panel", previewClass: "rounded-full", icon: Circle },
];

export default function BorderModeSwitcher({ value, onChange }: BorderModeSwitcherProps) {
  const activeOption = OPTIONS.find((opt) => opt.value === value) ?? OPTIONS[0];

  return (
    <DropdownMenu
      placement="bottom-end"
      contentClassName="w-52 p-1.5"
      trigger={
        <button
          type="button"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/70 bg-muted/35 px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Border radius mode: ${activeOption.label}`}
          title={`Border radius mode: ${activeOption.label}`}
        >
          <span
            aria-hidden="true"
            className={cn("h-3.5 w-3.5 border-2 border-primary bg-primary/15 transition-[border-radius] duration-150", activeOption.previewClass)}
          />
          <span className="hidden sm:inline">{activeOption.label}</span>
        </button>
      }
    >
      <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Border Radius
      </div>
      {OPTIONS.map((option) => {
        const isActive = option.value === value;
        return (
          <DropdownMenuItem
            key={option.value}
            onClick={() => onChange(option.value)}
            className={cn(isActive && "bg-primary/10 text-primary")}
          >
            <span className="flex w-full items-center gap-2.5">
              <span
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-3.5 shrink-0 border-2",
                  option.previewClass,
                  isActive ? "border-primary bg-primary/20" : "border-muted-foreground/60",
                )}
              />
              <span className="flex min-w-0 flex-1 flex-col text-left leading-tight">
                <span className="text-xs font-medium">{option.label}</span>
                <span className="text-[10px] text-muted-foreground">{option.hint}</span>
              </span>
              {isActive && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
            </span>
          </DropdownMenuItem>
        );
      })}
    </DropdownMenu>
  );
}
