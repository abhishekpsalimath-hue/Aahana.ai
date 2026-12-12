import test from "node:test";
import assert from "node:assert/strict";
import { getDailyAutonomousBacklogSignals, AAHANA_DAILY_AUTONOMOUS_BACKLOG_SIZE } from "./daily-autonomous-backlog.mjs";
import { createDailyAutonomousWorkBatch } from "./daily-autonomous-work-batch.mjs";

const FOUNDER_WORKSTREAMS = [
  "core-assistant", "files-documents", "creative-intelligence", "multilingual-voice",
  "autonomous-agent", "assistance-experience", "universe", "sign-in-account", "flow", "shield",
];

test("exposes exactly 50 versioned proposals across all ten founder workstreams", () => {
  const signals = getDailyAutonomousBacklogSignals({ date: "2026-12-04", now: 1000 });
  assert.equal(AAHANA_DAILY_AUTONOMOUS_BACKLOG_SIZE, 50);
  assert.equal(signals.length, 50);
  assert.equal(new Set(signals.map((item) => item.idempotencyKey)).size, 50);
  assert.deepEqual([...new Set(signals.map((item) => item.workstream))].sort(), [...FOUNDER_WORKSTREAMS].sort());
  assert.equal(signals.some((item) => item.workstream === "student-mode"), false);
  assert.equal(signals.some((item) => ["graphicx", "learning-videos", "games"].includes(item.workstream)), false);
});

test("feeds the 50-item starter backlog into the daily bounded planner", () => {
  const signals = getDailyAutonomousBacklogSignals({ date: "2026-12-04", now: 1000 });
  const batch = createDailyAutonomousWorkBatch({ signals, now: 100_000 });
  assert.equal(batch.proposedToday, 50);
  assert.equal(batch.tasks.every((task) => task.actionScope !== "draft-change" || task.ownerReviewRequired), true);
  assert.equal(batch.tasks.filter((task) => task.actionScope === "read-only").every((task) => !task.ownerReviewRequired), true);
  assert.equal(batch.executionStarted, false);
  assert.equal(batch.persistencePerformed, false);
});

test("uses date-scoped idempotency and rejects invalid dates", () => {
  const first = getDailyAutonomousBacklogSignals({ date: "2026-12-04", now: 1000 });
  const second = getDailyAutonomousBacklogSignals({ date: "2026-12-05", now: 1000 });
  assert.notEqual(first[0].idempotencyKey, second[0].idempotencyKey);
  assert.throws(() => getDailyAutonomousBacklogSignals({ date: "04-12-2026", now: 1000 }), /canonical/);
});
