import {
  createDailyAutonomousWorkBatch,
  AAHANA_DAILY_AUTONOMOUS_TASK_TARGET,
} from "./daily-autonomous-work-batch.mjs";
import { getDailyAutonomousBacklogSignals } from "./daily-autonomous-backlog.mjs";

const MAX_TASKS = 50;

function requireOwnerId(value) {
  if (typeof value !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new TypeError("A server-configured owner UUID is required.");
  }
  return value;
}

/**
 * Idempotently persist the canonical 50-task daily backlog.
 *
 * Each enqueue is owner-scoped and idempotent. If a process stops part-way
 * through, the next run safely resumes by receiving the existing records for
 * keys already inserted. This function never claims or executes tasks.
 */
export async function persistDailyAutonomousQueue({
  repository,
  ownerId: ownerInput,
  date,
  now = Date.now(),
} = {}) {
  const ownerId = requireOwnerId(ownerInput);
  if (!repository || typeof repository.enqueue !== "function") {
    throw new TypeError("A persistent owner-scoped orchestration repository is required.");
  }
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new RangeError("now must be a non-negative integer timestamp.");
  }
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      new Date(date + "T00:00:00.000Z").toISOString().slice(0, 10) !== date) {
    throw new TypeError("date must be a valid YYYY-MM-DD calendar date.");
  }

  const signals = getDailyAutonomousBacklogSignals({ date, now });
  const batch = createDailyAutonomousWorkBatch({
    signals,
    now,
    dailyTarget: AAHANA_DAILY_AUTONOMOUS_TASK_TARGET,
  });
  if (batch.tasks.length !== MAX_TASKS) {
    throw new Error("The canonical daily backlog did not produce exactly 50 eligible tasks.");
  }

  let inserted = 0;
  let alreadyPresent = 0;
  const records = [];
  const enqueueProposal = async (proposal) => {
    const task = {
      taskId: proposal.id,
      ownerId,
      workstream: proposal.workstream,
      idempotencyKey: proposal.idempotencyKey,
      title: proposal.title,
      actionScope: proposal.actionScope,
      state: "queued",
      priority: proposal.priority,
      attempt: 0,
      maxAttempts: 3,
      createdAt: now,
      updatedAt: now,
      lease: null,
      checkpoints: [],
      ownerApproval: null,
    };
    const result = await repository.enqueue(task);
    if (!result || typeof result.inserted !== "boolean" || !result.record?.task) {
      throw new TypeError("The orchestration repository returned an invalid enqueue result.");
    }
    if (result.record.task.ownerId !== ownerId ||
        result.record.task.idempotencyKey !== proposal.idempotencyKey ||
        result.record.task.workstream !== proposal.workstream) {
      throw new Error("The persisted task does not match the requested owner, key and workstream.");
    }
    return Object.freeze({
      taskId: result.record.task.taskId,
      idempotencyKey: result.record.task.idempotencyKey,
      state: result.record.task.state,
      inserted: result.inserted,
    });
  };

  // Bounded parallel enqueue keeps the 50-item daily schedule within the
  // serverless request budget while owner-scoped idempotency makes retries safe.
  for (let index = 0; index < batch.tasks.length; index += 5) {
    const chunk = batch.tasks.slice(index, index + 5);
    const results = await Promise.all(chunk.map(enqueueProposal));
    for (const record of results) {
      if (record.inserted) inserted += 1;
      else alreadyPresent += 1;
      records.push(record);
    }
  }

  return Object.freeze({
    status: "persisted",
    date,
    dailyTarget: MAX_TASKS,
    proposed: batch.tasks.length,
    inserted,
    alreadyPresent,
    totalVerified: records.length,
    maxConcurrentWorkers: 1,
    excludedWorkstreams: ["student-mode"],
    executionStarted: false,
    tasks: Object.freeze(records),
  });
}
