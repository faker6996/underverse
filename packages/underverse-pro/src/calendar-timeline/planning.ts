import type {
  AnalyzeResourcePlanInput,
  ProCalendarDateInput,
  ProPlanningEvent,
  ProResourceCapacity,
  ProResourceConflict,
  ProResourcePlanAnalysis,
  ProResourceRecommendation,
  RecommendResourcesInput,
} from "./types";

type NormalizedEvent<TMeta> = {
  event: ProPlanningEvent<TMeta>;
  start: Date;
  end: Date;
};

function toValidDate(input: ProCalendarDateInput, label: string): Date {
  const date = input instanceof Date ? new Date(input) : new Date(input);
  if (Number.isNaN(date.getTime())) throw new Error(`${label} must be a valid date.`);
  return date;
}

function normalizeRange(startInput: ProCalendarDateInput, endInput: ProCalendarDateInput) {
  const start = toValidDate(startInput, "Range start");
  const end = toValidDate(endInput, "Range end");
  if (end <= start) throw new Error("Range end must be after range start.");
  return { start, end };
}

function normalizeEvents<TMeta>(events: readonly ProPlanningEvent<TMeta>[]): NormalizedEvent<TMeta>[] {
  return events.map((event) => {
    const start = toValidDate(event.start, `Event ${event.id} start`);
    const end = toValidDate(event.end, `Event ${event.id} end`);
    if (end <= start) throw new Error(`Event ${event.id} end must be after its start.`);
    return { event, start, end };
  });
}

function overlapInMinutes(leftStart: Date, leftEnd: Date, rightStart: Date, rightEnd: Date): number {
  return Math.max(
    0,
    (Math.min(leftEnd.getTime(), rightEnd.getTime()) -
      Math.max(leftStart.getTime(), rightStart.getTime())) /
      60_000,
  );
}

function getCapacityMap(capacities: readonly ProResourceCapacity[]) {
  const capacityByResource = new Map<string, ProResourceCapacity>();
  for (const capacity of capacities) {
    if (!Number.isFinite(capacity.capacityMinutes) || capacity.capacityMinutes < 0) {
      throw new Error(`Capacity for resource ${capacity.resourceId} must be a non-negative number.`);
    }
    capacityByResource.set(capacity.resourceId, capacity);
  }
  return capacityByResource;
}

function findConflicts<TMeta>(
  eventsByResource: ReadonlyMap<string, NormalizedEvent<TMeta>[]>,
  capacityByResource: ReadonlyMap<string, ProResourceCapacity>,
  range: { start: Date; end: Date },
): ProResourceConflict<TMeta>[] {
  const conflicts: ProResourceConflict<TMeta>[] = [];

  for (const [resourceId, resourceEvents] of eventsByResource) {
    const maxConcurrent = Math.max(1, capacityByResource.get(resourceId)?.maxConcurrent ?? 1);
    const boundaries = new Map<
      number,
      { starts: NormalizedEvent<TMeta>[]; ends: NormalizedEvent<TMeta>[] }
    >();
    for (const event of resourceEvents) {
      const start = Math.max(event.start.getTime(), range.start.getTime());
      const end = Math.min(event.end.getTime(), range.end.getTime());
      if (end <= start) continue;
      const startBoundary = boundaries.get(start) ?? { starts: [], ends: [] };
      startBoundary.starts.push(event);
      boundaries.set(start, startBoundary);
      const endBoundary = boundaries.get(end) ?? { starts: [], ends: [] };
      endBoundary.ends.push(event);
      boundaries.set(end, endBoundary);
    }

    const active = new Map<string, NormalizedEvent<TMeta>>();
    let previousTime: number | null = null;
    for (const [time, boundary] of [...boundaries].sort(([left], [right]) => left - right)) {
      if (previousTime !== null && time > previousTime && active.size > maxConcurrent) {
        const activeEvents = [...active.values()].map((item) => item.event);
        conflicts.push({
          resourceId,
          eventIds: activeEvents.map((event) => event.id),
          events: activeEvents,
          overlapStart: new Date(previousTime),
          overlapEnd: new Date(time),
          overlapMinutes: (time - previousTime) / 60_000,
        });
      }
      for (const event of boundary.ends) active.delete(event.event.id);
      for (const event of boundary.starts) active.set(event.event.id, event);
      previousTime = time;
    }
  }

  return conflicts;
}

export function analyzeResourcePlan<TResourceMeta, TEventMeta>({
  resources,
  events,
  capacities = [],
  range: rangeInput,
}: AnalyzeResourcePlanInput<TResourceMeta, TEventMeta>): ProResourcePlanAnalysis<
  TResourceMeta,
  TEventMeta
