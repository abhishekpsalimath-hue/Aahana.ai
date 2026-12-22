import test from "node:test";
import assert from "node:assert/strict";
import { createOrchestrationTaskRepository } from "./multi-workstream-orchestration-repository.mjs";

function makeTask(overrides = {}) {
  return {
    taskId: "task-1",
    ownerId: "owner-1",
    workstream: "core-assistant",
    idempotencyKey: "idempotency-1",
    title: "Improve assistant reliability",
    actionScope: "draft-change",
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
  };
}

function makeAdapter() {
  const rows = new Map();
  const unique = new Map();
  const events = [];
  const casCalls = [];
  const key = (ownerId, idempotencyKey) => ownerId + "::" + idempotencyKey;
  return {
    events,
    casCalls,
    replaceLease(ownerId, taskId, lease) {
      const index = ownerId + "::" + taskId;
      const current = rows.get(index);
      rows.set(index, { ...current, task: { ...current.task, lease } });
    },
    async insertIfAbsent({ ownerId, idempotencyKey, task, revision, auditEvent }) {
      const index = key(ownerId, idempotencyKey);
      if (unique.has(index)) {
        const existingId = unique.get(index);
        return { inserted: false, record: rows.get(ownerId + "::" + existingId) };
      }
      const record = { revision, task };
      rows.set(ownerId + "::" + task.taskId, record);
      unique.set(index, task.taskId);
      events.push({ ...auditEvent });
      return { inserted: true, record };
    },
    async getOwned(ownerId, taskId) {
      return rows.get(ownerId + "::" + taskId) ?? null;
    },
    async listOwned(ownerId, limit) {
      return [...rows.entries()]
        .filter(([index]) => index.startsWith(ownerId + "::"))
        .sort((left, right) => right[1].task.updatedAt - left[1].task.updatedAt)
        .slice(0, limit)
        .map(([, record]) => record);
    },
    async recoverExpiredLeases({ ownerId, now, limit, auditEvent }) {
      const candidates = [...rows.entries()].filter(([index, record]) =>
        index.startsWith(ownerId + "::") &&
        ["claimed", "checkpointed"].includes(record.task.state) &&
        record.task.lease && record.task.lease.expiresAt <= now).slice(0, limit);
      return candidates.map(([index, current]) => {
        const state = current.task.attempt >= current.task.maxAttempts
          ? "failed"
          : current.task.checkpoints.length ? "checkpointed" : "queued";
        const record = {
          revision: current.revision + 1,
          task: { ...current.task, state, lease: null, updatedAt: now },
        };
        rows.set(index, record);
        events.push({ ...auditEvent, ownerId, taskId: record.task.taskId, fromState: "claimed", toState: state, revision: record.revision });
        return record;
      });
    },
    async claimNextAtomic({ ownerId, workerId, workstream, now, leaseExpiresAt, auditEvent }) {
      const candidate = [...rows.entries()].find(([index, record]) =>
        index.startsWith(ownerId + "::") &&
        record.task.workstream === workstream &&
        (record.task.state === "queued" || (record.task.state === "checkpointed" && record.task.lease === null)) &&
        record.task.attempt < record.task.maxAttempts);
      if (!candidate) return null;
      const [index, current] = candidate;
      const next = {
        ...current.task,
        state: "claimed",
        attempt: current.task.attempt + 1,
        updatedAt: now,
        lease: { workerId, claimToken: workerId + "-opaque-claim-token-" + (current.revision + 1), expiresAt: leaseExpiresAt },
      };
      const record = { revision: current.revision + 1, task: next };
      rows.set(index, record);
      events.push({ ...auditEvent, ownerId, taskId: next.taskId, fromState: current.task.state, toState: "claimed", revision: record.revision });
      return record;
    },
    async compareAndSwap({ ownerId, taskId, expectedRevision, nextRecord, auditEvent, claimToken = null, now }) {
      casCalls.push({ claimToken, now, taskId });
      const index = ownerId + "::" + taskId;
      const current = rows.get(index);
      if (!current || current.revision !== expectedRevision) return { updated: false };
      const fencedAuditEvent = { ...auditEvent, claimToken, occurredAt: String(now) };
      const fencedToken = fencedAuditEvent.claimToken ?? null;
      const fencedAt = Number(fencedAuditEvent.occurredAt);
      if (fencedToken !== null && (!current.task.lease || current.task.lease.claimToken !== fencedToken || current.task.lease.expiresAt <= fencedAt)) return { updated: false };
      rows.set(index, nextRecord);
      const { claimToken: omittedClaimToken, ...persistedAuditEvent } = fencedAuditEvent;
      events.push(persistedAuditEvent);
      return { updated: true, record: nextRecord };
    },
    async verifyOwnerDecision({ ownerId, approverId }) {
      return ownerId === approverId;
    },
  };
}

