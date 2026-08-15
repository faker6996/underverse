import type { ReactNode } from "react";

export type ProCalendarDateInput = Date | string | number;

export type ProPlanningResource<TMeta = unknown> = {
  id: string;
  disabled?: boolean;
  meta?: TMeta;
};

export type ProPlanningEvent<TMeta = unknown> = {
  id: string;
  resourceId: string;
  start: ProCalendarDateInput;
  end: ProCalendarDateInput;
  meta?: TMeta;
};

export type ProResourceCapacity = {
  resourceId: string;
  capacityMinutes: number;
  maxConcurrent?: number;
  availability?: Array<{ start: ProCalendarDateInput; end: ProCalendarDateInput }>;
};

export type ProResourceConflict<TEventMeta = unknown> = {
  resourceId: string;
  eventIds: string[];
  events: ProPlanningEvent<TEventMeta>[];
  overlapStart: Date;
  overlapEnd: Date;
  overlapMinutes: number;
};

export type ProResourceMetric<TResourceMeta = unknown> = {
  resource: ProPlanningResource<TResourceMeta>;
  scheduledMinutes: number;
  capacityMinutes: number | null;
  utilization: number | null;
  overCapacity: boolean;
  conflictCount: number;
};

export type ProResourcePlanAnalysis<TResourceMeta = unknown, TEventMeta = unknown> = {
  range: { start: Date; end: Date };
  metrics: ProResourceMetric<TResourceMeta>[];
  conflicts: ProResourceConflict<TEventMeta>[];
  unknownResourceEvents: ProPlanningEvent<TEventMeta>[];
};

export type AnalyzeResourcePlanInput<TResourceMeta = unknown, TEventMeta = unknown> = {
  resources: readonly ProPlanningResource<TResourceMeta>[];
  events: readonly ProPlanningEvent<TEventMeta>[];
  capacities?: readonly ProResourceCapacity[];
  range: { start: ProCalendarDateInput; end: ProCalendarDateInput };
};

export type RecommendResourcesInput<TResourceMeta = unknown, TEventMeta = unknown> = {
  resources: readonly ProPlanningResource<TResourceMeta>[];
  events: readonly ProPlanningEvent<TEventMeta>[];
  capacities?: readonly ProResourceCapacity[];
  start: ProCalendarDateInput;
  end: ProCalendarDateInput;
  matches?: (resource: ProPlanningResource<TResourceMeta>) => boolean;
};

export type ProResourceRecommendation<TResourceMeta = unknown> = {
  resource: ProPlanningResource<TResourceMeta>;
  overlappingEvents: number;
  scheduledMinutes: number;
};

export type ProCalendarTimelineState<TResourceMeta = unknown, TEventMeta = unknown> = {
  analysis: ProResourcePlanAnalysis<TResourceMeta, TEventMeta>;
};

export type ProCalendarTimelineActions<TResourceMeta = unknown, TEventMeta = unknown> = {
  recommend: (
    input: Omit<
      RecommendResourcesInput<TResourceMeta, TEventMeta>,
      "resources" | "events" | "capacities"
    >,
  ) => ProResourceRecommendation<TResourceMeta>[];
};

export type ProCalendarTimelineContextValue<TResourceMeta = unknown, TEventMeta = unknown> = {
  state: ProCalendarTimelineState<TResourceMeta, TEventMeta>;
  actions: ProCalendarTimelineActions<TResourceMeta, TEventMeta>;
  meta: { error: null };
};

export type ProCalendarTimelineProviderProps<TResourceMeta = unknown, TEventMeta = unknown> =
  AnalyzeResourcePlanInput<TResourceMeta, TEventMeta> & {
    children: ReactNode;
  };
