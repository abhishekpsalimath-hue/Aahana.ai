import test from "node:test";
import assert from "node:assert/strict";
import { runOwnerFencedWorkerCycle } from "./self-build-worker-cycle.mjs";

const task = (overrides = {}) => ({
  id: "task-1", idempotencyKey: "agent:core:1", ownerId: "owner-1",
  workstream: "core-assistant", title: "Improve reliability",
  description: "Add a deterministic regression test.",
  approvedAt: 10_000, approvedBy: "owner-1", ...overrides,
});

function makeStore({ claimedTask = task(), finish = true } = {}) {
  const calls = [];
  let version = 7;
  return {
    calls,
    async claimNextTask(args) {
      calls.push(["claim", args]);
      return {
        task: claimedTask, leaseToken: "opaque-lease-token",
        version, leaseExpiresAt: args.now + args.leaseMs,
      };
    },
    async renewLease(args) {
      calls.push(["renew", args]);
      version += 1;
      return { committed: true, version, leaseExpiresAt: args.now + args.leaseMs };
    },
    async finishTask(args) {
      calls.push(["finish", args]);
      return { committed: finish && args.expectedVersion === version };
    },
    async releaseClaim(args) {
      calls.push(["release", args]);
      return { committed: true };
    },
  };
}

test("claims one owner-approved task and commits only a validated GitHub PR proposal", async () => {
  const store = makeStore();
  const result = await runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1", now: () => 20_000,
    execute: async ({ task: claimed }) => {
      assert.equal(claimed.id, "task-1");
      return { status: "proposed", url: "https://github.com/acme/aahana/pull/42" };
    },
  });
  assert.equal(result.status, "proposed");
  assert.equal(result.taskId, "task-1");
  assert.equal(store.calls.filter(([name]) => name === "claim").length, 1);
  assert.equal(store.calls.filter(([name]) => name === "finish").length, 1);
  assert.equal(store.calls.some(([name]) => name === "release"), false);
});

test("returns idle without invoking the executor when no approved task exists", async () => {
  const store = {
    async claimNextTask() { return null; },
    async renewLease() {}, async finishTask() {}, async releaseClaim() {},
  };
  let executed = false;
  const result = await runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1",
    execute: async () => { executed = true; },
  });
  assert.deepEqual(result, { status: "idle", reason: "no-approved-task" });
  assert.equal(executed, false);
});

test("rejects a task returned for another owner before execution and releases its claim", async () => {
  const store = makeStore({ claimedTask: task({ ownerId: "owner-2" }) });
  let executed = false;
  await assert.rejects(runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1",
    execute: async () => { executed = true; },
  }), /owner scope/);
  assert.equal(executed, false);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
});

test("derives writable workstreams from the registry and rejects protected Student Mode", async () => {
  const store = makeStore({ claimedTask: task({ workstream: "student-mode" }) });
  let executed = false;
  await assert.rejects(runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1",
    execute: async () => { executed = true; },
  }), /approved writable workstreams/);
  assert.equal(executed, false);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
});

test("rejects an already expired or overlong lease before execution", async () => {
  const store = makeStore();
  store.claimNextTask = async (args) => ({
    task: task(), leaseToken: "opaque-lease-token", version: 1,
    leaseExpiresAt: args.now + args.leaseMs + 1,
  });
  let executed = false;
  await assert.rejects(runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1", now: () => 10_000,
    execute: async () => { executed = true; },
  }), /invalid or out-of-bounds lease/);
  assert.equal(executed, false);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
});

test("rejects arbitrary proposal URLs and retains the lease while executor work may still unwind", async () => {
  const store = makeStore();
  await assert.rejects(runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1",
    execute: async () => ({ status: "proposed", url: "https://example.com/fake" }),
  }), /HTTPS GitHub pull request/);
  // Execution has started; the lease stays fenced rather than being released
  // while the executor may still have side effects in its isolated workspace.
  assert.equal(store.calls.some(([name]) => name === "release"), false);
});

test("does not finish when the atomic lease/version comparison rejects completion", async () => {
  const store = makeStore({ finish: false });
  await assert.rejects(runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1",
    execute: async () => ({ status: "blocked", reason: "Requires owner review." }),
  }), /lease or version/);
});

test("renews with owner scope and monotonically increasing lease version", async () => {
  const store = makeStore();
  let clock = 20_000;
  const result = await runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1", now: () => clock, leaseMs: 4000,
    execute: async ({ heartbeat }) => {
      clock = 21_001;
      const renewed = await heartbeat();
      assert.equal(renewed.version, 8);
      return { status: "blocked", reason: "Waiting for independent review." };
    },
  });
  assert.equal(result.status, "blocked");
  const renew = store.calls.find(([name]) => name === "renew")[1];
  assert.equal(renew.ownerId, "owner-1");
  assert.equal(renew.expectedVersion, 7);
  const finish = store.calls.find(([name]) => name === "finish")[1];
  assert.equal(finish.expectedVersion, 8);
});

test("rejects unbounded runtime and lease settings", async () => {
  const store = makeStore();
  await assert.rejects(runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1", maxRuntimeMs: 900_000,
    execute: async () => ({ status: "blocked", reason: "not run" }),
  }), /configured bounds/);
});

test("rejects approval attributed to another account or recorded after the worker clock", async () => {
  for (const approvedBy of ["owner-2", "owner-1"]) {
    const store = makeStore({
      claimedTask: task({
        approvedBy,
        approvedAt: approvedBy === "owner-2" ? 10_000 : 30_000,
      }),
    });
    let executed = false;
    await assert.rejects(runOwnerFencedWorkerCycle({
      store, ownerId: "owner-1", workerId: "worker-1", now: () => 20_000,
      execute: async () => { executed = true; },
    }), /approval must be attributable/);
    assert.equal(executed, false);
    assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
  }
});

test("cancellation while the atomic claim is pending prevents executor start and releases the claim", async () => {
  const controller = new AbortController();
  const store = makeStore();
  let resolveClaim;
  store.claimNextTask = () => new Promise((resolve) => { resolveClaim = resolve; });
  let executed = false;
  const pending = runOwnerFencedWorkerCycle({
    store, ownerId: "owner-1", workerId: "worker-1", signal: controller.signal,
    now: () => 20_000,
    execute: async () => { executed = true; return { status: "blocked", reason: "should not run" }; },
  });
  await Promise.resolve();
  controller.abort(new Error("caller cancelled"));
  resolveClaim({
    task: task(), leaseToken: "opaque-lease-token", version: 7,
    leaseExpiresAt: 80_000,
  });
  await assert.rejects(pending, /caller cancelled/);
  assert.equal(executed, false);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
});
