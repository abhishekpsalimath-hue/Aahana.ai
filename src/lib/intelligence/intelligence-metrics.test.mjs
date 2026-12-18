import test from "node:test";
import assert from "node:assert/strict";
import { calculateBusinessMetrics, calculateWorkMetrics, calculateOperationsMetrics, buildIntelligenceInsights, INTELLIGENCE_DOMAINS } from "./intelligence-metrics.mjs";

test("exposes the three intelligence domains", () => {
  assert.deepEqual(INTELLIGENCE_DOMAINS.map((item) => item.id), ["business", "work", "operations"]);
});

test("calculates business totals and guards zero denominators", () => {
  const result = calculateBusinessMetrics([{ revenue: 1200, cost: 700, orders: 10, customers: 8, previousRevenue: 1000 }]);
  assert.equal(result.grossProfit, 500);
  assert.equal(result.grossMarginPct, 41.7);
  assert.equal(result.averageOrderValue, 120);
  assert.equal(result.revenueChangePct, 20);
  assert.equal(calculateBusinessMetrics([]).averageOrderValue, null);
});

test("calculates work completion and hour variance", () => {
  const result = calculateWorkMetrics([{ status: "completed", estimatedHours: 2, actualHours: 3 }, { status: "open", estimatedHours: 4, actualHours: 2 }]);
  assert.equal(result.completionPct, 50);
  assert.equal(result.hoursVariance, -1);
  assert.equal(result.open, 1);
});

test("excludes cancelled work from open, completion and overdue metrics", () => {
  const now = Date.parse("2026-12-18T12:00:00.000Z");
  const result = calculateWorkMetrics([
    { status: "completed" },
    { status: "open", dueAt: "2026-12-17T12:00:00.000Z" },
    { status: "cancelled", dueAt: "2026-12-16T12:00:00.000Z" },
  ], { now });
  assert.equal(result.total, 3);
  assert.equal(result.active, 2);
  assert.equal(result.completed, 1);
  assert.equal(result.cancelled, 1);
  assert.equal(result.open, 1);
  assert.equal(result.completionPct, 50);
  assert.equal(result.overdue, 1);
});

test("returns no completion percentage when every work item is cancelled", () => {
  const result = calculateWorkMetrics([
    { status: "cancelled", dueAt: "2026-12-16T12:00:00.000Z" },
    { status: "cancelled" },
  ], { now: Date.parse("2026-12-18T12:00:00.000Z") });
  assert.equal(result.active, 0);
  assert.equal(result.open, 0);
  assert.equal(result.overdue, 0);
  assert.equal(result.completionPct, null);
});

test("calculates operational quality, service and unit costs", () => {
  const result = calculateOperationsMetrics([{ unitsProcessed: 100, unitsDefective: 5, unitsOnTime: 90, unitsDue: 100, operatingCost: 250 }]);
  assert.equal(result.defectRatePct, 5);
  assert.equal(result.onTimeRatePct, 90);
  assert.equal(result.costPerUnit, 2.5);
});

test("builds evidence-backed insights only when denominators exist", () => {
  const insights = buildIntelligenceInsights({
    business: [{ revenue: 80, previousRevenue: 100 }],
    work: [],
    operations: [{ unitsProcessed: 100, unitsDefective: 8, unitsOnTime: 80, unitsDue: 100 }],
  });
  assert.ok(insights.some((item) => item.id === "business-revenue-trend" && item.severity === "warning"));
  assert.ok(insights.some((item) => item.id === "operations-quality"));
  assert.ok(insights.some((item) => item.id === "operations-service-level"));
  assert.ok(insights.every((item) => item.evidence && item.detail));
});

test("evaluates overdue work against an explicit reference time", () => {
  const rows = [
    { status: "open", dueAt: "2026-12-17T23:59:59.000Z" },
    { status: "in-progress", dueAt: "2026-12-18T00:00:00.000Z" },
    { status: "completed", dueAt: "2026-12-16T00:00:00.000Z" },
    { status: "cancelled", dueAt: "2026-12-15T00:00:00.000Z" },
    { status: "open", dueAt: "2026-12-19T00:00:00.000Z" },
  ];
  const beforeBoundary = calculateWorkMetrics(rows, { now: Date.parse("2026-12-18T00:00:00.000Z") });
  const afterBoundary = calculateWorkMetrics(rows, { now: Date.parse("2026-12-18T00:00:01.000Z") });
  assert.equal(beforeBoundary.overdue, 1);
  assert.equal(afterBoundary.overdue, 2);
  assert.equal(buildIntelligenceInsights({ work: rows }, { now: Date.parse("2026-12-18T00:00:01.000Z") })
    .find((item) => item.id === "work-overdue").evidence.overdue, 2);
});

test("keeps percentage metrics unavailable when their denominators are zero", () => {
  assert.equal(calculateWorkMetrics([{ status: "cancelled" }]).completionPct, null);
  const operations = calculateOperationsMetrics([{ unitsProcessed: 0, unitsDefective: 0, unitsDue: 0, unitsOnTime: 0 }]);
  assert.equal(operations.defectRatePct, null);
  assert.equal(operations.onTimeRatePct, null);
});
