import assert from "node:assert/strict";
import test from "node:test";

import { analyzeResourcePlan, recommendResources } from "../dist/calendar-timeline.js";

const resources = [{ id: "designer-1" }, { id: "designer-2" }];
const events = [
  { id: "a", resourceId: "designer-1", start: "2030-01-01T09:00:00Z", end: "2030-01-01T11:00:00Z" },
  { id: "b", resourceId: "designer-1", start: "2030-01-01T10:00:00Z", end: "2030-01-01T12:00:00Z" },
  { id: "orphan", resourceId: "missing", start: "2030-01-01T09:00:00Z", end: "2030-01-01T10:00:00Z" },
];
const capacities = [
  { resourceId: "designer-1", capacityMinutes: 480, maxConcurrent: 1 },
  {
    resourceId: "designer-2",
    capacityMinutes: 480,
    maxConcurrent: 1,
    availability: [{ start: "2030-01-01T08:00:00Z", end: "2030-01-01T17:00:00Z" }],
  },
];

test("analyzes utilization, conflicts, and events with unknown resources", () => {
  const analysis = analyzeResourcePlan({
    resources,
    events,
    capacities,
    range: { start: "2030-01-01T00:00:00Z", end: "2030-01-02T00:00:00Z" },
  });

  assert.equal(analysis.metrics[0].scheduledMinutes, 240);
  assert.equal(analysis.metrics[0].utilization, 0.5);
  assert.equal(analysis.conflicts.length, 1);
  assert.equal(analysis.conflicts[0].overlapMinutes, 60);
  assert.deepEqual(analysis.unknownResourceEvents.map((event) => event.id), ["orphan"]);
});

test("recommends only resources with availability and remaining concurrency", () => {
  const recommendations = recommendResources({
    resources,
    events,
    capacities,
    start: "2030-01-01T10:00:00Z",
    end: "2030-01-01T11:00:00Z",
  });

  assert.deepEqual(recommendations.map((item) => item.resource.id), ["designer-2"]);
});

test("respects concurrency greater than one without rejecting sequential work", () => {
  const flexibleResources = [{ id: "studio" }];
  const flexibleEvents = [
    { id: "morning", resourceId: "studio", start: "2030-01-01T09:00:00Z", end: "2030-01-01T10:00:00Z" },
    { id: "afternoon", resourceId: "studio", start: "2030-01-01T11:00:00Z", end: "2030-01-01T12:00:00Z" },
  ];
  const recommendations = recommendResources({
    resources: flexibleResources,
    events: flexibleEvents,
    capacities: [{ resourceId: "studio", capacityMinutes: 480, maxConcurrent: 2 }],
    start: "2030-01-01T09:00:00Z",
    end: "2030-01-01T12:00:00Z",
  });

  assert.equal(recommendations.length, 1);
  assert.equal(recommendations[0].overlappingEvents, 2);
});
