import { timingSafeEqual } from "node:crypto";
import { types as nodeTypes } from "node:util";
import { runAahanaTaskHandler, verifyAahanaTaskHandlerOutput } from "./task-handler-registry.mjs";

const MAX_LEASE_MS = 5 * 60 * 1000;
const HANDLER_BY_TITLE = new Map([
  ["Prepare daily backlog proposal", "agent.daily-backlog.prepare"],
  ["List approved autonomous workstreams", "agent.workstream.inventory"],
]);

const INVALID_SNAPSHOT = Symbol("invalid-plain-data-snapshot");
const MAX_SNAPSHOT_DEPTH = 32;
const MAX_SNAPSHOT_NODES = 10_000;

function snapshotPlainDataValue(value, seen = new WeakSet(), budget = { remaining: MAX_SNAPSHOT_NODES }, depth = 0) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : INVALID_SNAPSHOT;
  if (typeof value !== "object" || depth > MAX_SNAPSHOT_DEPTH ||
      budget.remaining <= 0 || nodeTypes.isProxy(value) || seen.has(value)) {
    return INVALID_SNAPSHOT;
  }
  budget.remaining -= 1;
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype) return INVALID_SNAPSHOT;
      const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
      if (!lengthDescriptor || !Number.isSafeInteger(lengthDescriptor.value) ||
          lengthDescriptor.value < 0 || lengthDescriptor.value > MAX_SNAPSHOT_NODES) {
        return INVALID_SNAPSHOT;
      }
      const snapshot = [];
      const keys = Reflect.ownKeys(value);
      if (keys.length !== lengthDescriptor.value + 1) return INVALID_SNAPSHOT;
      for (let index = 0; index < lengthDescriptor.value; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
          return INVALID_SNAPSHOT;
        }
        const item = snapshotPlainDataValue(descriptor.value, seen, budget, depth + 1);
        if (item === INVALID_SNAPSHOT) return INVALID_SNAPSHOT;
        snapshot.push(item);
      }
      for (const key of keys) {
        if (key !== "length" && (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) ||
            Number(key) >= lengthDescriptor.value)) return INVALID_SNAPSHOT;
      }
      return snapshot;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return INVALID_SNAPSHOT;
    const snapshot = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") return INVALID_SNAPSHOT;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
        return INVALID_SNAPSHOT;
      }
      const item = snapshotPlainDataValue(descriptor.value, seen, budget, depth + 1);
      if (item === INVALID_SNAPSHOT) return INVALID_SNAPSHOT;
      snapshot[key] = item;
    }
    return snapshot;
  } catch {
    // Adapter/database values are untrusted input; reflection traps fail closed.
    return INVALID_SNAPSHOT;
  } finally {
    seen.delete(value);
  }
}

function snapshotPlainDataRecord(value) {
  const snapshot = snapshotPlainDataValue(value);
  return snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) &&
    snapshot !== INVALID_SNAPSHOT ? snapshot : null;
}

function requiredId(value, name) {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)) {
    throw new TypeError(name + " must be a stable identifier.");
  }
  return value;
}

function verifyPersistedTransition(result, {
  ownerId, taskId, revision, state, now, checkpointId, expectedResult,
} = {}) {
  const envelope = snapshotPlainDataRecord(result);
  const record = snapshotPlainDataRecord(envelope?.record);
  const task = snapshotPlainDataRecord(record?.task);
  if (envelope?.status !== "updated" || !record || !task ||
      record.revision !== revision ||
      task.ownerId !== ownerId || task.taskId !== taskId ||
      task.state !== state || task.updatedAt !== now || task.lease !== null) {
    throw new Error("Worker transition failed persisted snapshot verification.");
  }
  if (checkpointId !== undefined) {
    if (!Array.isArray(task.checkpoints) || !task.checkpoints.some((item) => {
      const checkpoint = snapshotPlainDataRecord(item);
      return checkpoint?.checkpointId === checkpointId;
    })) {
      throw new Error("Worker checkpoint was not present in the persisted task snapshot.");
    }
  }
  if (expectedResult !== undefined &&
      JSON.stringify(task.result) !== JSON.stringify(expectedResult)) {
    throw new Error("Worker completion result did not match the persisted task snapshot.");
  }
  return record;
}

/** Fail-closed bearer-token check for a future private worker route. */
export function authorizeAahanaWorkerRequest({
  authorizationHeader,
  configuredSecret,
  enabled,
} = {}) {
  if (enabled !== "true" || typeof configuredSecret !== "string" || configuredSecret.length < 32) {
    return false;
  }
  if (typeof authorizationHeader !== "string" || !authorizationHeader.startsWith("Bearer ")) return false;
  const supplied = authorizationHeader.slice(7);
  const expectedBytes = Buffer.from(configuredSecret, "utf8");
  const suppliedBytes = Buffer.from(supplied, "utf8");
  if (suppliedBytes.length !== expectedBytes.length || suppliedBytes.length === 0) return false;
  return timingSafeEqual(suppliedBytes, expectedBytes);
}

/**
 * Execute at most one explicitly mapped, read-only autonomous-agent task.
 * This is a server-side orchestration primitive, not an HTTP endpoint.
 * Draft changes, unknown titles, Student Mode and arbitrary handler IDs never run.
 */
