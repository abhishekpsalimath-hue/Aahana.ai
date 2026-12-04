import test from "node:test";
import assert from "node:assert/strict";
import {
  createSelfBuildTask,
  claimSelfBuildTask,
  transitionSelfBuildTask,
  recoverExpiredSelfBuildTask,
  isTerminalSelfBuildTask,
} from "./self-build-task-state.mjs";

const base = () => createSelfBuildTask({
  id: "task-1", idempotencyKey: "signal:core:123", workstream: "core-assistant",
  title: "Improve language intent", description: "Add a bounded regression test.",
  baseSha: "a".repeat(40), createdAt: 1000,
});

test("creates an immutable queued task with a stable idempotency key", () => {
  const task = base();
  assert.equal(task.state, "queued");
  assert.equal(task.idempotencyKey, "signal:core:123");
  assert.equal(Object.isFrozen(task), true);
  assert.equal(Object.isFrozen(task.history), true);
  assert.equal(Object.isFrozen(task.history[0]), true);
  assert.throws(() => { task.state = "claimed"; }, TypeError);
  assert.throws(() => { task.history[0].state = "failed"; }, TypeError);
});

test("freezes nested lease, history and proposal result snapshots", () => {
  const claimed = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000 });
  assert.equal(Object.isFrozen(claimed.lease), true);
  assert.equal(Object.isFrozen(claimed.history.at(-1)), true);
  assert.throws(() => { claimed.lease.owner = "attacker"; }, TypeError);
  let task = transitionSelfBuildTask(claimed, { to: "planning", workerId: "worker-a", now: 2100 });
  task = transitionSelfBuildTask(task, { to: "awaiting_approval", workerId: "worker-a", now: 2200 });
  task = transitionSelfBuildTask(task, { to: "queued", now: 2300, reason: "owner approved", approvedBy: "owner@example.test" });
  assert.equal(task.approvedBy, "owner@example.test");
  assert.equal(task.approvedAt, 2300);
  task = claimSelfBuildTask(task, { workerId: "worker-b", now: 2400 });
  task = transitionSelfBuildTask(task, { to: "executing", workerId: "worker-b", now: 2450 });
  task = transitionSelfBuildTask(task, { to: "validating", workerId: "worker-b", now: 2500 });
  const externalResult = { url: "https://github.com/example/repo/pull/1", metadata: { label: "review" } };
  task = transitionSelfBuildTask(task, {
    to: "proposed", workerId: "worker-b", now: 2600, result: externalResult,
  });
  assert.equal(Object.isFrozen(task.result), true);
  assert.equal(Object.isFrozen(externalResult), false);
  externalResult.metadata.label = "caller-owned";
  assert.equal(Object.isFrozen(task.result.metadata), true);
  assert.throws(() => { task.result.metadata.label = "tampered"; }, TypeError);
  assert.equal(task.result.metadata.label, "review");
});

test("claims queued work with a bounded lease and increments attempts once", () => {
  const task = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000, leaseMs: 30_000 });
  assert.equal(task.state, "claimed");
  assert.equal(task.attempts, 1);
  assert.deepEqual(task.lease, { owner: "worker-a", expiresAt: 32_000 });
  assert.throws(() => claimSelfBuildTask(task, { workerId: "worker-b", now: 2001 }), /Only queued/);
  assert.throws(() => transitionSelfBuildTask(task, {
    to: "executing", workerId: "worker-a", now: 2100,
  }), /explicit owner approval/);
  const claimedWithoutApproval = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2200 });
  assert.throws(() => transitionSelfBuildTask(claimedWithoutApproval, {
    to: "executing", workerId: "worker-a", now: 2300,
  }), /explicit owner approval/);
});

test("only the active lease owner may advance work and expired leases cannot write", () => {
  const claimed = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000 });
  assert.throws(() => transitionSelfBuildTask(claimed, {
    to: "planning", workerId: "worker-b", now: 3000,
  }), /current lease owner/);
  assert.throws(() => transitionSelfBuildTask(claimed, {
    to: "planning", workerId: "worker-a", now: 62_000,
  }), /lease has expired/);
  const planning = transitionSelfBuildTask(claimed, {
    to: "planning", workerId: "worker-a", now: 3000, reason: "plan started",
  });
  assert.equal(planning.state, "planning");
  assert.equal(planning.lease.owner, "worker-a");
});

