import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_ORCHESTRATION_WORKSTREAMS,
  canTransitionOrchestrationTask,
  selectParallelWorkstreamCandidates,
  validateOrchestrationTaskRecord,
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

test("proposes independent candidates across all ten founder workstreams plus protected read-only Student Mode", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: workstreams.map((name) => task(name)), now: 500,
  });
  assert.deepEqual(workstreams, ["core-assistant", "files-documents", "creative-intelligence", "multilingual-voice", "autonomous-agent", "assistance-experience", "universe", "sign-in-account", "flow", "shield", "student-mode"]);
  assert.equal(result.selected.length, 11);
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
      task("creative-intelligence", { taskId: "creative-second", idempotencyKey: "creative-second" }),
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
      task("autonomous-agent", { taskId: "done-task", idempotencyKey: "done" }),
      task("creative-intelligence", { idempotencyKey: "open" }),
      task("autonomous-agent", { taskId: "next-task", idempotencyKey: "next-key" }),
    ],
    activeWorkstreams: ["core-assistant"],
    completedIdempotencyKeys: ["done"],
    openIdempotencyKeys: ["open"],
    now: 900,
  });
  assert.deepEqual(result.selected.map((item) => item.taskId), ["next-task"]);
});

test("rotates the starting workstream to avoid a fixed first-workstream bias", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: workstreams.map((name) => task(name)),
    afterWorkstream: "creative-intelligence",
    maxWorkstreams: 11,
    now: 900,
  });
  assert.deepEqual(result.selectedWorkstreams, ["multilingual-voice", "autonomous-agent", "assistance-experience", "universe", "sign-in-account", "flow", "shield", "student-mode", "core-assistant", "files-documents", "creative-intelligence"]);
  assert.equal(result.nextAfterWorkstream, "creative-intelligence");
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
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("core-assistant"), task("creative-intelligence", { taskId: "second", idempotencyKey: "key-core-assistant" })]}), /Idempotency keys must be unique/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [], maxWorkstreams: 12 }), /between 1 and 11/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("core-assistant", { createdAt: 901 })], now: 900 }), /cannot be in the future/);
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [task("core-assistant")], activeWorkstreams: ["unknown"] }), /outside the approved/);
});

