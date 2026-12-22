"use client";

import { useSyncExternalStore } from "react";

const COOKIE_NAME = "uv_falling_icons";
const CHANGE_EVENT = "uv:falling-icons:change";
const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

// The choice made on this page. It wins over the cookie, so the switch works when cookies are blocked.
let chosen: boolean | null = null;

function subscribe(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

const getSnapshot = () => chosen ?? document.cookie.split("; ").includes(`${COOKIE_NAME}=1`);
const getServerSnapshot = () => false;

export function useFallingIconsEnabled() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function setFallingIconsEnabled(enabled: boolean) {
  chosen = enabled;
  document.cookie = `${COOKIE_NAME}=${enabled ? "1" : "0"}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
