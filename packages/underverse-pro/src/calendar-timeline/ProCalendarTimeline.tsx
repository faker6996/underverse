"use client";

import { createContext, useCallback, useContext, useMemo } from "react";

import { analyzeResourcePlan, recommendResources } from "./planning";
import type {
  ProCalendarTimelineContextValue,
  ProCalendarTimelineProviderProps,
  RecommendResourcesInput,
} from "./types";

const ProCalendarTimelineContext = createContext<
  ProCalendarTimelineContextValue<unknown, unknown> | null
>(null);
const EMPTY_CAPACITIES: readonly never[] = [];

export function ProCalendarTimelineProvider<TResourceMeta, TEventMeta>({
  children,
  resources,
  events,
  capacities = EMPTY_CAPACITIES,
  range,
}: ProCalendarTimelineProviderProps<TResourceMeta, TEventMeta>) {
  const analysis = useMemo(
    () => analyzeResourcePlan({ resources, events, capacities, range }),
    [capacities, events, range, resources],
  );
  const recommend = useCallback(
    (
      input: Omit<
        RecommendResourcesInput<TResourceMeta, TEventMeta>,
        "resources" | "events" | "capacities"
      >,
    ) => recommendResources({ ...input, resources, events, capacities }),
    [capacities, events, resources],
  );
  const value = useMemo<ProCalendarTimelineContextValue<TResourceMeta, TEventMeta>>(
    () => ({ state: { analysis }, actions: { recommend }, meta: { error: null } }),
    [analysis, recommend],
  );

  return (
    <ProCalendarTimelineContext.Provider
      value={value as ProCalendarTimelineContextValue<unknown, unknown>}
    >
      {children}
    </ProCalendarTimelineContext.Provider>
  );
}

export function useProCalendarTimeline<
  TResourceMeta = unknown,
  TEventMeta = unknown,
>(): ProCalendarTimelineContextValue<TResourceMeta, TEventMeta> {
  const value = useContext(ProCalendarTimelineContext);
  if (!value) {
    throw new Error("useProCalendarTimeline must be used inside ProCalendarTimeline.Provider.");
  }
  return value as ProCalendarTimelineContextValue<TResourceMeta, TEventMeta>;
}

export const ProCalendarTimeline = {
  Provider: ProCalendarTimelineProvider,
};