test("enforces the plan, approval, execution, validation, proposal sequence", () => {
  let task = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000 });
  task = transitionSelfBuildTask(task, { to: "planning", workerId: "worker-a", now: 2100 });
  task = transitionSelfBuildTask(task, { to: "awaiting_approval", workerId: "worker-a", now: 2200 });
  assert.equal(task.lease, null);
  assert.throws(() => transitionSelfBuildTask(task, { to: "proposed", now: 2300, result: { url: "https://example.com/pr/1" } }), /Invalid task transition/);
  task = transitionSelfBuildTask(task, { to: "queued", now: 2300, reason: "owner approved", approvedBy: "owner@example.test" });
  task = claimSelfBuildTask(task, { workerId: "worker-b", now: 2400 });
  task = transitionSelfBuildTask(task, { to: "executing", workerId: "worker-b", now: 2450 });
  task = transitionSelfBuildTask(task, { to: "validating", workerId: "worker-b", now: 2500 });
  task = transitionSelfBuildTask(task, {
    to: "proposed", workerId: "worker-b", now: 2600,
    result: { url: "https://github.com/example/repo/pull/1" }, reason: "draft PR created",
  });
  assert.equal(isTerminalSelfBuildTask(task), true);
  assert.equal(task.result.url, "https://github.com/example/repo/pull/1");
});

test("requires fresh owner approval after blocked or failed work is re-queued", () => {
  let task = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000 });
  task = transitionSelfBuildTask(task, { to: "planning", workerId: "worker-a", now: 2100 });
  task = transitionSelfBuildTask(task, { to: "awaiting_approval", workerId: "worker-a", now: 2200 });
  task = transitionSelfBuildTask(task, {
    to: "queued", now: 2300, reason: "approved", approvedBy: "owner@example.test",
  });
  task = claimSelfBuildTask(task, { workerId: "worker-b", now: 2400 });
  task = transitionSelfBuildTask(task, { to: "executing", workerId: "worker-b", now: 2500 });
  task = transitionSelfBuildTask(task, {
    to: "blocked", workerId: "worker-b", now: 2600, reason: "validation needs review",
  });
  task = transitionSelfBuildTask(task, { to: "queued", now: 2700, reason: "retry after review" });
  assert.equal(task.approvedAt, null);
  assert.equal(task.approvedBy, null);
  task = claimSelfBuildTask(task, { workerId: "worker-c", now: 2800 });
  assert.throws(() => transitionSelfBuildTask(task, {
    to: "executing", workerId: "worker-c", now: 2900,
  }), /explicit owner approval/);
});

test("expired execution lease clears approval before another worker can resume", () => {
  let task = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000, leaseMs: 1000 });
  task = transitionSelfBuildTask(task, { to: "planning", workerId: "worker-a", now: 2100 });
  task = transitionSelfBuildTask(task, { to: "awaiting_approval", workerId: "worker-a", now: 2200 });
  task = transitionSelfBuildTask(task, {
    to: "queued", now: 2300, reason: "owner approved", approvedBy: "owner@example.test",
  });
  task = claimSelfBuildTask(task, { workerId: "worker-b", now: 2400, leaseMs: 1000 });
  task = transitionSelfBuildTask(task, { to: "executing", workerId: "worker-b", now: 2450 });
  const recovered = recoverExpiredSelfBuildTask(task, { now: 3400 });
  assert.equal(recovered.state, "queued");
  assert.equal(recovered.approvedAt, null);
  assert.equal(recovered.approvedBy, null);
  const nextWorker = claimSelfBuildTask(recovered, { workerId: "worker-c", now: 3500 });
  assert.throws(() => transitionSelfBuildTask(nextWorker, {
    to: "executing", workerId: "worker-c", now: 3600,
  }), /explicit owner approval/);
});

