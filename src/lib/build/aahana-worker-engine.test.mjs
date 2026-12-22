import test from "node:test";
import assert from "node:assert/strict";
import { createOwnerRequestedTask } from "./owner-requested-task.mjs";
import { validateBiiAgentPlan } from "../../components/bii/bii-operation-guards.mjs";
import {
  authorizeAahanaWorkerRequest,
  runAahanaWorkerCycle,
} from "./aahana-worker-engine.mjs";

const ownerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const workerId = "worker-test-01";
const secret = "a".repeat(40);

function claimedTask({ actionScope = "read-only", title = "List approved autonomous workstreams" } = {}) {
  return {
    revision: 1,
    task: {
      taskId: "task-001", ownerId, workstream: "autonomous-agent",
      idempotencyKey: "test:task-001", title, actionScope, state: "claimed",
      priority: 50, attempt: 1, maxAttempts: 3, createdAt: 10, updatedAt: 100,
      lease: { workerId, claimToken: "lease-token-123456", expiresAt: 60_100 },
      checkpoints: [], ownerApproval: null,
    },
  };
}

function fakeRepository(record = claimedTask()) {
  const transitions = [];
  return {
    transitions,
    async claimNext(input) {
      assert.equal(input.ownerId, ownerId);
      assert.equal(input.workerId, workerId);
      assert.equal(input.workstream, "autonomous-agent");
      return record;
    },
    async transition(input) {
      transitions.push(input);
      const revision = input.expectedRevision + 1;
      if (input.event === "checkpoint") {
        return { status: "updated", record: { revision, task: { ...record.task, state: "checkpointed", lease: null, updatedAt: input.now, checkpoints: [input.checkpoint] } } };
      }
      if (input.event === "complete") {
        return { status: "updated", record: { revision, task: { ...record.task, state: "completed", lease: null, updatedAt: input.now, checkpoints: [{ checkpointId: "c1", summary: "verified", evidenceRef: "test://aahana/worker", at: input.now - 1 }] } } };
      }
      if (input.event === "release") return { status: "updated", record: { revision, task: { ...record.task, state: "queued", lease: null, updatedAt: input.now } } };
      if (input.event === "fail") return { status: "updated", record: { revision, task: { ...record.task, state: "failed", lease: null, updatedAt: input.now } } };
      throw new Error("Unexpected transition");
    },
  };
}

test("worker authentication is disabled by default and compares fixed-length secrets", () => {
  assert.equal(authorizeAahanaWorkerRequest({ authorizationHeader: "Bearer " + secret, configuredSecret: secret }), false);
  assert.equal(authorizeAahanaWorkerRequest({ authorizationHeader: "Bearer " + secret, configuredSecret: secret, enabled: "true" }), true);
  assert.equal(authorizeAahanaWorkerRequest({ authorizationHeader: "Bearer wrong", configuredSecret: secret, enabled: "true" }), false);
  assert.equal(authorizeAahanaWorkerRequest({ authorizationHeader: secret, configuredSecret: secret, enabled: "true" }), false);
  assert.equal(authorizeAahanaWorkerRequest({ authorizationHeader: "Bearer " + secret, configuredSecret: "short", enabled: "true" }), false);
});

test("worker claims and executes exactly one registered read-only handler", async () => {
  const repository = fakeRepository();
  const result = await runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 });
  assert.equal(result.status, "completed");
  assert.equal(result.executed, true);
  assert.equal(result.handlerId, "agent.workstream.inventory");
  assert.deepEqual(repository.transitions.map((item) => item.event), ["checkpoint", "complete"]);
  const completion = repository.transitions.find((item) => item.event === "complete");
  assert.equal(completion.result.handlerId, "agent.workstream.inventory");
  assert.equal(completion.result.sideEffectsPerformed, false);
  assert.equal(completion.result.result.status, "inventory-ready");
  assert.match(repository.transitions.find((item) => item.event === "checkpoint").checkpoint.evidenceRef, /^report:\/\//);
});

test("draft changes are released without execution or approval", async () => {
  const repository = fakeRepository(claimedTask({ actionScope: "draft-change" }));
  const result = await runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 });
  assert.equal(result.status, "not-executable");
  assert.equal(result.executed, false);
  assert.equal(result.reason, "draft-change-requires-owner-review");
  assert.deepEqual(repository.transitions.map((item) => item.event), ["release"]);
});

test("unknown read-only tasks are released instead of dynamically dispatched", async () => {
  const repository = fakeRepository(claimedTask({ title: "run arbitrary command" }));
  const result = await runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 });
  assert.equal(result.reason, "no-registered-read-only-handler");
  assert.deepEqual(repository.transitions.map((item) => item.event), ["release"]);
});

test("worker enforces lease bounds and requires repository methods", async () => {
  await assert.rejects(() => runAahanaWorkerCycle({ repository: {}, ownerId, workerId }));
  await assert.rejects(() => runAahanaWorkerCycle({ repository: fakeRepository(), ownerId, workerId, leaseDurationMs: 1 }));
});

test("worker failure after checkpoint uses the checkpoint revision when releasing the lease", async () => {
  const repository = fakeRepository();
  const originalTransition = repository.transition.bind(repository);
  repository.transition = async (input) => {
    if (input.event === "complete") throw new Error("simulated completion failure");
    return originalTransition(input);
  };
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 }),
    /simulated completion failure/,
  );
  const failure = repository.transitions.find((item) => item.event === "fail");
  assert.equal(failure.expectedRevision, 2);
  assert.equal(failure.now, 103);
});

