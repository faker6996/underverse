"use client";

import { useState } from "react";

/**
 * Updates local state in the same render in which a prop it follows changes, instead of in an
 * effect that would first paint the stale state and then render again.
 * See https://react.dev/reference/react/useState#storing-information-from-previous-renders
 *
 * `sync` does not run on mount, so initialize the state from the same inputs. It may only call
 * state setters of the calling component. Every entry of `deps` must keep its identity while
 * the component re-renders (props, state, memoized values); a value created in the component
 * body on each render would loop.
 */
export function useRenderSync(deps: readonly unknown[], sync: () => void) {
  const [previous, setPrevious] = useState(deps);
  if (deps.length !== previous.length || deps.some((dep, index) => !Object.is(dep, previous[index]))) {
    setPrevious(deps);
    sync();
  }
}
