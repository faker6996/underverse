"use client";

import { Moon, Sun, Monitor } from "lucide-react";
import Button from "./Button";
import { cn } from "../utils/cn";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useHydrated } from "../hooks/useHydrated";
import { resolveUEditorPortalContainer } from "./overlay-portal-context";
import { getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

export type ThemeMode = "light" | "dark" | "system";

/** Public props for the `ThemeToggleHeadless` component. */
export interface ThemeToggleHeadlessProps {
  theme: ThemeMode;
  onChange: (theme: ThemeMode) => void;
  labels?: {
    heading?: string;
    light?: string;
    dark?: string;
    system?: string;
  };
  className?: string;
  /** Resolve the document element that should receive the menu portal. */
  getPortalContainer?: () => HTMLElement | null;
  borderMode?: BorderMode;
}

export default function ThemeToggleHeadless({
  theme,
  onChange,
  labels,
  className,
  getPortalContainer,
  borderMode,
}: ThemeToggleHeadlessProps) {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.dropdownMenu?.borderMode ?? globalConfig.borderMode;
  const menuRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-lg";
  const [isOpen, setIsOpen] = useState(false);
  const isHydrated = useHydrated();
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

  const themes = [
    { value: "light" as const, label: labels?.light ?? "Light", icon: Sun },
    { value: "dark" as const, label: labels?.dark ?? "Dark", icon: Moon },
    { value: "system" as const, label: labels?.system ?? "System", icon: Monitor },
  ];

  const current = isHydrated ? themes.find((t) => t.value === theme) || themes[2] : themes[2];
  const CurrentIcon = current.icon;

  const prepareOpen = (trigger: HTMLButtonElement) => {
    const rect = trigger.getBoundingClientRect();
    const ownerDocument = trigger.ownerDocument;
    const ownerWindow = ownerDocument?.defaultView;
    if (!ownerWindow) return;
    const scrollTop = ownerWindow.pageYOffset || ownerDocument.documentElement.scrollTop;
    const scrollLeft = ownerWindow.pageXOffset || ownerDocument.documentElement.scrollLeft;
    const width = 192; // w-48
    const left = rect.right + scrollLeft - width;
    const top = rect.bottom + scrollTop + 8;
    const requestedContainer = resolveUEditorPortalContainer(getPortalContainer, undefined, ownerDocument);

    setDropdownPosition({ top, left, width });
    setPortalContainer(requestedContainer?.ownerDocument === ownerDocument ? requestedContainer : ownerDocument.body);
  };

  return (
    <div className={cn("relative", className)}>
      <Button
        variant="ghost"
        size="icon"
        onClick={(event) => {
          const next = !isOpen;
          if (next) prepareOpen(event.currentTarget);
          setIsOpen(next);
        }}
        className="bg-muted hover:bg-accent"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={labels?.heading ?? "Theme"}
      >
        <CurrentIcon className="h-5 w-5" />
      </Button>

      {isOpen && (
        <>
          {portalContainer &&
            createPortal(<div className="fixed inset-0 z-99998" onClick={() => setIsOpen(false)} />, portalContainer)}

          {portalContainer && dropdownPosition &&
            createPortal(
              <div
                className={cn("z-99999 bg-card border border-border/50 shadow-lg overflow-hidden", menuRadiusClass)}
                style={{ position: "absolute", top: dropdownPosition.top, left: dropdownPosition.left, width: dropdownPosition.width }}
                onMouseDown={(e) => e.stopPropagation()}
                role="menu"
              >
                <div className="p-2">
                  <div className="px-3 py-2 text-sm font-medium text-muted-foreground border-b border-border/50 mb-2">
                    {labels?.heading ?? "Theme"}
                  </div>
                  {themes.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          onChange(opt.value);
                          setIsOpen(false);
                        }}
                        className={cn(
                          "w-full justify-start gap-3 h-auto py-2 px-3",
                          active && "bg-primary/10 text-primary"
                        )}
                        role="menuitemradio"
                        aria-checked={active}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="flex-1 text-left">{opt.label}</span>
                        {active && <div className="w-2 h-2 rounded-full bg-primary" />}
                      </Button>
                    );
                  })}
                </div>
              </div>,
              portalContainer
            )}
        </>
      )}
    </div>
  );
}