> {
  const range = normalizeRange(rangeInput.start, rangeInput.end);
  const resourceById = new Map(resources.map((resource) => [resource.id, resource]));
  const capacityByResource = getCapacityMap(capacities);
  const eventsByResource = new Map<string, NormalizedEvent<TEventMeta>[]>();
  const unknownResourceEvents: ProPlanningEvent<TEventMeta>[] = [];

  for (const normalized of normalizeEvents(events)) {
    if (!resourceById.has(normalized.event.resourceId)) {
      unknownResourceEvents.push(normalized.event);
      continue;
    }
    const bucket = eventsByResource.get(normalized.event.resourceId);
    if (bucket) bucket.push(normalized);
    else eventsByResource.set(normalized.event.resourceId, [normalized]);
  }

  const conflicts = findConflicts(eventsByResource, capacityByResource, range);
  const conflictCountByResource = new Map<string, number>();
  for (const conflict of conflicts) {
    conflictCountByResource.set(
      conflict.resourceId,
      (conflictCountByResource.get(conflict.resourceId) ?? 0) + 1,
    );
  }

  const metrics = resources.map((resource) => {
    let scheduledMinutes = 0;
    for (const event of eventsByResource.get(resource.id) ?? []) {
      scheduledMinutes += overlapInMinutes(event.start, event.end, range.start, range.end);
    }
    const capacityMinutes = capacityByResource.get(resource.id)?.capacityMinutes ?? null;
    return {
      resource,
      scheduledMinutes,
      capacityMinutes,
      utilization:
        capacityMinutes === null || capacityMinutes === 0
          ? null
          : scheduledMinutes / capacityMinutes,
      overCapacity: capacityMinutes !== null && scheduledMinutes > capacityMinutes,
      conflictCount: conflictCountByResource.get(resource.id) ?? 0,
    };
  });

  return { range, metrics, conflicts, unknownResourceEvents };
}

function isInsideAvailability(
  start: Date,
  end: Date,
  capacity: ProResourceCapacity | undefined,
): boolean {
  if (!capacity?.availability?.length) return true;
  return capacity.availability.some((window) => {
    const windowRange = normalizeRange(window.start, window.end);
    return start >= windowRange.start && end <= windowRange.end;
  });
}

function getPeakConcurrent<TMeta>(
  events: readonly NormalizedEvent<TMeta>[],
  start: Date,
  end: Date,
): number {
  const changes = new Map<number, number>();
  for (const event of events) {
    const overlapStart = Math.max(event.start.getTime(), start.getTime());
    const overlapEnd = Math.min(event.end.getTime(), end.getTime());
    if (overlapEnd <= overlapStart) continue;
    changes.set(overlapStart, (changes.get(overlapStart) ?? 0) + 1);
    changes.set(overlapEnd, (changes.get(overlapEnd) ?? 0) - 1);
  }

  let active = 0;
  let peak = 0;
  for (const [, delta] of [...changes].sort(([left], [right]) => left - right)) {
    active += delta;
    peak = Math.max(peak, active);
  }
  return peak;
}

export function recommendResources<TResourceMeta, TEventMeta>({
  resources,
  events,
  capacities = [],
  start: startInput,
  end: endInput,
  matches,
}: RecommendResourcesInput<TResourceMeta, TEventMeta>): ProResourceRecommendation<TResourceMeta>[] {
  const { start, end } = normalizeRange(startInput, endInput);
  const capacityByResource = getCapacityMap(capacities);
  const eventsByResource = new Map<string, NormalizedEvent<TEventMeta>[]>();
  for (const normalized of normalizeEvents(events)) {
    const bucket = eventsByResource.get(normalized.event.resourceId);
    if (bucket) bucket.push(normalized);
    else eventsByResource.set(normalized.event.resourceId, [normalized]);
  }

  const recommendations: ProResourceRecommendation<TResourceMeta>[] = [];
  for (const resource of resources) {
    if (resource.disabled || (matches && !matches(resource))) continue;
    const capacity = capacityByResource.get(resource.id);
    if (!isInsideAvailability(start, end, capacity)) continue;

    let overlappingEvents = 0;
    let scheduledMinutes = 0;
    const resourceEvents = eventsByResource.get(resource.id) ?? [];
    for (const event of resourceEvents) {
      const minutes = overlapInMinutes(event.start, event.end, start, end);
      if (minutes > 0) {
        overlappingEvents += 1;
        scheduledMinutes += minutes;
      }
    }
    if (getPeakConcurrent(resourceEvents, start, end) >= Math.max(1, capacity?.maxConcurrent ?? 1)) {
      continue;
    }
    recommendations.push({ resource, overlappingEvents, scheduledMinutes });
  }

  return recommendations.sort(
    (left, right) =>
      left.overlappingEvents - right.overlappingEvents ||
      left.scheduledMinutes - right.scheduledMinutes ||
      left.resource.id.localeCompare(right.resource.id),
  );
}
