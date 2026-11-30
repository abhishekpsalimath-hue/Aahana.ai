import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_ORCHESTRATION_WORKSTREAMS,
  canTransitionOrchestrationTask,
  selectParallelWorkstreamCandidates,
} from "./multi-workstream-orchestration-policy.mjs";

const workstreams = AAHANA_ORCHESTRATION_WORKSTREAMS;
const task = (workstream, overrides = {}) => ({
  taskId: "task-" + workstream,
  workstream,
  idempotencyKey: "key-" + workstream,
  title: "Improve " + workstream,
  state: "queued",
  priority: 50,
  createdAt: 100,
  ...overrides,
});

test("proposes independent candidates across all seven workstreams in one cycle", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: workstreams.map((name) => task(name)), now: 500,
  });
  assert.equal(result.selected.length, 7);
  assert.deepEqual(result.selectedWorkstreams, workstreams);
  assert.equal(result.executionStarted, false);
  assert.equal(result.atomicClaimPerformed, false);
  assert.equal(Object.isFrozen(result.selected), true);
});

test("selects only one task per workstream using priority and stable tie breakers", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: [
      task("core-assistant", { taskId: "low", idempotencyKey: "low", priority: 10 }),
      task("core-assistant", { taskId: "high", idempotencyKey: "high", priority: 90 }),
      task("core-assistant", { taskId: "older", idempotencyKey: "older", priority: 90, createdAt: 50 }),
      task("build-intelligence"),
    ],
    now: 900,
  });
  assert.equal(result.selected.length, 2);
  assert.equal(result.selected[0].taskId, "older");
});

test("skips workstreams already active and idempotency keys already open or completed", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: [
      task("core-assistant"),
      task("build-intelligence", { idempotencyKey: "done" }),
      task("creative-intelligence", { idempotencyKey: "open" }),
      task("voice-experience"),
    ],
    activeWorkstreams: ["core-assistant"],
    completedIdempotencyKeys: ["done"],
    openIdempotencyKeys: ["open"],
    now: 900,
  });
  assert.deepEqual(result.selectedWorkstreams, ["voice-experience"]);
});

test("rotates the starting workstream to avoid a fixed first-workstream bias", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: workstreams.map((name) => task(name)),
    afterWorkstream: "creative-intelligence",
    maxWorkstreams: 3,
    now: 900,
  });
  assert.deepEqual(result.selectedWorkstreams, ["voice-experience", "student-mode", "shared-platform"]);
  assert.equal(result.nextAfterWorkstream, "shared-platform");
});

test("returns a stable empty proposal when nothing is eligible", () => {
  const result = selectParallelWorkstreamCandidates({ tasks: [], now: 900 });
  assert.deepEqual(result.selected, []);
  assert.equal(result.reason, "no-eligible-work");
});

test("fails closed on unknown workstreams, non-queued tasks, duplicate identities and invalid bounds", () => {
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("unapproved")]}), /outside the approved/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("core-assistant", { state: "claimed" })]}), /Only queued/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("core-assistant"), task("core-assistant")]}), /Task IDs must be unique/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("core-assistant"), task("build-intelligence", { taskId: "second", idempotencyKey: "key-core-assistant" })]}), /Idempotency keys must be unique/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [], maxWorkstreams: 8 }), /between 1 and 7/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("core-assistant")], activeWorkstreams: ["unknown"] }), /outside the approved/);
});

test("allows read-only work to complete only after a claim or checkpoint", () => {
  assert.equal(canTransitionOrchestrationTask({ state: "queued", actionScope: "read-only", event: "complete" }).allowed, false);
  assert.equal(canTransitionOrchestrationTask({ state: "claimed", actionScope: "read-only", event: "complete" }).allowed, true);
  assert.equal(canTransitionOrchestrationTask({ state: "checkpointed", actionScope: "read-only", event: "complete" }).allowed, true);
});

test("requires the explicit owner-review state and approval for draft-change completion", () => {
  const premature = canTransitionOrchestrationTask({
    state: "claimed", actionScope: "draft-change", event: "complete", ownerApproved: true,
  });
  assert.deepEqual(premature, { allowed: false, reason: "owner-approval-required" });
  const pending = canTransitionOrchestrationTask({
    state: "awaiting-owner-review", actionScope: "draft-change", event: "complete",
  });
  assert.deepEqual(pending, { allowed: false, reason: "owner-approval-required" });
  const approved = canTransitionOrchestrationTask({
    state: "awaiting-owner-review", actionScope: "draft-change", event: "complete", ownerApproved: true,
  });
  assert.deepEqual(approved, { allowed: true, reason: "policy-allows-transition" });
});

test("blocks protected action scopes and invalid lifecycle transitions", () => {
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "queued", actionScope: "production-deploy", event: "claim" }),
    { allowed: false, reason: "protected-action-scope" },
  );
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "completed", actionScope: "read-only", event: "claim" }),
    { allowed: false, reason: "invalid-transition" },
  );
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "queued", actionScope: "draft-change", event: "request-owner-review" }),
    { allowed: false, reason: "invalid-transition" },
  );
});
