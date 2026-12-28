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
  now = Date.now(),
  leaseDurationMs = 60_000,
  persistEvidence,
} = {}) {
  if (!repository || typeof repository.claimNext !== "function" || typeof repository.transition !== "function") {
    throw new TypeError("A server-side orchestration repository is required.");
  }
  requiredId(ownerId, "Owner id");
  requiredId(workerId, "Worker id");
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("now must be a non-negative integer timestamp.");
  if (!Number.isSafeInteger(leaseDurationMs) || leaseDurationMs < 5_000 || leaseDurationMs > MAX_LEASE_MS) {
    throw new RangeError("Worker lease duration must be between 5 seconds and 5 minutes.");
  }

  const claimed = await repository.claimNext({
    ownerId, workerId, workstream: "autonomous-agent", now,
    leaseExpiresAt: now + leaseDurationMs,
  });
  if (!claimed) return Object.freeze({ status: "idle", claimed: false, executed: false });

  const task = claimed.task;
  if (task.ownerId !== ownerId || task.workstream !== "autonomous-agent" ||
      task.state !== "claimed" || task.lease?.workerId !== workerId) {
    throw new Error("Claimed task failed owner, workstream or lease verification.");
  }

  const handlerId = task.actionScope === "read-only" ? HANDLER_BY_TITLE.get(task.title) : null;
  if (!handlerId) {
    const released = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: claimed.revision,
      event: "release", now: now + 1,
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
  let failureAt = now + 1;
  let evidenceArtifact = null;
  let checkpointPersisted = false;
  let checkpointAttempted = false;
  try {
    const handlerInput = handlerId === "agent.daily-backlog.prepare"
      ? { date: new Date(now).toISOString().slice(0, 10), now }
      : {};
    const output = runAahanaTaskHandler({ handlerId, input: handlerInput });
    if (typeof persistEvidence !== "function") {
      const released = await repository.transition({
        ownerId, taskId: task.taskId, expectedRevision: claimed.revision,
        event: "release", now: now + 1,
      });
      if (released.status !== "updated") throw new Error("Worker proposal release revision conflict.");
      return Object.freeze({
        status: "proposal-ready", claimed: true, executed: true,
        persisted: false, completed: false, taskId: task.taskId,
        handlerId, output, revision: released.record.revision,
      });
    }

    const checkpointId = (workerId + ":" + task.taskId + ":" + claimed.revision).slice(0, 100);
    evidenceArtifact = await persistEvidence({ ownerId, taskId: task.taskId, checkpointId, handlerId, output, now });
    if (!evidenceArtifact || typeof evidenceArtifact.evidenceRef !== "string" ||
        !evidenceArtifact.evidenceRef.startsWith("artifact://")) {
      throw new Error("Worker evidence persistence did not return a trusted artifact reference.");
    }
    checkpointAttempted = true;
    const checkpointed = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: claimed.revision,
      event: "checkpoint", now: now + 1,
      checkpoint: {
        checkpointId,
        summary: "Persisted read-only handler evidence: " + handlerId,
        evidenceRef: evidenceArtifact.evidenceRef,
        at: now + 1,
      },
    });
    if (checkpointed.status !== "updated") {
      checkpointAttempted = false;
      throw new Error("Worker evidence checkpoint revision conflict.");
    }
    checkpointPersisted = true;
    failureRevision = checkpointed.record.revision;
    failureAt = now + 3;
    const completed = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: checkpointed.record.revision,
      event: "complete", now: now + 2,
    });
    if (completed.status !== "updated") throw new Error("Worker completion revision conflict.");
    return Object.freeze({
      status: "completed", claimed: true, executed: true,
      persisted: true, completed: true, taskId: task.taskId,
      handlerId, evidenceRef: evidenceArtifact.evidenceRef,
      output, revision: completed.record.revision,
    });
  } catch (error) {
    if (evidenceArtifact && !checkpointPersisted && !checkpointAttempted && typeof evidenceArtifact.objectPath === "string" &&
        typeof evidenceArtifact.remove === "function") {
      await evidenceArtifact.remove().catch(() => null);
    }
    await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: failureRevision,
      event: "fail", now: failureAt,
    }).catch(() => null);
    throw error;
  }
}
