import { timingSafeEqual } from "node:crypto";
import { runAahanaTaskHandler } from "./task-handler-registry.mjs";

const MAX_LEASE_MS = 5 * 60 * 1000;
const HANDLER_BY_TITLE = new Map([
  ["Prepare daily backlog proposal", "agent.daily-backlog.prepare"],
  ["List approved autonomous workstreams", "agent.workstream.inventory"],
]);

function requiredId(value, name) {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)) {
    throw new TypeError(name + " must be a stable identifier.");
  }
  return value;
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
  clock = Date.now,
  leaseDurationMs = 60_000,
} = {}) {
  if (!repository || typeof repository.claimNext !== "function" || typeof repository.transition !== "function") {
    throw new TypeError("A server-side orchestration repository is required.");
  }
  requiredId(ownerId, "Owner id");
  requiredId(workerId, "Worker id");
  if (now !== undefined && (!Number.isSafeInteger(now) || now < 0)) throw new RangeError("now must be a non-negative integer timestamp.");
  if (typeof clock !== "function") throw new TypeError("clock must be a function.");
  const claimAt = now === undefined ? clock() : now;
  if (!Number.isSafeInteger(claimAt) || claimAt < 0) throw new RangeError("clock must return a non-negative integer timestamp.");
  let deterministicTick = 0;
  const readTime = () => {
    const value = now === undefined ? clock() : now + (++deterministicTick);
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("clock must return a non-negative integer timestamp.");
    return value;
  };
  if (!Number.isSafeInteger(leaseDurationMs) || leaseDurationMs < 5_000 || leaseDurationMs > MAX_LEASE_MS) {
    throw new RangeError("Worker lease duration must be between 5 seconds and 5 minutes.");
  }

  const claimed = await repository.claimNext({
    ownerId, workerId, workstream: "autonomous-agent", now: claimAt,
    leaseExpiresAt: claimAt + leaseDurationMs,
  });
  if (!claimed) return Object.freeze({ status: "idle", claimed: false, executed: false });

  const task = claimed.task;
  if (task.ownerId !== ownerId || task.workstream !== "autonomous-agent" ||
      task.state !== "claimed" || task.lease?.workerId !== workerId ||
      typeof task.lease?.claimToken !== "string" || !task.lease.claimToken ||
      !Number.isSafeInteger(task.lease.expiresAt) || task.lease.expiresAt <= claimAt) {
    throw new Error("Claimed task failed owner, workstream or active lease verification.");
  }

  const handlerId = task.actionScope === "read-only" ? HANDLER_BY_TITLE.get(task.title) : null;
  if (!handlerId) {
    const released = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: claimed.revision,
      event: "release", now: readTime(),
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

  let failureRevision = claimed.revision;
  let failureAt = claimAt;
  let leaseExpired = false;
  try {
    const handlerInput = handlerId === "agent.daily-backlog.prepare"
      ? { date: new Date(claimAt).toISOString().slice(0, 10), now: claimAt }
      : {};
    const output = runAahanaTaskHandler({ handlerId, input: handlerInput });
    const checkpoint = {
      checkpointId: (workerId + ":" + task.taskId + ":" + claimed.revision).slice(0, 100),
      summary: "Verified read-only handler " + handlerId,
      evidenceRef: "test://aahana/worker/" + handlerId.replaceAll(".", "/"),
    };
    const checkpointAt = readTime();
    if (checkpointAt >= task.lease.expiresAt) {
      leaseExpired = true;
      failureAt = checkpointAt;
      throw new Error("Worker lease expired before checkpoint; task left for lease recovery.");
    }
    const checkpointed = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: claimed.revision,
      event: "checkpoint", checkpoint, now: checkpointAt,
    });
    if (checkpointed.status !== "updated") throw new Error("Worker checkpoint revision conflict.");
    failureRevision = checkpointed.record.revision;
    const completedAt = readTime();
    failureAt = completedAt;
    const completed = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: checkpointed.record.revision,
      event: "complete", now: completedAt,
    });
    if (completed.status !== "updated") throw new Error("Worker completion revision conflict.");
    return Object.freeze({
      status: "completed",
      claimed: true,
      executed: true,
      taskId: task.taskId,
      handlerId,
      output,
      revision: completed.record.revision,
    });
  } catch (error) {
    if (!leaseExpired) {
      failureAt = readTime();
      if (failureAt < task.lease.expiresAt) {
        await repository.transition({
          ownerId, taskId: task.taskId, expectedRevision: failureRevision,
          event: "fail", now: failureAt,
        }).catch(() => null);
      }
    }
    throw error;
  }
}
