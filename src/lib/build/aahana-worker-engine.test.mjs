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
        return { status: "updated", record: { revision, task: { ...record.task, state: "completed", lease: null, updatedAt: input.now, result: input.result, checkpoints: [{ checkpointId: "c1", summary: "verified", evidenceRef: "test://aahana/worker", at: input.now - 1 }] } } };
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

test("worker independently verifies persisted checkpoint owner, task, revision and state", async () => {
  const repository = fakeRepository();
  const originalTransition = repository.transition.bind(repository);
  repository.transition = async (input) => {
    const result = await originalTransition(input);
    if (input.event !== "checkpoint") return result;
    return {
      ...result,
      record: { ...result.record, task: { ...result.record.task, taskId: "different-task" } },
    };
  };
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 }),
    /persisted snapshot verification/,
  );
  assert.equal(repository.transitions[0].event, "checkpoint");
});

test("worker rejects a completion acknowledgement whose persisted result differs from verified output", async () => {
  const repository = fakeRepository();
  const originalTransition = repository.transition.bind(repository);
  repository.transition = async (input) => {
    const result = await originalTransition(input);
    if (input.event !== "complete") return result;
    return {
      ...result,
      record: {
        ...result.record,
        task: { ...result.record.task, result: { forged: true } },
      },
    };
  };
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 }),
    /completion result did not match/,
  );
  assert.equal(repository.transitions.some((item) => item.event === "complete"), true);
});

test("worker rejects nested Proxy checkpoint evidence without invoking traps", async () => {
  const repository = fakeRepository();
  const originalTransition = repository.transition.bind(repository);
  let traps = 0;
  repository.transition = async (input) => {
    const result = await originalTransition(input);
    if (input.event !== "checkpoint") return result;
    const hostileCheckpoints = new Proxy(result.record.task.checkpoints, {
      get() { traps += 1; throw new Error("checkpoint trap must not run"); },
      ownKeys() { traps += 1; throw new Error("checkpoint trap must not run"); },
      getOwnPropertyDescriptor() { traps += 1; throw new Error("checkpoint trap must not run"); },
    });
    return {
      ...result,
      record: { ...result.record, task: { ...result.record.task, checkpoints: hostileCheckpoints } },
    };
  };
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 }),
    /persisted snapshot verification/,
  );
  assert.equal(traps, 0);
});

test("worker rejects nested Proxy completion results without invoking traps", async () => {
  const repository = fakeRepository();
  const originalTransition = repository.transition.bind(repository);
  let traps = 0;
  repository.transition = async (input) => {
    const result = await originalTransition(input);
    if (input.event !== "complete") return result;
    const hostileResult = new Proxy(result.record.task.result, {
      get() { traps += 1; throw new Error("result trap must not run"); },
      ownKeys() { traps += 1; throw new Error("result trap must not run"); },
      getOwnPropertyDescriptor() { traps += 1; throw new Error("result trap must not run"); },
    });
    return {
      ...result,
      record: { ...result.record, task: { ...result.record.task, result: hostileResult } },
    };
  };
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 }),
    /persisted snapshot verification/,
  );
  assert.equal(traps, 0);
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

test("worker rejects accessor-backed claim fields without invoking getters", async () => {
  const record = claimedTask();
  let getterCalls = 0;
  Object.defineProperty(record.task, "ownerId", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return ownerId;
    },
  });
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: fakeRepository(record), ownerId, workerId, now: 100 }),
    /live-lease verification/,
  );
  assert.equal(getterCalls, 0);
});

test("worker rejects even benign Proxy claim envelopes before invoking reflection traps", async () => {
  let traps = 0;
  const proxiedTask = new Proxy(claimedTask().task, {
    getPrototypeOf() { traps += 1; throw new Error("must not run"); },
    ownKeys() { traps += 1; throw new Error("must not run"); },
    getOwnPropertyDescriptor() { traps += 1; throw new Error("must not run"); },
  });
  const record = { revision: 1, task: proxiedTask };
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: fakeRepository(record), ownerId, workerId, now: 100 }),
    /live-lease verification/,
  );
  assert.equal(traps, 0);
});

test("worker fails closed on proxy reflection traps and symbol-keyed claim data", async () => {
  const hostileProxy = claimedTask();
  hostileProxy.task = new Proxy(hostileProxy.task, {
    getPrototypeOf() {
      throw new Error("hostile prototype trap");
    },
  });
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: fakeRepository(hostileProxy), ownerId, workerId, now: 100 }),
    /live-lease verification/,
  );

  const symbolKeyed = claimedTask();
  symbolKeyed.task[Symbol("unexpected")] = true;
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository: fakeRepository(symbolKeyed), ownerId, workerId, now: 100 }),
    /live-lease verification/,
  );
});


test("worker refuses to checkpoint after its live lease expires during handler work", async () => {
  const expiredRecord = claimedTask();
  expiredRecord.task.lease.expiresAt = 150;
  const repository = fakeRepository(expiredRecord);
  const result = await runAahanaWorkerCycle({
    repository, ownerId, workerId, now: 100, clock: () => 150,
  }).then(() => null, (error) => error);
  assert.match(result.message, /lease expired before checkpoint/);
  assert.deepEqual(repository.transitions, []);
});

test("worker uses fresh clock readings for checkpoint and completion transitions", async () => {
  const repository = fakeRepository();
  const times = [101, 102];
  const result = await runAahanaWorkerCycle({
    repository, ownerId, workerId, now: 100, clock: () => times.shift(),
  });
  assert.equal(result.status, "completed");
  assert.deepEqual(repository.transitions.map((item) => item.now), [101, 102]);
});

test("worker refuses completion at the exact lease-expiry boundary after checkpoint", async () => {
  const record = claimedTask();
  record.task.lease.expiresAt = 150;
  const repository = fakeRepository(record);
  const times = [101, 150];
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100, clock: () => times.shift() }),
    /lease expired before completion/,
  );
  assert.deepEqual(repository.transitions.map((item) => item.event), ["checkpoint"]);
  assert.equal(repository.transitions.some((item) => item.event === "complete"), false);
});


test("worker rejects array subclasses in persisted checkpoint snapshots", async () => {
  const repository = fakeRepository();
  const originalTransition = repository.transition.bind(repository);
  repository.transition = async (input) => {
    const result = await originalTransition(input);
    if (input.event !== "checkpoint") return result;
    const subclassed = [...result.record.task.checkpoints];
    Object.setPrototypeOf(subclassed, class CheckpointList extends Array {});
    return {
      ...result,
      record: { ...result.record, task: { ...result.record.task, checkpoints: subclassed } },
    };
  };
  await assert.rejects(
    () => runAahanaWorkerCycle({ repository, ownerId, workerId, now: 100 }),
    /persisted snapshot verification/,
  );
  assert.equal(repository.transitions[0].event, "checkpoint");
});
