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
  const emptyBusiness = calculateBusinessMetrics([]);
  assert.equal(emptyBusiness.averageOrderValue, null);
  assert.equal(emptyBusiness.grossMarginPct, null);
  assert.equal(calculateWorkMetrics([]).completionPct, null);
  const emptyOperations = calculateOperationsMetrics([]);
  assert.equal(emptyOperations.defectRatePct, null);
  assert.equal(emptyOperations.onTimeRatePct, null);
  assert.equal(emptyOperations.costPerUnit, null);
});

test("calculates work completion and hour variance", () => {
  const result = calculateWorkMetrics([{ status: "completed", estimatedHours: 2, actualHours: 3 }, { status: "open", estimatedHours: 4, actualHours: 2 }]);
  assert.equal(result.completionPct, 50);
  assert.equal(result.hoursVariance, -1);
  assert.equal(result.open, 1);
});

test("calculates operational quality, service and unit costs", () => {
  const result = calculateOperationsMetrics([{ unitsProcessed: 100, unitsDefective: 5, unitsOnTime: 90, unitsDue: 100, operatingCost: 250 }]);
  assert.equal(result.defectRatePct, 5);
  assert.equal(result.onTimeRatePct, 90);
  assert.equal(result.costPerUnit, 2.5);
});

test("excludes incomplete numerator/denominator pairs from operational rates and their evidence", () => {
  const rows = [
    { unitsProcessed: 100 },
    { unitsDefective: 50 },
    { unitsProcessed: 100, unitsDefective: 2 },
    { unitsDue: 100, unitsOnTime: 95 },
    { unitsDue: 100 },
    { unitsOnTime: 0 },
    { operatingCost: 100 },
    { unitsProcessed: 100 },
    { operatingCost: 250, unitsProcessed: 100 },
  ];
  const result = calculateOperationsMetrics(rows);
  assert.equal(result.unitsProcessed, 400);
  assert.equal(result.unitsDefective, 52);
  assert.equal(result.defectRatePct, 2);
  assert.equal(result.onTimeRatePct, 95);
  assert.equal(result.costPerUnit, 2.5);
  assert.deepEqual(result.qualitySample, { unitsProcessed: 100, unitsDefective: 2 });
  assert.deepEqual(result.serviceSample, { unitsDue: 100, unitsOnTime: 95 });
  const insights = buildIntelligenceInsights({ operations: rows });
  const quality = insights.find((item) => item.id === "operations-quality");
  assert.deepEqual(quality.evidence, { unitsProcessed: 100, unitsDefective: 2 });
  assert.equal(insights.some((item) => item.id === "operations-service-level"), false);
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

test("does not emit quality or service insights without valid denominators", () => {
  const insights = buildIntelligenceInsights({
    business: [],
    work: [],
    operations: [{ unitsDefective: 0, unitsOnTime: 0 }],
  });
  assert.equal(insights.some((item) => item.id === "operations-quality"), false);
  assert.equal(insights.some((item) => item.id === "operations-service-level"), false);
});

test("evaluates overdue work against an explicit reference time", () => {
  const rows = [
    { status: "open", dueAt: "2026-12-17T23:59:59.000Z" },
    { status: "in-progress", dueAt: "2026-12-18T00:00:00.000Z" },
    { status: "completed", dueAt: "2026-12-16T00:00:00.000Z" },
    { status: "open", dueAt: "2026-12-19T00:00:00.000Z" },
  ];
  const beforeBoundary = calculateWorkMetrics(rows, { now: Date.parse("2026-12-18T00:00:00.000Z") });
  const afterBoundary = calculateWorkMetrics(rows, { now: Date.parse("2026-12-18T00:00:01.000Z") });
  assert.equal(beforeBoundary.overdue, 1);
  assert.equal(afterBoundary.overdue, 2);
  assert.equal(buildIntelligenceInsights({ work: rows }, { now: Date.parse("2026-12-18T00:00:01.000Z") })
    .find((item) => item.id === "work-overdue").evidence.overdue, 2);
});


test("excludes cancelled work from active, completion and overdue calculations", () => {
  const rows = [
    { status: "completed", dueAt: "2026-12-16T00:00:00.000Z" },
    { status: "open", dueAt: "2026-12-17T00:00:00.000Z" },
    { status: "blocked", dueAt: "2026-12-17T00:00:00.000Z" },
    { status: "cancelled", dueAt: "2026-12-16T00:00:00.000Z" },
  ];
  const result = calculateWorkMetrics(rows, { now: Date.parse("2026-12-18T00:00:00.000Z") });
  assert.equal(result.total, 4);
  assert.equal(result.completed, 1);
  assert.equal(result.cancelled, 1);
  assert.equal(result.open, 2);
  assert.equal(result.completionPct, 33.3);
  assert.equal(result.overdue, 2);
});

test("returns unavailable completion when every work item is cancelled", () => {
  const result = calculateWorkMetrics([{ status: "cancelled" }]);
  assert.equal(result.cancelled, 1);
  assert.equal(result.open, 0);
  assert.equal(result.completionPct, null);
});


test("excludes blank and non-numeric fields from operational numerator/denominator samples", () => {
  const rows = [
    { unitsProcessed: 100, unitsDefective: "" },
    { unitsProcessed: " ", unitsDefective: 10 },
    { unitsProcessed: 100, unitsDefective: "N/A" },
    { unitsProcessed: "not-a-number", unitsDefective: 5 },
    { unitsProcessed: 100, unitsDefective: 1 },
    { unitsDue: 100, unitsOnTime: "" },
    { unitsDue: "unknown", unitsOnTime: 80 },
    { unitsDue: 100, unitsOnTime: 95 },
    { operatingCost: "", unitsProcessed: 100 },
    { operatingCost: "N/A", unitsProcessed: 100 },
    { operatingCost: 250, unitsProcessed: 100 },
  ];
  const result = calculateOperationsMetrics(rows);
  assert.equal(result.defectRatePct, 1);
  assert.equal(result.onTimeRatePct, 95);
  assert.equal(result.costPerUnit, 2.5);
  assert.deepEqual(result.qualitySample, { unitsProcessed: 100, unitsDefective: 1 });
  assert.deepEqual(result.serviceSample, { unitsDue: 100, unitsOnTime: 95 });
});