test("requires every atomic persistence and owner-verification adapter operation", () => {
  assert.throws(() => createOrchestrationTaskRepository(), /insertIfAbsent/);
  assert.throws(() => createOrchestrationTaskRepository({
    insertIfAbsent() {}, getOwned() {}, claimNextAtomic() {}, recoverExpiredLeases() {}, compareAndSwap() {},
  }), /verifyOwnerDecision/);
});

test("enqueues once per owner and idempotency key and keeps owner scopes separate", async () => {
  const adapter = makeAdapter();
  const repository = createOrchestrationTaskRepository(adapter);
  const first = await repository.enqueue(makeTask());
  const replay = await repository.enqueue(makeTask({ taskId: "replay-task" }));
  const otherOwner = await repository.enqueue(makeTask({
    ownerId: "owner-2", taskId: "other-owner-task",
  }));
  assert.equal(first.inserted, true);
  assert.equal(first.record.revision, 1);
  assert.equal(replay.inserted, false);
  assert.equal(replay.record.task.taskId, "task-1");
  assert.equal(otherOwner.inserted, true);
  assert.equal(await repository.getOwned("owner-2", "task-1"), null);
  assert.equal(first.record.task.taskId, "task-1");
  assert.deepEqual(adapter.events.map((event) => event.event), ["task.enqueued", "task.enqueued"]);
});

test("lists a bounded set of tasks only for the authenticated owner", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask({ taskId: "task-1", updatedAt: 100 }));
  await repository.enqueue(makeTask({ taskId: "task-2", idempotencyKey: "idempotency-2", updatedAt: 200 }));
  await repository.enqueue(makeTask({ ownerId: "owner-2", taskId: "other-owner-task" }));
  const records = await repository.listOwned("owner-1", 1);
  assert.equal(records.length, 1);
  assert.equal(records[0].task.taskId, "task-2");
  assert.equal((await repository.listOwned("owner-2", 10))[0].task.ownerId, "owner-2");
  await assert.rejects(repository.listOwned("owner-1", 101), /between 1 and 100/);
});

test("rejects non-queued task records at the enqueue boundary", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await assert.rejects(repository.enqueue(makeTask({ state: "claimed", attempt: 1,
    lease: { workerId: "w1", claimToken: "token", expiresAt: 200 } })), /Only unclaimed queued/);
});

test("claims a single task atomically with owner, worker, attempt and lease checks", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask());
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  assert.equal(claimed.task.state, "claimed");
  assert.equal(claimed.task.attempt, 1);
  assert.equal(claimed.task.lease.workerId, "worker-1");
  assert.equal(claimed.revision, 2);
  assert.equal(await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-2", workstream: "core-assistant",
    now: 120, leaseExpiresAt: 210,
  }), null);
  await assert.rejects(repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "unknown",
    now: 120, leaseExpiresAt: 210,
  }), /outside the approved/);
});

