import {
  AAHANA_ORCHESTRATION_WORKSTREAMS,
  canTransitionOrchestrationTask,
  validateOrchestrationTaskRecord,
} from "./multi-workstream-orchestration-policy.mjs";

function requireId(value, label) {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)) {
    throw new TypeError(label + " must be a stable opaque identifier.");
  }
  return value;
}
function requireTime(value, label) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(label + " must be a non-negative timestamp.");
  return value;
}
function normalizeVersionedRecord(record, ownerId, taskId) {
  if (!record || typeof record !== "object" || Array.isArray(record) ||
      !Number.isSafeInteger(record.revision) || record.revision < 1) {
    throw new TypeError("The orchestration adapter returned an invalid versioned record.");
  }
  const task = validateOrchestrationTaskRecord(record.task);
  if (task.ownerId !== ownerId || task.taskId !== taskId) {
    throw new Error("The orchestration adapter returned a record outside the requested owner scope.");
  }
  return Object.freeze({ revision: record.revision, task });
}
function freezeRecord(task, revision) {
  return Object.freeze({ revision, task: validateOrchestrationTaskRecord(task) });
}
function sameTaskSnapshot(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Owner-scoped repository facade over an atomic persistence adapter.
 *
 * Adapter contract:
 * - insertIfAbsent: unique on ownerId + idempotencyKey; append task.enqueued only on insert.
 * - getOwned: owner-filtered task read.
 * - claimNextAtomic: one transaction selects and claims one eligible task,
 *   checks retry budget and active lease, increments attempt, writes a lease, and appends task.claimed.
 * - recoverExpiredLeases: atomically fences expired claimed or checkpointed workers, recovers/requeues eligible tasks, and appends task.lease_expired.
 * - claimNextAtomic must never reclaim a checkpointed record that still carries an unexpired lease.
 * - compareAndSwap: atomic owner-scoped revision check, current unexpired claim-token fencing (when supplied), replacement and immutable audit-event append.
 * - verifyOwnerDecision: server-side check that the authenticated approver is the task owner.
 *
 * No database implementation or in-memory production fallback is supplied.
 */
export function createOrchestrationTaskRepository(adapter) {
  for (const method of ["insertIfAbsent", "getOwned", "claimNextAtomic", "recoverExpiredLeases", "compareAndSwap", "verifyOwnerDecision"]) {
    if (typeof adapter?.[method] !== "function") {
      throw new TypeError("Orchestration persistence adapter must implement " + method + "().");
    }
  }

  return Object.freeze({
    async enqueue(input) {
      const task = validateOrchestrationTaskRecord(input);
      if (task.state !== "queued" || task.lease) throw new TypeError("Only unclaimed queued tasks can be enqueued.");
      const result = await adapter.insertIfAbsent({
        ownerId: task.ownerId,
        idempotencyKey: task.idempotencyKey,
        task,
        revision: 1,
        auditEvent: Object.freeze({
          event: "task.enqueued",
          ownerId: task.ownerId,
          taskId: task.taskId,
          actorId: task.ownerId,
          actorType: "owner",
          fromState: null,
          toState: "queued",
          occurredAt: task.createdAt,
          revision: 1,
        }),
      });
      if (!result || typeof result.inserted !== "boolean") {
        throw new TypeError("The orchestration adapter returned an invalid insert result.");
      }
      const record = normalizeVersionedRecord(result.record, task.ownerId, result.record?.task?.taskId);
      if (record.task.idempotencyKey !== task.idempotencyKey) {
        throw new Error("The orchestration adapter returned a different idempotency key.");
      }
      if (result.inserted && record.task.taskId !== task.taskId) {
        throw new Error("The orchestration adapter inserted a different task identity.");
      }
      return Object.freeze({ inserted: result.inserted, record });
    },

    async getOwned(ownerInput, taskInput) {
      const ownerId = requireId(ownerInput, "Owner id");
      const taskId = requireId(taskInput, "Task id");
      const record = await adapter.getOwned(ownerId, taskId);
      return record === null ? null : normalizeVersionedRecord(record, ownerId, taskId);
    },

    async listOwned(ownerInput, limit = 50) {
      const ownerId = requireId(ownerInput, "Owner id");
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("Task list limit must be between 1 and 100.");
      }
      if (typeof adapter.listOwned !== "function") {
        throw new Error("Orchestration adapter does not support owner-scoped task listing.");
      }
      const records = await adapter.listOwned(ownerId, limit);
      if (!Array.isArray(records) || records.length > limit) {
        throw new TypeError("The orchestration adapter returned an invalid task list.");
      }
      return Object.freeze(records.map((record) =>
        normalizeVersionedRecord(record, ownerId, record?.task?.taskId)
      ));
    },

    async recoverExpiredLeases({ ownerId: ownerInput, now, limit = 20 } = {}) {
      const ownerId = requireId(ownerInput, "Owner id");
      requireTime(now, "Lease recovery time");
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RangeError("Recovery limit must be between 1 and 100.");
      const recovered = await adapter.recoverExpiredLeases({
        ownerId, now, limit,
        auditEvent: Object.freeze({
          event: "task.lease_expired",
          actorId: "orchestration-system",
          actorType: "system",
          occurredAt: now,
        }),
      });
      if (!Array.isArray(recovered) || recovered.length > limit) {
        throw new TypeError("The orchestration adapter returned an invalid lease recovery result.");
      }
      return Object.freeze(recovered.map((record) => {
        const normalized = normalizeVersionedRecord(record, ownerId, record?.task?.taskId);
        if (!["queued", "checkpointed", "failed"].includes(normalized.task.state) ||
            normalized.task.lease !== null || normalized.task.updatedAt !== now) {
          throw new Error("Lease recovery adapter returned an invalid recovered task.");
        }
        return normalized;
      }));
    },

    async claimNext({ ownerId: ownerInput, workerId: workerInput, workstream, now, leaseExpiresAt } = {}) {
      const ownerId = requireId(ownerInput, "Owner id");
      const workerId = requireId(workerInput, "Worker id");
      if (!AAHANA_ORCHESTRATION_WORKSTREAMS.includes(workstream)) throw new Error("Workstream is outside the approved Aahana scope.");
      requireTime(now, "Claim time");
      requireTime(leaseExpiresAt, "Lease expiry");
      if (leaseExpiresAt <= now) throw new RangeError("Lease expiry must be after claim time.");
      const result = await adapter.claimNextAtomic({
        ownerId, workerId, workstream, now, leaseExpiresAt,
        auditEvent: Object.freeze({
          event: "task.claimed",
          actorId: workerId,
          actorType: "worker",
          occurredAt: now,
          leaseExpiresAt,
        }),
      });
      if (result === null) return null;
      const record = normalizeVersionedRecord(result, ownerId, result?.task?.taskId);
      if (record.task.state !== "claimed" || record.task.updatedAt !== now ||
          record.task.lease?.workerId !== workerId || record.task.lease?.expiresAt !== leaseExpiresAt ||
          record.task.workstream !== workstream) {
        throw new Error("The atomic claim adapter returned a task that violates the claim contract.");
      }
      return record;
    },

    async transition({
      ownerId: ownerInput, taskId: taskInput, expectedRevision, event, now,
      claimToken = null, checkpoint = null, ownerDecision = null, result: taskResult = null,
    } = {}) {
      const ownerId = requireId(ownerInput, "Owner id");
      const taskId = requireId(taskInput, "Task id");
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) {
        throw new RangeError("Expected revision must be a positive safe integer.");
      }
      requireTime(now, "Transition time");
      const currentRaw = await adapter.getOwned(ownerId, taskId);
      if (currentRaw === null) return Object.freeze({ status: "not_found", record: null });
      const current = normalizeVersionedRecord(currentRaw, ownerId, taskId);
      if (current.revision !== expectedRevision) return Object.freeze({ status: "conflict", record: current });
      const workerOwnedEvents = new Set(["checkpoint", "request-owner-review", "complete", "fail", "release"]);
      const leaseBoundWorkerTransition = workerOwnedEvents.has(event) && current.task.state === "claimed";
      if (leaseBoundWorkerTransition) {
        if (typeof claimToken !== "string" || claimToken.length < 16 || claimToken.length > 256 ||
            !current.task.lease || current.task.lease.claimToken !== claimToken ||
            current.task.lease.expiresAt <= now) {
          throw new Error("Worker transition requires the current unexpired claim token.");
        }
      } else if (claimToken !== null) {
        throw new Error("Claim tokens are accepted only for lease-bound worker transitions.");
      }

      const ownerApproved = current.task.ownerApproval?.approved === true;
      const decisionRequired = event === "approve" || event === "reject";
      let decision = false;
      if (decisionRequired) {
        if (!ownerDecision || typeof ownerDecision !== "object" || Array.isArray(ownerDecision)) {
          throw new TypeError("Verified owner decision evidence is required.");
        }
        const approverId = requireId(ownerDecision.approverId, "Approver id");
        decision = await adapter.verifyOwnerDecision({ ownerId, approverId }) === true;
      }
      const allowed = canTransitionOrchestrationTask({
        state: current.task.state,
        actionScope: current.task.actionScope,
        event,
        ownerApproved,
        ownerDecisionVerified: decision,
      });
      if (!allowed.allowed) throw new Error("Orchestration transition denied: " + allowed.reason + ".");

      if (now < current.task.updatedAt) throw new RangeError("Task timestamps cannot move backwards.");
      let next = { ...current.task, updatedAt: now };
      if (event === "checkpoint") {
        if (!checkpoint || typeof checkpoint !== "object" || Array.isArray(checkpoint)) {
          throw new TypeError("A checkpoint evidence object is required.");
        }
        next.state = "checkpointed";
        next.lease = null;
        next.checkpoints = [...current.task.checkpoints, {
          checkpointId: checkpoint.checkpointId,
          summary: checkpoint.summary,
          evidenceRef: checkpoint.evidenceRef,
          at: now,
        }];
      } else if (event === "request-owner-review") {
        next.state = "awaiting-owner-review";
        next.lease = null;
      } else if (event === "approve" || event === "reject") {
        next.ownerApproval = {
          approved: event === "approve",
          approverId: ownerDecision.approverId,
          evidenceRef: ownerDecision.evidenceRef,
          approvedAt: now,
        };
        if (event === "reject") next.state = "blocked";
      } else if (event === "complete") {
        if (checkpoint !== null && (typeof checkpoint !== "object" || Array.isArray(checkpoint))) {
          throw new TypeError("Completion checkpoint evidence must be an object.");
        }
        if (current.task.checkpoints.length === 0 && checkpoint === null) {
          throw new TypeError("Completion requires verified checkpoint evidence.");
        }
        next.state = "completed";
        next.lease = null;
        if (checkpoint !== null) {
          next.checkpoints = [...current.task.checkpoints, {
            checkpointId: checkpoint.checkpointId,
            summary: checkpoint.summary,
            evidenceRef: checkpoint.evidenceRef,
            at: now,
          }];
        }
        if (taskResult !== null) next.result = taskResult;
      } else if (event === "fail") {
        next.state = "failed";
        next.lease = null;
      } else if (event === "cancel") {
        next.state = "cancelled";
        next.lease = null;
      } else if (event === "release") {
        next.state = current.task.checkpoints.length ? "checkpointed" : "queued";
        next.lease = null;
      } else if (event === "block") {
        next.state = "blocked";
      } else if (event === "queue") {
        next.state = "queued";
        next.lease = null;
      } else {
        throw new Error("This event must be handled by the atomic claim operation or is not supported.");
      }

      if (taskResult !== null && event !== "complete") throw new Error("Task results may only be persisted with completion.");
      if (event === "complete" && taskResult === null) throw new Error("A verified task result is required before completion.");
      if (checkpoint !== null && !["checkpoint", "complete"].includes(event)) throw new Error("Checkpoint evidence may only be persisted with checkpoint or completion.");
      const validatedNext = validateOrchestrationTaskRecord(next);
      if (validatedNext.ownerId !== current.task.ownerId ||
          validatedNext.taskId !== current.task.taskId ||
          validatedNext.idempotencyKey !== current.task.idempotencyKey) {
        throw new Error("A transition cannot change task identity, owner or idempotency key.");
      }
      const nextRecord = freezeRecord(validatedNext, current.revision + 1);
      const auditActorId = decisionRequired
        ? requireId(ownerDecision.approverId, "Approver id")
        : event === "cancel" ? ownerId : current.task.lease?.workerId || ownerId;
      const auditEvent = Object.freeze({
        event: "task." + event,
        ownerId,
        taskId,
        actorId: auditActorId,
        actorType: decisionRequired || event === "cancel" || auditActorId === ownerId ? "owner" : "worker",
        fromState: current.task.state,
        toState: validatedNext.state,
        occurredAt: now,
        revision: nextRecord.revision,
      });
      const compareAndSwapResult = await adapter.compareAndSwap({
        ownerId, taskId, expectedRevision, nextRecord, auditEvent,
        claimToken: leaseBoundWorkerTransition ? claimToken : null,
        now,
      });
      if (!compareAndSwapResult || typeof compareAndSwapResult.updated !== "boolean") {
        throw new TypeError("The orchestration adapter returned an invalid compare-and-swap result.");
      }
      if (!compareAndSwapResult.updated) {
        const latest = await adapter.getOwned(ownerId, taskId);
        return Object.freeze({
          status: "conflict",
          record: latest === null ? null : normalizeVersionedRecord(latest, ownerId, taskId),
        });
      }
      if (!compareAndSwapResult.record) throw new TypeError("The orchestration adapter must return the persisted task snapshot.");
      const persisted = normalizeVersionedRecord(compareAndSwapResult.record, ownerId, taskId);
      if (persisted.revision !== nextRecord.revision || !sameTaskSnapshot(persisted.task, nextRecord.task)) {
        throw new Error("The orchestration adapter did not persist the exact expected revision and task snapshot.");
      }
      return Object.freeze({ status: "updated", record: persisted });
    },
  });
}
