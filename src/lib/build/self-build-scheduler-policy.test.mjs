import test from "node:test";
import assert from "node:assert/strict";
import { selectAutonomousWork } from "./self-build-scheduler-policy.mjs";
import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";

const signal = (overrides = {}) => ({
  id: "signal-1", idempotencyKey: "test-failure:core:1",
  workstream: "core-assistant", title: "Improve response reliability",
  description: "Add a deterministic regression for a reproducible failure.",
  source: "test-failure", priority: 80, createdAt: 1000, ...overrides,
});

test("selects one highest-priority eligible signal deterministically", () => {
  const result = selectAutonomousWork({
    signals: [signal({ id: "lower", priority: 20 }), signal({ id: "higher", idempotencyKey: "k2", priority: 90 })],
    now: 50_000,
  });
  assert.equal(result.reason, "selected");
  assert.equal(result.selected.id, "higher");
  assert.equal(result.maxTasksPerCycle, 1);
  assert.equal(Object.isFrozen(result.selected), true);
});

test("uses creation time and stable id as deterministic tie breakers", () => {
  const result = selectAutonomousWork({
    signals: [
      signal({ id: "z", idempotencyKey: "z", priority: 50, createdAt: 2000 }),
      signal({ id: "b", idempotencyKey: "b", priority: 50, createdAt: 1000 }),
      signal({ id: "a", idempotencyKey: "a", priority: 50, createdAt: 1000 }),
    ],
    now: 5000,
  });
  assert.equal(result.selected.id, "a");
});

test("deduplicates open and completed work before selecting", () => {
  const result = selectAutonomousWork({
    signals: [
      signal({ id: "open", idempotencyKey: "open-key" }),
      signal({ id: "done", idempotencyKey: "done-key", priority: 99 }),
      signal({ id: "fresh", idempotencyKey: "fresh-key", priority: 40 }),
    ],
    openIdempotencyKeys: ["open-key"],
    completedIdempotencyKeys: ["done-key"],
    now: 5000,
  });
  assert.equal(result.selected.id, "fresh");
});

test("does not schedule while a task is active or before the cadence is due", () => {
  const active = selectAutonomousWork({ signals: [signal()], activeTaskCount: 1, now: 100_000 });
  assert.equal(active.reason, "active-task");
  const early = selectAutonomousWork({ signals: [signal()], lastCycleAt: 80_000, now: 100_000, minIntervalMs: 60_000 });
  assert.equal(early.reason, "cadence-not-due");
});

test("returns an explicit empty result when all signals are already known", () => {
  const result = selectAutonomousWork({
    signals: [signal()], completedIdempotencyKeys: ["test-failure:core:1"], now: 5000,
  });
  assert.deepEqual(result, { selected: null, reason: "no-eligible-work" });
});

test("accepts only write-enabled registered workstreams and excludes read-only product areas", () => {
  const workstreams = AAHANA_WORKSTREAM_REGISTRY
    .filter((entry) => entry.allowedActionScopes.includes("draft-change"))
    .map((entry) => entry.id);
  for (const workstream of workstreams) {
    const result = selectAutonomousWork({ signals: [signal({ workstream, id: workstream, idempotencyKey: workstream })], now: 50_000 });
    assert.equal(result.selected.workstream, workstream);
  }
  for (const workstream of ["files-documents", "multilingual-voice", "assistance-experience", "universe", "sign-in-account", "student-mode"]) {
    assert.throws(() => selectAutonomousWork({ signals: [signal({ workstream })] }), /outside the approved/);
  }
});

test("fails closed on unsupported workstreams, sources, priority and oversized signal batches", () => {
  assert.throws(() => selectAutonomousWork({ signals: [signal({ source: "external-command" })] }), /not approved/);
  assert.throws(() => selectAutonomousWork({ signals: [signal({ priority: 101 })] }), /priority/);
  assert.throws(() => selectAutonomousWork({ signals: Array(101).fill(signal()) }), /at most 100/);
});

test("rejects duplicate active capacity and invalid cadence configuration", () => {
  assert.throws(() => selectAutonomousWork({ signals: [signal()], activeTaskCount: 2 }), /at most one/);
  assert.throws(() => selectAutonomousWork({ signals: [signal()], minIntervalMs: 1000 }), /cadence/);
});

test("selected autonomous work remains a proposal and never starts persistence or execution", () => {
  const result = selectAutonomousWork({ signals: [signal()], now: 50_000 });
  assert.equal(result.reason, "selected");
  assert.equal(result.selected.status, "proposed");
  assert.equal(result.selected.executionStarted, false);
  assert.equal(result.selected.persistencePerformed, false);
});

test("ignores implausibly future-dated signals without blocking valid backlog work", () => {
  const result = selectAutonomousWork({
    signals: [
      signal({ id: "future", idempotencyKey: "future", priority: 100, createdAt: 500_001 }),
      signal({ id: "valid", idempotencyKey: "valid", priority: 70, createdAt: 40_000 }),
    ],
    now: 50_000,
  });
  assert.equal(result.selected.id, "valid");
});

test("returns no eligible work when every signal is beyond the allowed clock skew", () => {
  const result = selectAutonomousWork({
    signals: [signal({ createdAt: 350_001 })],
    now: 50_000,
  });
  assert.deepEqual(result, { selected: null, reason: "no-eligible-work" });
});

test("fails closed when the persisted scheduler checkpoint is implausibly ahead of its clock", () => {
  assert.throws(() => selectAutonomousWork({
    signals: [signal()], now: 100_000, lastCycleAt: 400_001,
  }), /beyond the allowed clock skew/);
});

test("accepts a signal exactly at the five-minute future clock-skew boundary", () => {
  const result = selectAutonomousWork({
    signals: [signal({ id: "boundary", idempotencyKey: "boundary", createdAt: 350_000 })],
    now: 50_000,
  });
  assert.equal(result.reason, "selected");
  assert.equal(result.selected.id, "boundary");
});

test("does not classify a checkpoint exactly at the future clock-skew boundary as invalid", () => {
  const result = selectAutonomousWork({
    signals: [signal()],
    now: 100_000,
    lastCycleAt: 400_000,
    minIntervalMs: 60_000,
  });
  assert.equal(result.reason, "cadence-not-due");
});
