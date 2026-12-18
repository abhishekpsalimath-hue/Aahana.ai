import test from "node:test";
import assert from "node:assert/strict";
import { buildOwnerIntelligenceOverview } from "./owner-overview.mjs";

const day = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 18);

test("reports project mix and freshness without leaking project rows", () => {
  const result = buildOwnerIntelligenceOverview({
    now,
    projects: [
      { id: "p1", status: "active", project_type: "app", updated_at: now - day },
      { id: "p2", status: "paused", project_type: "design", updated_at: now - 20 * day },
      { id: "p3", status: "active", project_type: "app", updated_at: "invalid" },
    ],
    taskRecords: [],
  });
  assert.deepEqual(result.projects, {
    total: 3, active: 2, recentlyUpdated: 1, stale: 1,
    byType: { app: 2, design: 1 },
  });
  assert.equal(Object.hasOwn(result, "projectRows"), false);
});

test("summarizes task states, workstreams and operational queues", () => {
  const taskRecords = [
    { task: { state: "completed", workstream: "creative-intelligence", createdAt: now - 4 * day, updatedAt: now } },
    { task: { state: "claimed", workstream: "autonomous-agent", lease: { expiresAt: now + day } } },
    { task: { state: "queued", workstream: "autonomous-agent" } },
    { task: { state: "awaiting-owner-review", workstream: "flow" } },
    { task: { state: "blocked", workstream: "flow" } },
    { task: { state: "failed", workstream: "shield" } },
    { task: { state: "cancelled", workstream: "shield" } },
  ];
  const result = buildOwnerIntelligenceOverview({ now, projects: [], taskRecords });
  assert.equal(result.work.total, 7);
  assert.equal(result.work.completed, 1);
  assert.equal(result.work.inProgress, 1);
  assert.equal(result.work.waiting, 2);
  assert.equal(result.work.blockedOrFailed, 2);
  assert.equal(result.work.completionRate, 33);
  assert.equal(result.operations.queueDepth, 1);
  assert.equal(result.operations.awaitingOwnerReview, 1);
  assert.equal(result.operations.activeLeases, 1);
  assert.equal(result.operations.expiredLeases, 0);
  assert.deepEqual(result.work.byWorkstream, {
    "creative-intelligence": 1, "autonomous-agent": 2, flow: 2, shield: 2,
  });
});

test("calculates the statistical median for an even number of completion durations", () => {
  const taskRecords = [
    { task: { state: "completed", createdAt: now, updatedAt: now + 2 * day } },
    { task: { state: "completed", createdAt: now, updatedAt: now + 6 * day } },
  ];
  const result = buildOwnerIntelligenceOverview({ now, projects: [], taskRecords });
  assert.equal(result.work.medianCompletionMs, 4 * day);
});

test("does not count expired claimed-task leases as active", () => {
  const taskRecords = [
    { task: { state: "claimed", lease: { expiresAt: now - 1 } } },
    { task: { state: "claimed", lease: { expiresAt: now + day } } },
  ];
  const result = buildOwnerIntelligenceOverview({ now, projects: [], taskRecords });
  assert.equal(result.work.inProgress, 2);
  assert.equal(result.operations.activeLeases, 1);
  assert.equal(result.operations.expiredLeases, 1);
});

test("keeps unavailable task analytics distinct from an empty queue", () => {
  const result = buildOwnerIntelligenceOverview({ now, projects: [], taskRecords: null });
  assert.equal(result.sources.tasks, "not_configured");
  assert.equal(result.work, null);
  assert.equal(result.operations, null);
});

test("rejects malformed data containers and invalid clocks", () => {
  assert.throws(() => buildOwnerIntelligenceOverview({ projects: {} }), /Projects/);
  assert.throws(() => buildOwnerIntelligenceOverview({ projects: [], taskRecords: {} }), /Task records/);
  assert.throws(() => buildOwnerIntelligenceOverview({ projects: [], now: -1 }), /timestamp/);
});
