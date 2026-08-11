"use client";

import tippyModule, { type Instance as TippyInstance } from "tippy.js";

type TippyFn = typeof import("tippy.js")["default"];

const maybeNestedDefault = tippyModule as unknown as { default?: unknown };
const unsupportedTippyModule = (() => {
  throw new TypeError("tippy.js did not resolve to a callable function");
}) as unknown as TippyFn;

export const tippy: TippyFn =
  typeof tippyModule === "function"
    ? tippyModule
    : typeof maybeNestedDefault.default === "function"
      ? (maybeNestedDefault.default as TippyFn)
      : unsupportedTippyModule;

export type TippyInstanceResult = TippyInstance | TippyInstance[];

export function getFirstTippyInstance(instances?: TippyInstanceResult) {
  return Array.isArray(instances) ? instances[0] : instances;
}

export function hideTippyInstance(instance?: TippyInstance) {
  if (!instance || instance.state.isDestroyed) return;
  instance.hide();
}

export function destroyTippyInstance(instance?: TippyInstance) {
  if (!instance || instance.state.isDestroyed) return;
  instance.destroy();
}

export function setTippyReferenceClientRect(instance: TippyInstance | undefined, clientRect: () => DOMRect) {
  if (!instance || instance.state.isDestroyed) return;
  instance.setProps({ getReferenceClientRect: clientRect });
}

export type { TippyInstance };
