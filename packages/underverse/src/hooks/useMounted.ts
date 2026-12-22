"use client";

import { useState, useSyncExternalStore } from "react";

function createMountStore() {
  let mounted = false;
  return {
    subscribe(onChange: () => void) {
      mounted = true;
      onChange();
      return () => {};
    },
    getSnapshot: () => mounted,
  };
}

const getServerSnapshot = () => false;

/**
 * False during the first render and true once this component is mounted, so refs held by its
 * parents are attached. Use `useHydrated` when only the server/client difference matters.
 */
export function useMounted() {
  const [store] = useState(createMountStore);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, getServerSnapshot);
}