export async function runAahanaWorkerCycle({
  repository,
  ownerId,
  workerId,
  now,
  clock,
  leaseDurationMs = 60_000,
} = {}) {
  let logicalNow = now;
  const readClock = typeof clock === "function"
    ? clock
    : () => {
      if (logicalNow !== undefined) {
        logicalNow += 1;
        return logicalNow;
      }
      return Date.now();
    };
  const claimNow = now ?? readClock();
  if (!repository || typeof repository.claimNext !== "function" || typeof repository.transition !== "function") {
    throw new TypeError("A server-side orchestration repository is required.");
  }
  requiredId(ownerId, "Owner id");
  requiredId(workerId, "Worker id");
  if (!Number.isSafeInteger(claimNow) || claimNow < 0) throw new RangeError("now must be a non-negative integer timestamp.");
  if (!Number.isSafeInteger(leaseDurationMs) || leaseDurationMs < 5_000 || leaseDurationMs > MAX_LEASE_MS) {
    throw new RangeError("Worker lease duration must be between 5 seconds and 5 minutes.");
  }

  const claimed = await repository.claimNext({
    ownerId, workerId, workstream: "autonomous-agent", now: claimNow,
    leaseExpiresAt: claimNow + leaseDurationMs,
  });
  if (!claimed) return Object.freeze({ status: "idle", claimed: false, executed: false });

  const claimSnapshot = snapshotPlainDataRecord(claimed);
  const task = snapshotPlainDataRecord(claimSnapshot?.task);
  const lease = snapshotPlainDataRecord(task?.lease);
  if (!claimSnapshot || !task || !lease ||
      task.ownerId !== ownerId || task.workstream !== "autonomous-agent" ||
      task.state !== "claimed" || lease.workerId !== workerId ||
      typeof task.taskId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(task.taskId) ||
      typeof lease.claimToken !== "string" || lease.claimToken.length < 16 ||
      lease.claimToken.length > 256 ||
      !Number.isSafeInteger(lease.expiresAt) || lease.expiresAt <= claimNow ||
      !Number.isSafeInteger(claimSnapshot.revision) || claimSnapshot.revision < 1) {
    throw new Error("Claimed task failed owner, workstream, revision or live-lease verification.");
  }
  const claimRevision = claimSnapshot.revision;

  const handlerId = task.actionScope === "read-only" ? HANDLER_BY_TITLE.get(task.title) : null;
  if (!handlerId) {
    const released = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: claimRevision,
      event: "release", now: readClock(),
    });
    if (released.status !== "updated") throw new Error("Unsupported task could not be safely released.");
    return Object.freeze({
      status: "not-executable",
      claimed: true,
      executed: false,
      taskId: task.taskId,
      reason: task.actionScope === "draft-change" ? "draft-change-requires-owner-review" : "no-registered-read-only-handler",
    });
  }

  let failureRevision = claimRevision;
  let failureAt = claimNow + 1;
  try {
    const handlerInput = handlerId === "agent.daily-backlog.prepare"
      ? { date: new Date(claimNow).toISOString().slice(0, 10), now: claimNow }
      : {};
    const output = runAahanaTaskHandler({ handlerId, input: handlerInput });
    if (!verifyAahanaTaskHandlerOutput({ handlerId, output })) {
      throw new Error("Task handler output failed its registered verification contract.");
    }
    const checkpointAt = readClock();
    failureAt = checkpointAt + 1;
    if (!Number.isSafeInteger(checkpointAt) || checkpointAt < claimNow ||
        checkpointAt >= lease.expiresAt) {
      throw new Error("Worker lease expired before checkpoint; task recovery is required.");
    }
    const checkpoint = {
      checkpointId: (workerId + ":" + task.taskId + ":" + claimRevision).slice(0, 100),
      summary: "Verified read-only handler " + handlerId,
      evidenceRef: "report://aahana-agent-task/" + task.taskId + "/" + (workerId + ":" + task.taskId + ":" + claimRevision).replaceAll(":", "-"),
    };
    const checkpointed = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: claimRevision,
      event: "checkpoint", checkpoint, now: checkpointAt,
    });
    const checkpointRecord = verifyPersistedTransition(checkpointed, {
      ownerId, taskId: task.taskId, revision: claimRevision + 1,
      state: "checkpointed", now: checkpointAt, checkpointId: checkpoint.checkpointId,
    });
    failureRevision = checkpointRecord.revision;
    const completionAt = readClock();
    if (!Number.isSafeInteger(completionAt) || completionAt < checkpointAt) {
      throw new Error("Worker clock moved backwards after checkpoint.");
    }
    failureAt = completionAt + 1;
    if (completionAt >= lease.expiresAt) {
      throw new Error("Worker lease expired before completion; task recovery is required.");
    }
    const completed = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: checkpointRecord.revision,
      event: "complete", now: completionAt, result: output,
    });
    const completedRecord = verifyPersistedTransition(completed, {
      ownerId, taskId: task.taskId, revision: checkpointRecord.revision + 1,
      state: "completed", now: completionAt, expectedResult: output,
    });
    return Object.freeze({
      status: "completed",
      claimed: true,
      executed: true,
      taskId: task.taskId,
      handlerId,
      output,
      revision: completedRecord.revision,
    });
  } catch (error) {
    if (failureAt < lease.expiresAt) {
      await repository.transition({
        ownerId, taskId: task.taskId, expectedRevision: failureRevision,
        event: "fail", now: failureAt,
      }).catch(() => null);
    }
    throw error;
  }
}
