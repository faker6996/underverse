"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Globe } from "lucide-react";
import Button from "./Button";
import { cn } from "../utils/cn";
import { resolveUEditorPortalContainer } from "./overlay-portal-context";
import { getPanelBorderRadiusClass, type BorderMode } from "../utils/radius";
import { useUnderverseUIConfig } from "../contexts/UnderverseConfigContext";

export interface LanguageOption {
  code: string;
  name: string;
  flag?: string;
}

/** Public props for the `LanguageSwitcherHeadless` component. */
export interface LanguageSwitcherHeadlessProps {
  locales: LanguageOption[];
  currentLocale: string;
  onSwitch: (code: string) => void;
  labels?: { heading?: string };
  className?: string;
  /** Resolve the document element that should receive the menu portal. */
  getPortalContainer?: () => HTMLElement | null;
  borderMode?: BorderMode;
}

export default function LanguageSwitcherHeadless({
  locales,
  currentLocale,
  onSwitch,
  labels,
  className,
  getPortalContainer,
  borderMode,
}: LanguageSwitcherHeadlessProps) {
  const globalConfig = useUnderverseUIConfig();
  const resolvedBorderMode = borderMode ?? globalConfig.dropdownMenu?.borderMode ?? globalConfig.borderMode;
  const menuRadiusClass = resolvedBorderMode ? getPanelBorderRadiusClass(resolvedBorderMode) : "rounded-lg";
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

  const currentLanguage = locales.find((l) => l.code === currentLocale) || locales[0];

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
        aria-label={labels?.heading ?? "Language"}
        title={labels?.heading ?? "Language"}
      >
        <Globe className="h-5 w-5" />
      </Button>

      {isOpen && (
        <>
          {portalContainer && createPortal(<div className="fixed inset-0 z-99998" onClick={() => setIsOpen(false)} />, portalContainer)}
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
                    {labels?.heading ?? "Language"}
                  </div>

                  {locales.map((language) => (
                    <Button
                      key={language.code}
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onSwitch(language.code);
                        setIsOpen(false);
                      }}
                      className={cn("w-full justify-start gap-3 h-auto py-2 px-3", currentLocale === language.code && "bg-primary/10 text-primary")}
                      role="menuitemradio"
                      aria-checked={currentLocale === language.code}
                    >
                      {language.flag && <span className="text-lg">{language.flag}</span>}
                      <span className="flex-1 text-left">{language.name}</span>
                      {currentLocale === language.code && <div className="w-2 h-2 rounded-full bg-primary" />}
                    </Button>
                  ))}
                </div>
              </div>,
              portalContainer
            )}
        </>
      )}
    </div>
  );
}