test("allows read-only work to complete only after a claim or checkpoint", () => {
  assert.equal(canTransitionOrchestrationTask({ state: "queued", actionScope: "read-only", event: "complete" }).allowed, false);
  assert.equal(canTransitionOrchestrationTask({ state: "claimed", actionScope: "read-only", event: "complete" }).allowed, false);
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

const record = (overrides = {}) => ({
  taskId: "record-1",
  ownerId: "owner-opaque-1",
  workstream: "core-assistant",
  idempotencyKey: "record-key-1",
  title: "Improve chat reliability",
  actionScope: "read-only",
  state: "queued",
  priority: 50,
  attempt: 0,
  maxAttempts: 3,
  createdAt: 100,
  updatedAt: 100,
  lease: null,
  checkpoints: [],
  ownerApproval: null,
  ...overrides,
});

test("validates and freezes a minimal task record while rejecting arbitrary payload fields", () => {
  assert.throws(
    () => validateOrchestrationTaskRecord(record({ privatePrompt: "must not be copied" })),
    /unsupported fields/,
  );
  const validated = validateOrchestrationTaskRecord(record());
  assert.equal(validated.taskId, "record-1");
  assert.equal(Object.hasOwn(validated, "privatePrompt"), false);
  assert.equal(Object.isFrozen(validated), true);
});

test("requires leases for claimed tasks and permits them only on active checkpointed tasks", () => {
  assert.throws(() => validateOrchestrationTaskRecord(record({ state: "claimed" })), /require a lease/);
  assert.throws(() => validateOrchestrationTaskRecord(record({
    state: "queued", lease: { workerId: "worker-1", claimToken: "opaque-token", expiresAt: 200 },
  })), /Only claimed or actively checkpointed tasks/);
  const checkpointedLease = validateOrchestrationTaskRecord(record({
    state: "checkpointed", updatedAt: 150,
    checkpoints: [{ checkpointId: "cp-lease", summary: "Verified", evidenceRef: "ci://run/lease", at: 150 }],
    lease: { workerId: "worker-1", claimToken: "opaque-token", expiresAt: 200 },
  }));
  assert.equal(checkpointedLease.lease.claimToken, "opaque-token");
  const claimed = validateOrchestrationTaskRecord(record({
    state: "claimed",
    attempt: 1,
    lease: { workerId: "worker-1", claimToken: "opaque-token", expiresAt: 200 },
  }));
  assert.equal(claimed.lease.workerId, "worker-1");
});

test("requires bounded checkpoint evidence for checkpointed state", () => {
  assert.throws(() => validateOrchestrationTaskRecord(record({ state: "checkpointed" })), /require checkpoint evidence/);
  assert.throws(() => validateOrchestrationTaskRecord(record({ state: "awaiting-owner-review" })), /require checkpoint evidence/);
  const valid = validateOrchestrationTaskRecord(record({
    state: "checkpointed",
    updatedAt: 150,
    checkpoints: [{ checkpointId: "cp-1", summary: "Unit tests passed", evidenceRef: "ci://run/123", at: 150 }],
  }));
  assert.equal(valid.checkpoints.length, 1);
  assert.equal(Object.isFrozen(valid.checkpoints), true);
});

test("requires recorded owner approval before a draft-change record can be completed", () => {
  assert.throws(() => validateOrchestrationTaskRecord(record({
    actionScope: "draft-change", state: "completed", updatedAt: 180,
    checkpoints: [{ checkpointId: "cp-before-review", summary: "Checks passed", evidenceRef: "ci://run/455", at: 170 }],
  })), /require recorded owner approval/);
  const valid = validateOrchestrationTaskRecord(record({
    actionScope: "draft-change",
    state: "completed",
    updatedAt: 180,
    attempt: 0,
    checkpoints: [{ checkpointId: "cp-final", summary: "CI passed", evidenceRef: "ci://run/456", at: 170 }],
    ownerApproval: { approved: true, approverId: "owner-1", evidenceRef: "approval://event/1", approvedAt: 180 },
  }));
  assert.equal(valid.ownerApproval.approved, true);
  assert.equal(valid.ownerId, "owner-opaque-1");
});

test("rejects invalid retry counts, backwards timestamps, duplicate checkpoints and protected scopes", () => {
  assert.throws(() => validateOrchestrationTaskRecord(record({ attempt: 4, maxAttempts: 3 })), /cannot be below attempt/);
  assert.throws(() => validateOrchestrationTaskRecord(record({
    state: "claimed", attempt: 1, updatedAt: 150,
    lease: { workerId: "worker-1", claimToken: "token", expiresAt: 150 },
  })), /lease must expire/);
  assert.throws(() => validateOrchestrationTaskRecord(record({ createdAt: 200, updatedAt: 100 })), /cannot precede/);
  const duplicate = { checkpointId: "same", summary: "Verified", evidenceRef: "ci://1", at: 150 };
  assert.throws(() => validateOrchestrationTaskRecord(record({
    state: "checkpointed", updatedAt: 150, checkpoints: [duplicate, duplicate],
  })), /Checkpoint IDs must be unique/);
  assert.throws(() => validateOrchestrationTaskRecord(record({ actionScope: "production-deploy" })), /protected/);
  assert.throws(() => validateOrchestrationTaskRecord(record({
    state: "checkpointed", updatedAt: 150,
    checkpoints: [{ checkpointId: "cp-bad", summary: "No raw payload", evidenceRef: "private user prompt", at: 150 }],
  })), /opaque evidence reference/);
  assert.throws(() => validateOrchestrationTaskRecord(record({
    state: "checkpointed", updatedAt: 150,
    checkpoints: [{ checkpointId: "cp-bad-url", summary: "No query string", evidenceRef: "ci://run/123?token=secret", at: 150 }],
  })), /opaque evidence reference/);
});

test("requires a verified owner decision to approve or reject a pending review", () => {
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "awaiting-owner-review", actionScope: "draft-change", event: "approve" }),
    { allowed: false, reason: "verified-owner-decision-required" },
  );
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "awaiting-owner-review", actionScope: "draft-change", event: "approve", ownerDecisionVerified: true }),
    { allowed: true, reason: "policy-allows-transition" },
  );
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "awaiting-owner-review", actionScope: "draft-change", event: "reject", ownerDecisionVerified: true }),
    { allowed: true, reason: "policy-allows-transition" },
  );
});