test("worker rejects claimed records with expired or malformed lease evidence", async () => {
  const expired = claimedTask();
  expired.task.lease.expiresAt = 100;
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: fakeRepository(expired), ownerId, workerId, now: 100 }),
    /live-lease verification/,
  );
  const missingToken = claimedTask();
  missingToken.task.lease.claimToken = "";
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: fakeRepository(missingToken), ownerId, workerId, now: 100 }),
    /live-lease verification/,
  );
});

test("worker rejects claimed records whose revision is invalid", async () => {
  const record = claimedTask();
  record.revision = 0;
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: fakeRepository(record), ownerId, workerId, now: 100 }),
    /live-lease verification/,
  );
});

const requestedTaskId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const requestBody = () => ({
  title: "  Improve assistant reliability  ",
  workstream: "core-assistant",
  actionScope: "draft-change",
  idempotencyKey: "  owner-request:one  ",
});

test("owner task creation snapshots plain data and applies safe defaults", () => {
  const task = createOwnerRequestedTask({
    body: requestBody(), ownerId, taskId: requestedTaskId, now: 1234,
  });
  assert.equal(task.taskId, requestedTaskId);
  assert.equal(task.ownerId, ownerId);
  assert.equal(task.title, "Improve assistant reliability");
  assert.equal(task.idempotencyKey, "owner-request:one");
  assert.equal(task.priority, 50);
  assert.equal(task.state, "queued");
  assert.equal(task.actionScope, "draft-change");
  assert.equal(task.ownerApproval, null);
  assert.equal(task.lease, null);
});

test("owner task creation accepts a valid explicit priority", () => {
  const task = createOwnerRequestedTask({
    body: { ...requestBody(), priority: 100, actionScope: "read-only" },
    ownerId, taskId: requestedTaskId, now: 1234,
  });
  assert.equal(task.priority, 100);
  assert.equal(task.actionScope, "read-only");
});

test("owner task creation rejects accessor-backed fields without invoking getters", () => {
  let invoked = false;
  const body = requestBody();
  Object.defineProperty(body, "title", {
    enumerable: true,
    get() { invoked = true; return "unsafe"; },
  });
  assert.throws(() => createOwnerRequestedTask({ body, ownerId, taskId: requestedTaskId }), /data properties/);
  assert.equal(invoked, false);
});

test("owner task creation rejects inherited, symbol and hidden request fields", () => {
  const inherited = Object.assign(Object.create({ priority: 10 }), requestBody());
  assert.throws(() => createOwnerRequestedTask({ body: inherited, ownerId, taskId: requestedTaskId }), /plain data object/);

  const symbolField = requestBody();
  symbolField[Symbol("unexpected")] = true;
  assert.throws(() => createOwnerRequestedTask({ body: symbolField, ownerId, taskId: requestedTaskId }), /unsupported fields/);

  const hiddenField = requestBody();
  Object.defineProperty(hiddenField, "hidden", { value: true });
  assert.throws(() => createOwnerRequestedTask({ body: hiddenField, ownerId, taskId: requestedTaskId }), /unsupported fields/);
});

test("owner task creation does not invoke proxy get traps and fails closed on inspection traps", () => {
  let getInvoked = false;
  const proxied = new Proxy(requestBody(), {
    get() { getInvoked = true; throw new Error("get trap"); },
  });
  const task = createOwnerRequestedTask({ body: proxied, ownerId, taskId: requestedTaskId, now: 1234 });
  assert.equal(task.title, "Improve assistant reliability");
  assert.equal(getInvoked, false);

  const hostile = new Proxy(requestBody(), {
    ownKeys() { throw new Error("inspection trap"); },
  });
  assert.throws(() => createOwnerRequestedTask({ body: hostile, ownerId, taskId: requestedTaskId }), /could not be safely inspected/);
});

test("owner task creation rejects unsupported workstreams, scopes, priorities and identities", () => {
  assert.throws(() => createOwnerRequestedTask({
    body: { ...requestBody(), workstream: "unregistered" }, ownerId, taskId: requestedTaskId,
  }), /approved Aahana workstream/);
  assert.throws(() => createOwnerRequestedTask({
    body: { ...requestBody(), actionScope: "external-write" }, ownerId, taskId: requestedTaskId,
  }), /approved task action scope/);
  assert.throws(() => createOwnerRequestedTask({
    body: { ...requestBody(), priority: 101 }, ownerId, taskId: requestedTaskId,
  }), /priority must be an integer/);
  assert.throws(() => createOwnerRequestedTask({
    body: requestBody(), ownerId: "owner", taskId: requestedTaskId,
  }), /owner UUID/);
});


test("Bii plan snapshot accepts dense arrays with multi-digit indexes", () => {
  const steps = Array.from({ length: 11 }, (_, index) => ({
    id: `step_${index}`,
    specialist: "general",
    capability: "reason",
    title: `Review item ${index}`,
    instruction: "Inspect the supplied evidence and report a concise finding.",
    successCriteria: ["A finding is recorded."],
    risk: "read_only",
    dependsOn: [],
  }));
  const result = validateBiiAgentPlan({
    goal: "Review eleven independent items",
    summary: "A bounded plan with more than ten steps.",
    steps,
  });
  assert.equal(result.ok, true, result.errors.join("; "));
  assert.equal(result.plan.steps.length, 11);
});
