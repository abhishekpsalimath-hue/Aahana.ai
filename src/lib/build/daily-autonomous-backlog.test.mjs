import test from "node:test";
import assert from "node:assert/strict";
import { getDailyAutonomousBacklogSignals, AAHANA_DAILY_AUTONOMOUS_BACKLOG_SIZE } from "./daily-autonomous-backlog.mjs";
import { createDailyAutonomousWorkBatch } from "./daily-autonomous-work-batch.mjs";

test("exposes exactly 50 versioned tasks across the writable Aahana workstreams", () => {
  const signals = getDailyAutonomousBacklogSignals({ date: "2026-12-04", now: 1000 });
  assert.equal(AAHANA_DAILY_AUTONOMOUS_BACKLOG_SIZE, 50);
  assert.equal(signals.length, 50);
  assert.equal(new Set(signals.map((item) => item.idempotencyKey)).size, 50);
  assert.equal(new Set(signals.map((item) => item.workstream)).size, 8);
  assert.equal(signals.some((item) => item.workstream === "flow"), true);
  assert.equal(signals.some((item) => item.workstream === "shield"), true);
  assert.equal(signals.some((item) => item.workstream === "student-mode"), false);
});

test("feeds the 50-item starter backlog into the daily bounded planner", () => {
  const signals = getDailyAutonomousBacklogSignals({ date: "2026-12-04", now: 1000 });
  const batch = createDailyAutonomousWorkBatch({ signals, now: 100_000 });
  assert.equal(batch.proposedToday, 50);
  assert.equal(batch.tasks.every((task) => task.ownerReviewRequired), true);
  assert.equal(batch.executionStarted, false);
});

test("uses stable cross-day task identity and rejects invalid dates", () => {
  const first = getDailyAutonomousBacklogSignals({ date: "2026-12-04", now: 1000 });
  const second = getDailyAutonomousBacklogSignals({ date: "2026-12-05", now: 1000 });
  assert.equal(first[0].idempotencyKey, second[0].idempotencyKey);
  assert.equal(first[0].id, second[0].id);
  assert.match(first[0].idempotencyKey, /^backlog:v1:/);
  assert.throws(() => getDailyAutonomousBacklogSignals({ date: "04-12-2026", now: 1000 }), /canonical/);
});
