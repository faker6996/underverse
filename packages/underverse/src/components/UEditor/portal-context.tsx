"use client";

import * as React from "react";

export type UEditorPortalContainerGetter = () => HTMLElement | null;

const UEditorPortalContext = React.createContext<UEditorPortalContainerGetter | undefined>(undefined);

export function UEditorPortalProvider({
  children,
  getPortalContainer,
}: {
  children: React.ReactNode;
  getPortalContainer?: UEditorPortalContainerGetter;
}) {
  return (
    <UEditorPortalContext.Provider value={getPortalContainer}>
      {children}
    </UEditorPortalContext.Provider>
  );
}

export function useUEditorPortalContainerGetter() {
  return React.useContext(UEditorPortalContext);
}

/** Resolve lazily while an overlay is opening. Never call this during SSR. */
export function resolveUEditorPortalContainer(getPortalContainer?: UEditorPortalContainerGetter) {
  if (typeof document === "undefined") return null;

  if (getPortalContainer) {
    try {
      const container = getPortalContainer();
      if (container) return container;
    } catch {
      // A popup may have been closed between the interaction and this render.
    }
  }

  return document.body;
}