test("records checkpoints, requests owner review, verifies owner and completes draft work", async () => {
  const adapter = makeAdapter();
  const repository = createOrchestrationTaskRepository(adapter);
  await repository.enqueue(makeTask());
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const checkpointed = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "checkpoint", now: 120,
    checkpoint: { checkpointId: "cp-1", summary: "Unit tests passed", evidenceRef: "ci://run/123" },
  });
  assert.equal(checkpointed.record.task.state, "checkpointed");
  assert.equal(checkpointed.record.task.lease, null);
  assert.equal(adapter.casCalls.at(-1).claimToken, claimed.task.lease.claimToken);
  const review = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: checkpointed.record.revision,
    event: "request-owner-review", now: 130,
  });
  assert.equal(review.record.task.state, "awaiting-owner-review");
  await assert.rejects(repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: review.record.revision,
    event: "approve", now: 140,
    ownerDecision: { approverId: "not-owner", evidenceRef: "approval://event/1" },
  }), /transition denied/);
  const approved = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: review.record.revision,
    event: "approve", now: 150,
    ownerDecision: { approverId: "owner-1", evidenceRef: "approval://event/1" },
  });
  assert.equal(approved.record.task.ownerApproval.approved, true);
  const completed = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: approved.record.revision,
    event: "complete", now: 160, result: { verified: true, summary: "Owner-approved draft completed." },
  });
  assert.equal(completed.record.task.state, "completed");
  assert.equal(completed.record.revision, 6);
  assert.deepEqual(completed.record.task.result, { verified: true, summary: "Owner-approved draft completed." });
});

test("persists a bounded verified result and checkpoint in one atomic completion", async () => {
  const adapter = makeAdapter();
  const repository = createOrchestrationTaskRepository(adapter);
  await repository.enqueue(makeTask({ actionScope: "read-only" }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const result = { handlerId: "agent.inventory", verified: true, items: [{ id: "one" }] };
  const completed = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "complete", now: 120,
    checkpoint: { checkpointId: "cp-result", summary: "Output verified", evidenceRef: "report://task/task-1" },
    result,
  });
  assert.deepEqual(completed.record.task.result, result);
  assert.equal(Object.isFrozen(completed.record.task.result), true);
  assert.equal(completed.record.task.checkpoints.length, 1);
  assert.equal(completed.record.task.lease, null);
  assert.equal(adapter.events.at(-1).claimToken, undefined);
  assert.equal(adapter.events.at(-1).occurredAt, "120");
  const secondRepository = createOrchestrationTaskRepository(makeAdapter());
  await secondRepository.enqueue(makeTask({ taskId: "task-2", idempotencyKey: "idempotency-2", actionScope: "read-only" }));
  const secondClaim = await secondRepository.claimNext({
    ownerId: "owner-1", workerId: "worker-2", workstream: "core-assistant",
    now: 210, leaseExpiresAt: 300,
  });
  await assert.rejects(secondRepository.transition({
    ownerId: "owner-1", taskId: "task-2", expectedRevision: secondClaim.revision,
    claimToken: secondClaim.task.lease.claimToken, event: "checkpoint", now: 220,
    checkpoint: { checkpointId: "cp-invalid-result", summary: "No result on checkpoint", evidenceRef: "report://task/task-2" },
    result: { forged: true },
  }), /only be persisted with completion/);
});

test("rejects a worker transition with a replaced or expired claim token", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask({ actionScope: "read-only" }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 150,
  });
  const checkpoint = {
    checkpointId: "fence-cp", summary: "Verified checkpoint", evidenceRef: "ci://run/fence",
  };
  await assert.rejects(repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: "replaced-claim-token-123", event: "checkpoint", now: 120, checkpoint,
  }), /current unexpired claim token/);
  await assert.rejects(repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "checkpoint", now: 150, checkpoint,
  }), /current unexpired claim token/);
});

test("requires checkpoint evidence before completion and owner approval for draft changes", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask({ actionScope: "read-only" }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  await assert.rejects(repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "complete", now: 120,
  }), /Completion requires verified checkpoint evidence/);
});

