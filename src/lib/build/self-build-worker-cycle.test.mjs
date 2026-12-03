import test from "node:test";
import assert from "node:assert/strict";
import { runSelfBuildWorkerCycle } from "./self-build-worker-cycle.mjs";

const makeTask = (overrides = {}) => ({
  id: "task-1", idempotencyKey: "test:core:1", workstream: "core",
  title: "Improve reliability", description: "Add a deterministic regression.",
  baseSha: "a".repeat(40), approvedAt: 1000, approvedBy: "owner-1", ...overrides,
});

function makeStore({ task = makeTask(), claim = true, rejectFinish = false } = {}) {
  const calls = [];
  let version = 4;
  return {
    calls,
    async claimNextTask(args) {
      calls.push(["claim", args]);
      return claim ? { task, leaseToken: "lease-secret", version, leaseExpiresAt: args.now + args.leaseMs } : null;
    },
    async renewLease(args) {
      calls.push(["renew", args]);
      if (args.expectedVersion !== version) return { committed: false };
      version += 1;
      return { committed: true, version, leaseExpiresAt: args.now + args.leaseMs };
    },
    async finishTask(args) {
      calls.push(["finish", args]);
      return { committed: !rejectFinish && args.expectedVersion === version };
    },
    async releaseClaim(args) {
      calls.push(["release", args]);
      return { committed: true };
    },
  };
}

test("runs exactly one explicitly approved task and commits a validated draft PR outcome", async () => {
  let clock = 10_000;
  const store = makeStore();
  const result = await runSelfBuildWorkerCycle({
    store, workerId: "worker-a", now: () => clock, leaseMs: 4000,
    execute: async ({ task, heartbeat, deadlineAt, signal }) => {
      assert.equal(task.id, "task-1");
      assert.equal(deadlineAt, 310_000);
      assert.equal(signal.aborted, false);
      clock = 11_001;
      const lease = await heartbeat();
      assert.equal(lease.version, 5);
      return { status: "proposed", url: "https://github.com/example/aahana/pull/12" };
    },
  });
  assert.equal(result.status, "proposed");
  assert.equal(result.taskId, "task-1");
  assert.equal(store.calls.filter(([name]) => name === "claim").length, 1);
  assert.equal(store.calls.filter(([name]) => name === "finish").length, 1);
  assert.equal(store.calls.find(([name]) => name === "finish")[1].expectedVersion, 5);
  assert.equal(store.calls.some(([name]) => name === "release"), false);
});

test("returns idle without invoking the executor when no approved task exists", async () => {
  const store = makeStore({ claim: false });
  let executed = false;
  const result = await runSelfBuildWorkerCycle({
    store, workerId: "worker-a", execute: async () => { executed = true; },
  });
  assert.deepEqual(result, { status: "idle", reason: "no-approved-task" });
  assert.equal(executed, false);
});

test("accepts work across all six Aahana roadmap pillars", async () => {
  const pillars = ["core", "aahana", "image", "flow", "shield", "universe"];
  for (const workstream of pillars) {
    const store = makeStore({ task: makeTask({ workstream }) });
    const result = await runSelfBuildWorkerCycle({
      store, workerId: "worker-a",
      execute: async () => ({ status: "blocked", reason: "Awaiting the next approved implementation step." }),
    });
    assert.equal(result.status, "blocked", workstream);
    assert.equal(store.calls.filter(([name]) => name === "finish").length, 1, workstream);
  }
});

test("rejects Student Mode and unapproved claims before execution, then releases the lease", async () => {
  const store = makeStore({ task: makeTask({ workstream: "student-mode" }) });
  let executed = false;
  await assert.rejects(runSelfBuildWorkerCycle({
    store, workerId: "worker-a", execute: async () => { executed = true; },
  }), /outside the approved/);
  assert.equal(executed, false);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
});

test("requires a fresh lease version for completion and releases stale claims", async () => {
  const store = makeStore({ rejectFinish: true });
  await assert.rejects(runSelfBuildWorkerCycle({
    store, workerId: "worker-a",
    execute: async () => ({ status: "blocked", reason: "Needs owner review." }),
  }), /lease or version/);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
});

test("does not accept arbitrary URLs or unsupported executor outcomes", async () => {
  const store = makeStore();
  await assert.rejects(runSelfBuildWorkerCycle({
    store, workerId: "worker-a",
    execute: async () => ({ status: "proposed", url: "https://example.com/fake-pr" }),
  }), /HTTPS GitHub pull request/);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 1);
});

test("rejects unbounded runtime and lease configuration", async () => {
  const store = makeStore();
  await assert.rejects(runSelfBuildWorkerCycle({
    store, workerId: "worker-a", maxRuntimeMs: 900_000, execute: async () => ({}),
  }), /within their configured bounds/);
});

test("enforces the runtime deadline without releasing a lease while stale executor work may still unwind", async () => {
  const store = makeStore();
  await assert.rejects(runSelfBuildWorkerCycle({
    store, workerId: "worker-a", maxRuntimeMs: 1000,
    execute: async ({ signal }) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      assert.equal(signal.aborted, true);
      return { status: "blocked", reason: "too late" };
    },
  }), /timeout|deadline|budget|aborted/i);
  assert.equal(store.calls.filter(([name]) => name === "release").length, 0);
});
test("rejects a committed heartbeat that returns an expired or out-of-bounds lease", async () => {
  const store = makeStore();
  store.renewLease = async (args) => ({
    committed: true,
    version: args.expectedVersion + 1,
    leaseExpiresAt: args.now - 1,
  });
  let clock = 10_000;
  await assert.rejects(runSelfBuildWorkerCycle({
    store, workerId: "worker-a", now: () => clock, leaseMs: 4000,
    execute: async ({ heartbeat }) => {
      clock = 11_001;
      await heartbeat();
      return { status: "blocked", reason: "should not finish" };
    },
  }), /lease was lost|invalid renewal/i);
  assert.equal(store.calls.filter(([name]) => name === "finish").length, 0);
});
