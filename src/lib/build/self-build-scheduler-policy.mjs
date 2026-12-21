import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";

// Draft-changing autonomous work may target every registered stream except
// Student Mode, which remains strictly read-only.
const WORKSTREAMS = new Set(
  AAHANA_WORKSTREAM_REGISTRY
    .filter((entry) => entry.allowedActionScopes.includes("draft-change"))
    .map((entry) => entry.id)
);
const SOURCES = new Set(["health-check", "test-failure", "backlog", "evaluation"]);
const DEFAULT_MIN_INTERVAL_MS = 30 * 60 * 1000;
const MAX_SIGNALS = 100;
const MAX_FUTURE_CLOCK_SKEW_MS = 5 * 60 * 1000;
const MAX_TASKS_PER_CYCLE = 1;

function boundedText(value, name, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(`${name} must be a non-empty string of at most ${max} characters.`);
  }
  return value.trim();
}

function validateSignal(signal) {
  if (!signal || typeof signal !== "object" || Array.isArray(signal)) {
    throw new TypeError("Each autonomous work signal must be an object.");
  }
  const id = boundedText(signal.id, "signal.id", 120);
  const idempotencyKey = boundedText(signal.idempotencyKey, "signal.idempotencyKey", 180);
  const workstream = boundedText(signal.workstream, "signal.workstream", 40);
  const title = boundedText(signal.title, "signal.title", 160);
  const description = boundedText(signal.description, "signal.description", 1200);
  if (!WORKSTREAMS.has(workstream)) throw new Error("Signal workstream is outside the approved autonomous scope.");
  if (!SOURCES.has(signal.source)) throw new Error("Signal source is not approved for autonomous scheduling.");
  if (!Number.isInteger(signal.priority) || signal.priority < 0 || signal.priority > 100) {
    throw new RangeError("Signal priority must be an integer from 0 to 100.");
  }
  if (!Number.isFinite(signal.createdAt) || signal.createdAt < 0) {
    throw new TypeError("Signal creation time must be a non-negative timestamp.");
  }
  return Object.freeze({ id, idempotencyKey, workstream, title, description,
    source: signal.source, priority: signal.priority, createdAt: signal.createdAt });
}

/**
 * Deterministically select at most one safe task for an autonomous cycle.
 * Persistence, atomic claims and worker execution deliberately belong to a
 * separate adapter; this function is a pure policy decision only.
 */
export function selectAutonomousWork({
  signals,
  openIdempotencyKeys = [],
  completedIdempotencyKeys = [],
  activeTaskCount = 0,
  lastCycleAt = null,
  now = Date.now(),
  minIntervalMs = DEFAULT_MIN_INTERVAL_MS,
} = {}) {
  if (!Array.isArray(signals) || signals.length > MAX_SIGNALS) {
    throw new RangeError(`signals must be an array of at most ${MAX_SIGNALS} items.`);
  }
  if (!Array.isArray(openIdempotencyKeys) || !Array.isArray(completedIdempotencyKeys)) {
    throw new TypeError("Task idempotency-key collections must be arrays.");
  }
  if (!Number.isInteger(activeTaskCount) || activeTaskCount < 0 || activeTaskCount > 1) {
    throw new RangeError("Autonomous scheduling permits at most one active task.");
  }
  if (!Number.isFinite(now) || now < 0 ||
      (lastCycleAt !== null && (!Number.isFinite(lastCycleAt) || lastCycleAt < 0)) ||
      !Number.isInteger(minIntervalMs) || minIntervalMs < 60_000 || minIntervalMs > 24 * 60 * 60 * 1000) {
    throw new RangeError("Invalid scheduler clock or cadence.");
  }
  if (lastCycleAt !== null && lastCycleAt > now + MAX_FUTURE_CLOCK_SKEW_MS) {
    throw new RangeError("Last scheduler cycle time is beyond the allowed clock skew.");
  }
  const knownKeys = new Set([...openIdempotencyKeys, ...completedIdempotencyKeys].map((key) =>
    boundedText(key, "idempotency key", 180)));
  if (activeTaskCount > 0) return Object.freeze({ selected: null, reason: "active-task" });
  if (lastCycleAt !== null && now - lastCycleAt < minIntervalMs) {
    return Object.freeze({ selected: null, reason: "cadence-not-due" });
  }

  const candidates = signals.map(validateSignal)
    // Ignore signals whose timestamps are implausibly ahead of this cycle's clock.
    // A single malformed future timestamp must not displace valid backlog work.
    .filter((signal) => signal.createdAt <= now + MAX_FUTURE_CLOCK_SKEW_MS)
    .filter((signal) => !knownKeys.has(signal.idempotencyKey))
    .sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  if (!candidates.length) return Object.freeze({ selected: null, reason: "no-eligible-work" });

  return Object.freeze({
    selected: Object.freeze({
      ...candidates[0],
      scheduledAt: now,
      status: "proposed",
      executionStarted: false,
      persistencePerformed: false,
    }),
    reason: "selected",
    maxTasksPerCycle: MAX_TASKS_PER_CYCLE,
  });
}