test("recovers an expired lease and fails closed after the retry budget", () => {
  const claimed = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000, leaseMs: 1000 });
  const queued = recoverExpiredSelfBuildTask(claimed, { now: 3000 });
  assert.equal(queued.state, "queued");
  assert.equal(queued.lease, null);
  const second = claimSelfBuildTask(queued, { workerId: "worker-b", now: 4000, leaseMs: 1000 });
  const requeued = recoverExpiredSelfBuildTask(second, { now: 5000 });
  const third = claimSelfBuildTask(requeued, { workerId: "worker-c", now: 6000, leaseMs: 1000 });
  const failed = recoverExpiredSelfBuildTask(third, { now: 7000 });
  assert.equal(failed.state, "failed");
  assert.match(failed.failure, /retry budget was exhausted/);
  assert.equal(isTerminalSelfBuildTask(failed), true);
});

test("does not re-queue a failed task after its retry budget is exhausted", () => {
  let task = createSelfBuildTask({
    id: "task-limited", idempotencyKey: "signal:core:limited", workstream: "core-assistant",
    title: "Bounded retry", description: "Verify retry exhaustion.", baseSha: "b".repeat(40),
    maxAttempts: 2, createdAt: 1000,
  });
  task = claimSelfBuildTask(task, { workerId: "planner", now: 2000 });
  task = transitionSelfBuildTask(task, { to: "planning", workerId: "planner", now: 2100 });
  task = transitionSelfBuildTask(task, { to: "awaiting_approval", workerId: "planner", now: 2200 });
  task = transitionSelfBuildTask(task, {
    to: "queued", now: 2300, reason: "approved", approvedBy: "owner@example.test",
  });
  task = claimSelfBuildTask(task, { workerId: "executor", now: 2400 });
  task = transitionSelfBuildTask(task, { to: "executing", workerId: "executor", now: 2500 });
  task = transitionSelfBuildTask(task, {
    to: "failed", workerId: "executor", now: 2600, failure: "provider rejected proposal",
  });
  assert.equal(task.attempts, 2);
  assert.throws(() => transitionSelfBuildTask(task, {
    to: "queued", now: 2700, reason: "retry anyway",
  }), /retry budget is exhausted/);
});

test("rejects invalid transitions, unbounded retries, and proposals without an artifact", () => {
  assert.throws(() => createSelfBuildTask({
    id: "x", idempotencyKey: "x", workstream: "core-assistant", title: "x", description: "x",
    baseSha: "a".repeat(40), maxAttempts: 99,
  }), /maxAttempts/);
  assert.throws(() => createSelfBuildTask({
    id: "x", idempotencyKey: "x", workstream: "universe", title: "x", description: "x",
    baseSha: "a".repeat(40),
  }), /approved improvement scope/);
  assert.throws(() => createSelfBuildTask({
    id: "x", idempotencyKey: "x", workstream: "core-assistant", title: "x", description: "x",
    baseSha: "not-a-commit",
  }), /40-character commit SHA/);
  const claimed = claimSelfBuildTask(base(), { workerId: "worker-a", now: 2000 });
  assert.throws(() => transitionSelfBuildTask(claimed, {
    to: "proposed", workerId: "worker-a", now: 3000,
  }), /Invalid task transition/);
  assert.throws(() => transitionSelfBuildTask(
    transitionSelfBuildTask(claimed, { to: "planning", workerId: "worker-a", now: 3000 }),
    { to: "failed", workerId: "worker-a", now: 4000 },
  ), /failure reason/);
  let approved = transitionSelfBuildTask(claimed, { to: "planning", workerId: "worker-a", now: 3000 });
  approved = transitionSelfBuildTask(approved, { to: "awaiting_approval", workerId: "worker-a", now: 4000 });
  approved = transitionSelfBuildTask(approved, {
    to: "queued", now: 5000, reason: "approved", approvedBy: "owner@example.test",
  });
  approved = claimSelfBuildTask(approved, { workerId: "worker-b", now: 6000 });
  approved = transitionSelfBuildTask(approved, { to: "executing", workerId: "worker-b", now: 7000 });
  approved = transitionSelfBuildTask(approved, { to: "validating", workerId: "worker-b", now: 8000 });
  assert.throws(() => transitionSelfBuildTask(approved, {
    to: "proposed", workerId: "worker-b", now: 9000,
    result: { url: "javascript:alert(1)" },
  }), /valid HTTPS GitHub pull-request URL/);
});
