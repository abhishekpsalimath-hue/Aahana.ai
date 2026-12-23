import test from "node:test";
import assert from "node:assert/strict";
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
      lease: { workerId, claimToken: "lease-token", expiresAt: 60_100 },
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
});

test("worker rejects a claimed task with a missing or expired fencing lease", async () => {
  const missingToken = claimedTask();
  delete missingToken.task.lease.claimToken;
  const missingTokenRepository = fakeRepository(missingToken);
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: missingTokenRepository, ownerId, workerId, now: 100 }),
    /active lease verification/,
  );
  assert.deepEqual(missingTokenRepository.transitions, []);

  const expiredLease = claimedTask();
  expiredLease.task.lease.expiresAt = 100;
  const expiredRepository = fakeRepository(expiredLease);
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: expiredRepository, ownerId, workerId, now: 100 }),
    /active lease verification/,
  );
  assert.deepEqual(expiredRepository.transitions, []);
});


test("worker reads a fresh clock for checkpoint and completion transitions", async () => {
  const repository = fakeRepository();
  const times = [100, 200, 300];
  const result = await runAahanaWorkerCycle({
    repository, ownerId, workerId, clock: () => times.shift(),
  });
  assert.equal(result.status, "completed");
  assert.deepEqual(repository.transitions.map((item) => item.now), [200, 300]);
});

test("worker refuses to checkpoint after its lease expires during handler execution", async () => {
  const repository = fakeRepository();
  const times = [100, 60_100, 60_101];
  await assert.rejects(
    () => runAahanaWorkerCycle({
      repository, ownerId, workerId, clock: () => times.shift(),
    }),
    /lease expired before checkpoint/,
  );
  assert.deepEqual(repository.transitions.map((item) => item.event), ["fail"]);
  assert.equal(repository.transitions[0].now, 60_101);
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