test("allows cancellation of active work but keeps terminal states immutable", () => {
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "claimed", actionScope: "draft-change", event: "cancel" }),
    { allowed: true, reason: "policy-allows-transition" },
  );
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "completed", actionScope: "read-only", event: "cancel" }),
    { allowed: false, reason: "invalid-transition" },
  );
  assert.deepEqual(
    canTransitionOrchestrationTask({ state: "cancelled", actionScope: "read-only", event: "claim" }),
    { allowed: false, reason: "invalid-transition" },
  );
});


test("does not propose tasks until all declared dependencies are complete", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: [
      task("core-assistant", { dependsOn: ["foundation"] }),
      task("creative-intelligence"),
      task("autonomous-agent", { dependsOn: ["done"] }),
    ],
    completedTaskIds: ["done"],
    now: 900,
  });
  assert.deepEqual(result.selectedWorkstreams, ["creative-intelligence", "autonomous-agent"]);
});

test("prevents overlapping conflict keys and falls back to the next safe task", () => {
  const result = selectParallelWorkstreamCandidates({
    tasks: [
      task("core-assistant", { conflictKeys: ["src/shared/config.js"] }),
      task("creative-intelligence", { taskId: "creative-conflict", idempotencyKey: "creative-conflict", priority: 90, conflictKeys: ["src/shared/config.js"] }),
      task("creative-intelligence", { taskId: "creative-safe", idempotencyKey: "creative-safe", priority: 40, conflictKeys: ["src/creative/isolated.js"] }),
      task("creative-intelligence", { conflictKeys: ["src/creative/scene.js"] }),
      task("autonomous-agent", { conflictKeys: ["docs/agent-policy.md"] }),
    ],
    openConflictKeys: ["docs/agent-policy.md"],
    now: 900,
  });
  assert.deepEqual(result.selected.map((item) => item.taskId), [
    "task-core-assistant", "task-creative-intelligence",
  ]);
  assert.equal(result.selectedWorkstreams.includes("autonomous-agent"), false);
});

test("rejects self-dependencies, duplicate dependency/conflict keys and oversized lists", () => {
  assert.throws(() => selectParallelWorkstreamCandidates({
    tasks: [task("core-assistant", { dependsOn: ["task-core-assistant"] })],
  }), /cannot depend on itself/);
  assert.throws(() => selectParallelWorkstreamCandidates({
    tasks: [task("core-assistant", { dependsOn: ["dep", "dep"] })],
  }), /Dependency task IDs must be unique/);
  assert.throws(() => selectParallelWorkstreamCandidates({
    tasks: [task("core-assistant", { conflictKeys: ["same", "same"] })],
  }), /Conflict keys must be unique/);
  assert.throws(() => selectParallelWorkstreamCandidates({
    tasks: [task("core-assistant", { dependsOn: Array.from({ length: 31 }, (_, i) => "dep-" + i) })],
  }), /at most 30/);
});

