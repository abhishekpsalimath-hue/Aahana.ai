import test from "node:test";
import assert from "node:assert/strict";
import { analyzeIntelligenceDataset, validateIntelligenceDataset } from "./intelligence-ingestion.mjs";

test("accepts the three supported domains and returns metrics", () => {
  const result = analyzeIntelligenceDataset({
    business: [{ revenue: 100, previousRevenue: 80, cost: 60, orders: 2 }],
    work: [{ title: "Close sprint", status: "completed", estimatedHours: 3, actualHours: 4 }],
    operations: [{ unitsProcessed: 100, unitsDefective: 2, unitsOnTime: 98, unitsDue: 100, operatingCost: 500 }]
  });
  assert.equal(result.ok, true);
  assert.equal(result.metrics.business.revenueChangePct, 25);
  assert.equal(result.metrics.work.completionPct, 100);
  assert.equal(result.metrics.operations.defectRatePct, 2);
  assert.deepEqual(result.recordCounts, { business: 1, work: 1, operations: 1 });
});

test("rejects unknown domains and unsupported row fields", () => {
  assert.equal(validateIntelligenceDataset({ payroll: [] }).ok, false);
  assert.equal(validateIntelligenceDataset({ business: [{ revenue: 4, secret: "x" }] }).ok, false);
});

test("rejects negative, non-finite and stringified numeric values", () => {
  for (const revenue of [-1, Infinity, "120", NaN, 1e13]) {
    assert.equal(validateIntelligenceDataset({ business: [{ revenue }] }).ok, false);
  }
});

test("rejects oversized datasets and invalid work states or dates", () => {
  assert.equal(validateIntelligenceDataset({ work: Array.from({ length: 501 }, () => ({})) }).ok, false);
  assert.equal(validateIntelligenceDataset({ work: [{ status: "secret" }] }).ok, false);
  assert.equal(validateIntelligenceDataset({ work: [{ dueAt: "not-a-date" }] }).ok, false);
});

test("rejects impossible ISO calendar dates while accepting valid leap days", () => {
  for (const dueAt of ["2026-02-30", "2026-04-31", "2026-02-30T12:00:00.000Z"]) {
    assert.equal(validateIntelligenceDataset({ work: [{ dueAt }] }).ok, false, dueAt);
  }
  assert.equal(validateIntelligenceDataset({ work: [{ dueAt: "2024-02-29" }] }).ok, true);
  assert.equal(validateIntelligenceDataset({ work: [{ dueAt: "2026-02-28T12:00:00.000Z" }] }).ok, true);
});

test("trims bounded text and ignores absent optional values", () => {
  const result = validateIntelligenceDataset({ work: [{ title: "  Plan  ", status: "open" }] });
  assert.equal(result.ok, true);
  assert.deepEqual(result.dataset.work[0], { title: "Plan", status: "open" });
});

test("rejects impossible operations quality and service counts", () => {
  assert.equal(validateIntelligenceDataset({ operations: [{ unitsProcessed: 10, unitsDefective: 11 }] }).ok, false);
  assert.equal(validateIntelligenceDataset({ operations: [{ unitsDue: 10, unitsOnTime: 11 }] }).ok, false);
  assert.equal(validateIntelligenceDataset({ operations: [{ unitsProcessed: 10, unitsDefective: 10, unitsDue: 10, unitsOnTime: 10 }] }).ok, true);
});
