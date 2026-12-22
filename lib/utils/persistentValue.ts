"use client";

import { useCallback, useSyncExternalStore } from "react";

// Values chosen in this tab. They win over storage, so a choice still applies when storage is blocked.
const chosenValues = new Map<string, string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readStorage(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

const getServerValue = () => null;

/** A localStorage string shared by every component that uses the same key. Null on the server and while hydrating. */
export function useStoredString(key: string) {
  const value = useSyncExternalStore<string | null>(subscribe, () => chosenValues.get(key) ?? readStorage(key), getServerValue);

  const setValue = useCallback(
    (next: string) => {
      chosenValues.set(key, next);
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // Storage can be blocked or full; the choice then lasts for this page only.
      }
      listeners.forEach((listener) => listener());
    },
    [key],
  );

  return [value, setValue] as const;
}
