import { AAHANA_WORKSTREAM_REGISTRY, getAahanaWorkstream, isAahanaWorkstreamActionAllowed } from "./workstream-registry.mjs";

export const AAHANA_DAILY_AUTONOMOUS_TASK_TARGET = 25;
export const AAHANA_MAX_CONCURRENT_WORKERS = 1;
const MAX_SIGNALS = 100;
const SOURCES = new Set(["health-check", "test-failure", "backlog", "evaluation"]);
const PROTECTED_WORKSTREAMS = new Set(["student-mode"]);

function boundedText(value, name, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(name + " must be non-empty text of at most " + max + " characters.");
  }
  return value.trim();
}

function validateDailySignal(signal) {
  if (!signal || typeof signal !== "object" || Array.isArray(signal)) {
    throw new TypeError("Each daily work signal must be an object.");
  }
  const id = boundedText(signal.id, "signal.id", 120);
  const idempotencyKey = boundedText(signal.idempotencyKey, "signal.idempotencyKey", 180);
  const workstream = boundedText(signal.workstream, "signal.workstream", 40);
  const title = boundedText(signal.title, "signal.title", 160);
  const description = boundedText(signal.description, "signal.description", 1200);
  const actionScope = boundedText(signal.actionScope, "signal.actionScope", 30);
  const entry = getAahanaWorkstream(workstream);
  if (!entry || PROTECTED_WORKSTREAMS.has(workstream)) {
    throw new Error("This workstream is excluded from the daily autonomous batch.");
  }
  if (!isAahanaWorkstreamActionAllowed(workstream, actionScope)) {
    throw new Error("Action scope is not approved for this workstream.");
  }
  if (!SOURCES.has(signal.source)) throw new Error("Signal source is not approved for daily autonomous scheduling.");
  if (!Number.isInteger(signal.priority) || signal.priority < 0 || signal.priority > 100) {
    throw new RangeError("Signal priority must be an integer from 0 to 100.");
  }
  if (!Number.isFinite(signal.createdAt) || signal.createdAt < 0) {
    throw new TypeError("Signal creation time must be a non-negative timestamp.");
  }
  return Object.freeze({
    id, idempotencyKey, workstream, title, description, actionScope,
    source: signal.source, priority: signal.priority, createdAt: signal.createdAt,
  });
}

/**
 * Prepare up to 25 evidence-backed tasks for one daily work cycle.
 *
 * This is a bounded planning policy, not a worker: it does not persist tasks,
 * claim leases, execute code, call providers, write files, approve changes,
 * merge PRs, or deploy. A separate worker remains limited to one active task.
 */
export function createDailyAutonomousWorkBatch({
  signals,
  completedToday = 0,
  openIdempotencyKeys = [],
  completedIdempotencyKeys = [],
  now = Date.now(),
  dailyTarget = AAHANA_DAILY_AUTONOMOUS_TASK_TARGET,
} = {}) {
  if (!Array.isArray(signals) || signals.length > MAX_SIGNALS) {
    throw new RangeError("signals must be an array of at most 100 entries.");
  }
  if (!Array.isArray(openIdempotencyKeys) || !Array.isArray(completedIdempotencyKeys)) {
    throw new TypeError("Idempotency collections must be arrays.");
  }
  if (!Number.isInteger(completedToday) || completedToday < 0 || completedToday > AAHANA_DAILY_AUTONOMOUS_TASK_TARGET) {
    throw new RangeError("completedToday must be between 0 and 25.");
  }
  if (!Number.isInteger(dailyTarget) || dailyTarget < 1 || dailyTarget > AAHANA_DAILY_AUTONOMOUS_TASK_TARGET) {
    throw new RangeError("dailyTarget must be between 1 and 25.");
  }
  if (!Number.isFinite(now) || now < 0) throw new RangeError("now must be a non-negative timestamp.");

  const knownKeys = new Set([...openIdempotencyKeys, ...completedIdempotencyKeys].map((key) =>
    boundedText(key, "idempotency key", 180)));
  const seenIds = new Set();
  const seenKeys = new Set();
  const candidates = signals.map(validateDailySignal).filter((signal) => {
    if (seenIds.has(signal.id) || seenKeys.has(signal.idempotencyKey)) {
      throw new Error("Daily task IDs and idempotency keys must be unique.");
    }
    seenIds.add(signal.id);
    seenKeys.add(signal.idempotencyKey);
    return !knownKeys.has(signal.idempotencyKey) && signal.createdAt <= now;
  }).sort((a, b) =>
    b.priority - a.priority || a.createdAt - b.createdAt || a.id.localeCompare(b.id)
  );

  const remaining = Math.max(0, dailyTarget - completedToday);
  const selected = candidates.slice(0, remaining).map((signal, index) => Object.freeze({
    ...signal,
    sequence: completedToday + index + 1,
    status: "proposed",
    ownerReviewRequired: signal.actionScope === "draft-change",
    executionStarted: false,
  }));

  return Object.freeze({
    dailyTarget,
    completedToday,
    proposedToday: selected.length,
    remainingAfterProposal: Math.max(0, remaining - selected.length),
    tasks: Object.freeze(selected),
    excludedWorkstreams: Object.freeze([...PROTECTED_WORKSTREAMS]),
    maxConcurrentWorkers: AAHANA_MAX_CONCURRENT_WORKERS,
    executionStarted: false,
    persistencePerformed: false,
    reason: selected.length ? "daily-batch-prepared" : remaining === 0 ? "daily-target-reached" : "no-eligible-signals",
  });
}