test("supports rejection and safe release/requeue without retaining leases", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask());
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const released = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "release", now: 120,
  });
  assert.equal(released.record.task.state, "queued");
  assert.equal(released.record.task.lease, null);
  const reclaimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-2", workstream: "core-assistant",
    now: 130, leaseExpiresAt: 220,
  });
  const cp = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: reclaimed.revision,
    claimToken: reclaimed.task.lease.claimToken, event: "checkpoint", now: 140,
    checkpoint: { checkpointId: "cp-2", summary: "Build checked", evidenceRef: "ci://run/124" },
  });
  const review = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: cp.record.revision,
    event: "request-owner-review", now: 150,
  });
  const rejected = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: review.record.revision,
    event: "reject", now: 160,
    ownerDecision: { approverId: "owner-1", evidenceRef: "approval://event/2" },
  });
  assert.equal(rejected.record.task.state, "blocked");
  assert.equal(rejected.record.task.ownerApproval.approved, false);
});

test("uses compare-and-swap revisions to detect concurrent task updates", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask({ actionScope: "read-only" }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const [one, two] = await Promise.all([
    repository.transition({
      ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
      claimToken: claimed.task.lease.claimToken, event: "complete", now: 120,
      checkpoint: { checkpointId: "cp-1", summary: "Tests passed", evidenceRef: "ci://run/123" },
      result: { verified: true, summary: "Tests passed." },
    }),
    repository.transition({
      ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
      claimToken: claimed.task.lease.claimToken, event: "fail", now: 120,
    }),
  ]);
  assert.equal([one, two].filter((item) => item.status === "updated").length, 1);
  assert.equal([one, two].filter((item) => item.status === "conflict").length, 1);
});

test("refuses timestamps moving backwards and tasks outside the owner scope", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask());
  assert.equal(await repository.getOwned("someone-else", "task-1"), null);
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  await assert.rejects(repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "fail", now: 109,
  }), /timestamps cannot move backwards/);
});

test("recovers expired leases atomically and fences stale workers by revision", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask());
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 150,
  });
  const recovered = await repository.recoverExpiredLeases({ ownerId: "owner-1", now: 150 });
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].task.state, "queued");
  assert.equal(recovered[0].task.lease, null);
  assert.equal(recovered[0].revision, claimed.revision + 1);
  const stale = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "fail", now: 160,
  });
  assert.equal(stale.status, "conflict");
  const reclaimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-2", workstream: "core-assistant",
    now: 160, leaseExpiresAt: 250,
  });
  assert.equal(reclaimed.task.attempt, 2);
  assert.equal(reclaimed.task.lease.workerId, "worker-2");
});

test("checkpointed work is unleased, reclaimed, and stale workers are fenced after expiry", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask({ actionScope: "read-only" }));
  const first = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 150,
  });
  const checkpointed = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: first.revision,
    claimToken: first.task.lease.claimToken, event: "checkpoint", now: 120,
    checkpoint: { checkpointId: "lease-cp", summary: "Partial work verified", evidenceRef: "ci://run/lease" },
  });
  assert.equal(checkpointed.record.task.state, "checkpointed");
  assert.equal(checkpointed.record.task.lease, null);
  const second = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-2", workstream: "core-assistant",
    now: 130, leaseExpiresAt: 150,
  });
  assert.notEqual(second.task.lease.claimToken, first.task.lease.claimToken);
  const recovered = await repository.recoverExpiredLeases({ ownerId: "owner-1", now: 150 });
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].task.state, "checkpointed");
  assert.equal(recovered[0].task.lease, null);
  const third = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-3", workstream: "core-assistant",
    now: 160, leaseExpiresAt: 250,
  });
  assert.notEqual(third.task.lease.claimToken, second.task.lease.claimToken);
  await assert.rejects(repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: third.revision,
    claimToken: second.task.lease.claimToken, event: "complete", now: 170,
    checkpoint: { checkpointId: "stale-cp", summary: "Stale", evidenceRef: "ci://run/stale" },
    result: { verified: true, summary: "Stale worker must not complete." },
  }), /current unexpired claim token/);
});

test("atomic CAS rejects a claim replaced after the repository's pre-read", async () => {
  const adapter = makeAdapter();
  const repository = createOrchestrationTaskRepository(adapter);
  await repository.enqueue(makeTask({ actionScope: "read-only" }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const originalCas = adapter.compareAndSwap.bind(adapter);
  adapter.compareAndSwap = async (input) => {
    adapter.replaceLease("owner-1", "task-1", {
      workerId: "worker-2", claimToken: "replacement-claim-token", expiresAt: 300,
    });
    return originalCas(input);
  };
  const outcome = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "fail", now: 120,
  });
  assert.equal(outcome.status, "conflict");
  assert.equal(adapter.events.at(-1).event, "task.claimed");
});

