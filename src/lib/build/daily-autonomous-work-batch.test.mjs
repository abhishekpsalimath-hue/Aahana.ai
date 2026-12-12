import test from "node:test";
import assert from "node:assert/strict";
import { createDailyAutonomousWorkBatch, AAHANA_DAILY_AUTONOMOUS_TASK_TARGET } from "./daily-autonomous-work-batch.mjs";

const signal = (index, overrides = {}) => ({
  id: "task-" + index,
  idempotencyKey: "daily-" + index,
  workstream: "core-assistant",
  title: "Improve verified capability " + index,
  description: "Use test and health evidence to improve a bounded capability.",
  actionScope: "draft-change",
  source: "evaluation",
  priority: index,
  createdAt: 1000 + index,
  ...overrides,
});

test("prepares up to 50 daily tasks while keeping execution disabled and serial", () => {
  const result = createDailyAutonomousWorkBatch({
    signals: Array.from({ length: 70 }, (_, index) => signal(index + 1)),
    now: 100_000,
  });
  assert.equal(result.dailyTarget, 50);
  assert.equal(result.proposedToday, 50);
  assert.equal(result.tasks.length, 50);
  assert.equal(result.tasks[0].id, "task-70");
  assert.equal(result.maxConcurrentWorkers, 1);
  assert.equal(result.executionStarted, false);
  assert.equal(result.persistencePerformed, false);
  assert.equal(result.tasks.every((task) => task.status === "proposed"), true);
});

test("respects the remaining daily quota and deduplicates open and completed tasks", () => {
  const result = createDailyAutonomousWorkBatch({
    signals: [signal(21), signal(22), signal(23), signal(24), signal(25)],
    completedToday: 20,
    dailyTarget: 25,
    openIdempotencyKeys: ["daily-25"],
    completedIdempotencyKeys: ["daily-24"],
    now: 100_000,
  });
  assert.equal(result.proposedToday, 3);
  assert.equal(result.remainingAfterProposal, 2);
  assert.equal(result.tasks.length, 3);
});

test("excludes Student Mode completely, including read-only signals", () => {
  assert.throws(() => createDailyAutonomousWorkBatch({
    signals: [signal(1, { workstream: "student-mode", actionScope: "read-only" })],
    now: 10_000,
  }), /excluded/);
});

test("requires owner review for draft changes and allows registered read-only tasks", () => {
  const result = createDailyAutonomousWorkBatch({
    signals: [
      signal(1, { actionScope: "read-only", workstream: "creative-intelligence" }),
      signal(2, { actionScope: "draft-change", workstream: "autonomous-agent" }),
    ],
    now: 10_000,
  });
  assert.equal(result.tasks.find((task) => task.id === "task-1").ownerReviewRequired, false);
  assert.equal(result.tasks.find((task) => task.id === "task-2").ownerReviewRequired, true);
});

test("rejects duplicate identities, unsupported scopes, and invalid batch limits", () => {
  assert.throws(() => createDailyAutonomousWorkBatch({
    signals: [signal(1), signal(1, { id: "task-other" })], now: 10_000,
  }), /unique/);
  assert.throws(() => createDailyAutonomousWorkBatch({
    signals: [signal(1, { actionScope: "execute" })], now: 10_000,
  }), /not approved/);
  assert.throws(() => createDailyAutonomousWorkBatch({
    signals: [signal(1)], dailyTarget: 51, now: 10_000,
  }), /between 1 and 50/);
  assert.equal(AAHANA_DAILY_AUTONOMOUS_TASK_TARGET, 50);
});

test("does not include future-dated or already-known work", () => {
  const result = createDailyAutonomousWorkBatch({
    signals: [
      signal(1, { createdAt: 20_000 }),
      signal(2),
      signal(3),
    ],
    openIdempotencyKeys: ["daily-2"],
    now: 10_000,
  });
  assert.deepEqual(result.tasks.map((task) => task.id), ["task-3"]);
});