test("Student Mode accepts read-only records but rejects automatic draft changes", () => {
  const safe = validateOrchestrationTaskRecord(record({ workstream: "student-mode", actionScope: "read-only" }));
  assert.equal(safe.workstream, "student-mode");
  assert.throws(() => validateOrchestrationTaskRecord(record({
    workstream: "student-mode", actionScope: "draft-change",
  })), /not approved for this workstream/);
});


test("snapshots task records and nested evidence without invoking getters", () => {
  let getterCalls = 0;
  const hostile = record();
  Object.defineProperty(hostile, "title", {
    enumerable: true,
    get() { getterCalls += 1; return "mutated title"; },
  });
  assert.throws(() => validateOrchestrationTaskRecord(hostile), /accessors or hidden fields/);
  assert.equal(getterCalls, 0);

  const hostileProxy = new Proxy(record(), {
    get() { getterCalls += 1; throw new Error("untrusted get trap"); },
  });
  const safe = validateOrchestrationTaskRecord(hostileProxy);
  assert.equal(safe.title, "Improve chat reliability");
  assert.equal(getterCalls, 0);

  const nested = record({
    state: "checkpointed",
    updatedAt: 150,
    checkpoints: [Object.defineProperty({
      checkpointId: "cp-safe", summary: "Verified", evidenceRef: "ci://run/123", at: 150,
    }, "summary", {
      enumerable: true,
      get() { getterCalls += 1; return "forged"; },
    })],
  });
  assert.throws(() => validateOrchestrationTaskRecord(nested), /accessors or hidden fields/);
  assert.equal(getterCalls, 0);
});

test("copies result JSON data safely and rejects accessors, sparse arrays and hostile proxies", () => {
  let getterCalls = 0;
  const accessorResult = Object.defineProperty({}, "status", {
    enumerable: true,
    get() { getterCalls += 1; return "success"; },
  });
  assert.throws(() => validateOrchestrationTaskRecord(record({ result: accessorResult })), /accessors or hidden fields/);
  assert.equal(getterCalls, 0);

  const sparse = [];
  sparse.length = 1;
  assert.throws(() => validateOrchestrationTaskRecord(record({ result: { items: sparse } })), /dense, bounded array/);

  const hostile = new Proxy({ status: "success" }, {
    ownKeys() { throw new Error("hostile result reflection"); },
  });
  assert.throws(() => validateOrchestrationTaskRecord(record({ result: hostile })), /could not be safely inspected/);
});


test("scheduler snapshots options and candidate records without invoking accessors or proxy get traps", () => {
  let getterCalls = 0;
  const hostileOptions = {};
  Object.defineProperty(hostileOptions, "tasks", {
    enumerable: true,
    get() { getterCalls += 1; return [task("core-assistant")]; },
  });
  assert.throws(() => selectParallelWorkstreamCandidates(hostileOptions), /accessors or hidden fields/);
  assert.equal(getterCalls, 0);

  const hostileTask = new Proxy(task("core-assistant"), {
    get() { getterCalls += 1; throw new Error("untrusted task getter"); },
  });
  const result = selectParallelWorkstreamCandidates({ tasks: [hostileTask], now: 900 });
  assert.equal(result.selected[0].taskId, "task-core-assistant");
  assert.equal(getterCalls, 0);
});

test("scheduler rejects accessor-backed and sparse nested scheduling arrays", () => {
  let getterCalls = 0;
  const hostileTask = task("core-assistant");
  Object.defineProperty(hostileTask, "dependsOn", {
    enumerable: true,
    get() { getterCalls += 1; return []; },
  });
  assert.throws(() => selectParallelWorkstreamCandidates({ tasks: [hostileTask] }), /accessors or hidden fields/);
  assert.equal(getterCalls, 0);

  const sparse = [];
  sparse.length = 1;
  assert.throws(() => selectParallelWorkstreamCandidates({
    tasks: [task("core-assistant", { conflictKeys: sparse })],
  }), /dense, bounded array/);
});