test("marks a task failed when its final allowed lease expires", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask({ attempt: 2, maxAttempts: 3 }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 150,
  });
  assert.equal(claimed.task.attempt, 3);
  const recovered = await repository.recoverExpiredLeases({ ownerId: "owner-1", now: 150 });
  assert.equal(recovered[0].task.state, "failed");
});


test("cancels a claimed task and clears its active worker lease", async () => {
  const repository = createOrchestrationTaskRepository(makeAdapter());
  await repository.enqueue(makeTask());
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const cancelled = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    event: "cancel", now: 120,
  });
  assert.equal(cancelled.record.task.state, "cancelled");
  assert.equal(cancelled.record.task.lease, null);
  const noReclaim = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-2", workstream: "core-assistant",
    now: 130, leaseExpiresAt: 220,
  });
  assert.equal(noReclaim, null);
});


test("passes immutable audit metadata for successful mutations without copying task content", async () => {
  const adapter = makeAdapter();
  const repository = createOrchestrationTaskRepository(adapter);
  await repository.enqueue(makeTask({ title: "Sensitive title must not enter audit" }));
  await repository.enqueue(makeTask({ taskId: "duplicate", title: "Retry", idempotencyKey: "idempotency-1" }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const checkpointed = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "checkpoint", now: 120,
    checkpoint: { checkpointId: "audit-cp", summary: "Tests passed", evidenceRef: "ci://run/123" },
  });
  assert.deepEqual(adapter.events.map((event) => event.event), [
    "task.enqueued", "task.claimed", "task.checkpoint",
  ]);
  assert.equal(adapter.events[1].actorType, "worker");
  assert.equal(adapter.events[1].actorId, "worker-1");
  assert.equal(adapter.events[2].fromState, "claimed");
  assert.equal(adapter.events[2].toState, "checkpointed");
  assert.equal(adapter.events[2].revision, checkpointed.record.revision);
  assert.equal(Object.hasOwn(adapter.events[0], "title"), false);
  assert.equal(Object.hasOwn(adapter.events[0], "prompt"), false);
});

test("does not append an audit event when compare-and-swap loses a race", async () => {
  const adapter = makeAdapter();
  const repository = createOrchestrationTaskRepository(adapter);
  await repository.enqueue(makeTask({ actionScope: "read-only" }));
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const checkpointed = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    claimToken: claimed.task.lease.claimToken, event: "checkpoint", now: 120,
    checkpoint: { checkpointId: "audit-cp", summary: "Tests passed", evidenceRef: "ci://run/123" },
  });
  const before = adapter.events.length;
  const stale = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: checkpointed.record.revision - 1,
    event: "complete", now: 130, checkpoint: { checkpointId: "cp-stale", summary: "Tests passed", evidenceRef: "ci://run/123" }, result: { verified: true, summary: "Tests passed." },
  });
  assert.equal(stale.status, "conflict");
  assert.equal(adapter.events.length, before);
});


test("records cancellation as an owner-authorized action even for a claimed task", async () => {
  const adapter = makeAdapter();
  const repository = createOrchestrationTaskRepository(adapter);
  await repository.enqueue(makeTask());
  const claimed = await repository.claimNext({
    ownerId: "owner-1", workerId: "worker-1", workstream: "core-assistant",
    now: 110, leaseExpiresAt: 200,
  });
  const cancelled = await repository.transition({
    ownerId: "owner-1", taskId: "task-1", expectedRevision: claimed.revision,
    event: "cancel", now: 120,
  });
  assert.equal(cancelled.record.task.state, "cancelled");
  const event = adapter.events.at(-1);
  assert.equal(event.event, "task.cancel");
  assert.equal(event.actorType, "owner");
  assert.equal(event.actorId, "owner-1");
});
