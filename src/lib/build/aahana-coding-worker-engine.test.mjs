import test from "node:test";
import assert from "node:assert/strict";
import { runAahanaCodingWorkerCycle } from "./aahana-coding-worker-engine.mjs";

const ownerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const workerId = "coding-worker-01";
const task = {
  taskId: "2026-12-10:agent-worker-auth",
  ownerId,
  workstream: "autonomous-agent",
  idempotencyKey: "daily:2026-12-10:agent-worker-auth",
  title: "Implement authenticated worker entrypoint",
  actionScope: "draft-change",
  state: "claimed",
  priority: 86,
  attempt: 1,
  maxAttempts: 3,
  createdAt: 100,
  updatedAt: 100,
  lease: { workerId, claimToken: "lease-token", expiresAt: 300100 },
  checkpoints: [],
  ownerApproval: null,
};

function fakeRepository(record = { revision: 2, task: { ...task } }) {
  const transitions = [];
  const claims = [];
  let current = record;
  return {
    transitions,
    claims,
    async claimNextDraftChange(input) {
      claims.push(input);
      if (input.workstream !== task.workstream || current === null) return null;
      return current;
    },
    async transition(input) {
      transitions.push(input);
      const nextTask = { ...current.task, updatedAt: input.now, lease: null };
      if (input.event === "checkpoint") {
        nextTask.state = "checkpointed";
        nextTask.checkpoints = [...nextTask.checkpoints, input.checkpoint];
      } else if (input.event === "request-owner-review") {
        nextTask.state = "awaiting-owner-review";
      } else if (input.event === "release") {
        nextTask.state = nextTask.checkpoints.length ? "checkpointed" : "queued";
      } else if (input.event === "fail") {
        nextTask.state = "failed";
      }
      current = { revision: input.expectedRevision + 1, task: nextTask };
      return { status: "updated", record: current };
    },
  };
}

function evidence(overrides = {}) {
  return {
    status: "draft-pr-created",
    branch: "aahana/auto/2026-12-10-agent-worker-auth",
    commitSha: "a".repeat(40),
    pullRequestNumber: 501,
    pullRequestUrl: "https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/501",
    changedFiles: ["src/lib/build/aahana-coding-worker-engine.mjs"],
    tests: { status: "passed", exitCode: 0 },
    build: { status: "passed", exitCode: 0 },
    ...overrides,
  };
}

test("runs exactly one daily coding task and stops at owner review", async () => {
  const repository = fakeRepository();
  let received;
  const result = await runAahanaCodingWorkerCycle({
    repository, ownerId, workerId, now: 1000,
    executeTask: async (input) => { received = input; return evidence(); },
  });
  assert.equal(result.status, "awaiting-owner-review");
  assert.equal(result.executed, true);
  assert.equal(result.completed, false);
  assert.equal(result.merged, false);
  assert.equal(result.deployed, false);
  assert.equal(result.pullRequestNumber, 501);
  assert.equal(received.proposal.idempotencyKey, task.idempotencyKey);
  assert.deepEqual(received.writablePathPrefixes, ["src/lib/build/", "src/app/api/agent/worker/coding/claim/route.js", "src/app/api/agent/worker/coding/generate/route.js", "src/app/api/agent/worker/coding/finalize/route.js", "src/app/api/agent/worker/coding/fail/route.js", "src/app/api/agent/tasks/daily-enqueue/route.js"]);
  assert.deepEqual(repository.transitions.map((item) => item.event), ["checkpoint", "request-owner-review"]);
});

test("never claims Student Mode and uses only registered writable workstreams", async () => {
  const repository = fakeRepository(null);
  const result = await runAahanaCodingWorkerCycle({
    repository, ownerId, workerId, now: 1000, executeTask: async () => evidence(),
  });
  assert.equal(result.status, "idle");
  assert.equal(repository.claims.some((claim) => claim.workstream === "student-mode"), false);
  assert.equal(repository.claims.every((claim) => claim.workstream !== "student-mode"), true);
});

test("rejects PR evidence with a changed path outside the task workstream", async () => {
  const repository = fakeRepository();
  const result = await runAahanaCodingWorkerCycle({
    repository, ownerId, workerId, now: 1000,
    executeTask: async () => evidence({ changedFiles: ["src/app/api/chat/route.js"] }),
  });
  assert.equal(result.status, "failed");
  assert.equal(result.retryScheduled, true);
  assert.equal(repository.transitions[0].event, "release");
});

test("rejects missing test/build evidence and does not complete the task", async () => {
  const repository = fakeRepository();
  const result = await runAahanaCodingWorkerCycle({
    repository, ownerId, workerId, now: 1000,
    executeTask: async () => evidence({ build: { status: "failed", exitCode: 1 } }),
  });
  assert.equal(result.status, "failed");
  assert.equal(repository.transitions[0].event, "release");
  assert.equal(repository.transitions.some((item) => item.event === "complete"), false);
});

test("releases a task that is not from the canonical 50-item daily backlog", async () => {
  const repository = fakeRepository({ revision: 2, task: { ...task, idempotencyKey: "manual:task-1" } });
  const result = await runAahanaCodingWorkerCycle({
    repository, ownerId, workerId, now: 1000, executeTask: async () => evidence(),
  });
  assert.equal(result.status, "not-executable");
  assert.equal(result.executed, false);
  assert.equal(repository.transitions[0].event, "release");
});

test("validates owner, worker, lease and executor prerequisites", async () => {
  await assert.rejects(() => runAahanaCodingWorkerCycle({
    repository: fakeRepository(), ownerId: "bad", workerId, executeTask: async () => evidence(),
  }), /owner UUID/);
  await assert.rejects(() => runAahanaCodingWorkerCycle({
    repository: fakeRepository(), ownerId, workerId, executeTask: null,
  }), /trusted coding executor/);
  await assert.rejects(() => runAahanaCodingWorkerCycle({
    repository: fakeRepository(), ownerId, workerId, executeTask: async () => evidence(), leaseDurationMs: 1,
  }), /safe bounds/);
});
