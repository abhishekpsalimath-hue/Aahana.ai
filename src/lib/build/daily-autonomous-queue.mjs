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

  if (typeof repository.getOwned !== "function") {
    throw new TypeError("The persistent repository must support owner-scoped task reads.");
  }
  const signals = getDailyAutonomousBacklogSignals({ date, now });
  const existingRecords = [];
  for (let index = 0; index < signals.length; index += 5) {
    const chunk = signals.slice(index, index + 5);
    const results = await Promise.all(chunk.map((signal) => repository.getOwned(ownerId, signal.id)));
    for (let offset = 0; offset < results.length; offset += 1) {
      const record = results[offset];
      if (!record) continue;
      const signal = chunk[offset];
      if (record.task?.ownerId !== ownerId ||
          record.task?.taskId !== signal.id ||
          record.task?.idempotencyKey !== signal.idempotencyKey ||
          record.task?.workstream !== signal.workstream ||
          record.task?.title !== signal.title) {
        throw new Error("An existing canonical task does not match its stable owner-scoped identity.");
      }
      existingRecords.push(record);
    }
  }

  const terminalStates = new Set(["failed", "completed", "cancelled"]);
  const openIdempotencyKeys = existingRecords
    .filter((record) => !terminalStates.has(record.task.state))
    .map((record) => record.task.idempotencyKey);
  const completedIdempotencyKeys = existingRecords
    .filter((record) => terminalStates.has(record.task.state))
    .map((record) => record.task.idempotencyKey);
  const batch = createDailyAutonomousWorkBatch({
    signals,
    openIdempotencyKeys,
    completedIdempotencyKeys,
    now,
    dailyTarget: AAHANA_DAILY_AUTONOMOUS_TASK_TARGET,
  });

  let inserted = 0;
  let alreadyPresent = existingRecords.length;
  const records = existingRecords.map((record) => Object.freeze({
    taskId: record.task.taskId,
    idempotencyKey: record.task.idempotencyKey,
    state: record.task.state,
    inserted: false,
  }));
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
        result.record.task.taskId !== proposal.id ||
        result.record.task.idempotencyKey !== proposal.idempotencyKey ||
        result.record.task.workstream !== proposal.workstream ||
        result.record.task.title !== proposal.title) {
      throw new Error("The persisted task does not match the requested owner, task and workstream.");
    }
    return Object.freeze({
      taskId: result.record.task.taskId,
      idempotencyKey: result.record.task.idempotencyKey,
      state: result.record.task.state,
      inserted: result.inserted,
    });
  };

  // Bounded parallel enqueue plus stable cross-day task identities prevents
  // a retry or a later daily run from creating duplicate work.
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
    status: inserted > 0 ? "persisted" : alreadyPresent > 0 ? "already-present" : "underfilled",
    date,
    dailyTarget: MAX_TASKS,
    freshTaskTarget: MAX_TASKS,
    proposed: signals.length,
    newlyProposed: batch.tasks.length,
    freshTasks: batch.tasks.length,
    freshTaskUnderfilled: batch.tasks.length < MAX_TASKS,
    inserted,
    alreadyPresent,
    totalVerified: records.length,
    remainingAfterProposal: Math.max(0, MAX_TASKS - records.length),
    maxConcurrentWorkers: 1,
    excludedWorkstreams: ["student-mode"],
    executionStarted: false,
    underfilled: records.length < MAX_TASKS,
    tasks: Object.freeze(records),
  });
}
