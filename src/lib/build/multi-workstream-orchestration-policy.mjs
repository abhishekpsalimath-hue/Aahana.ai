import { AAHANA_WORKSTREAM_IDS, isAahanaWorkstreamActionAllowed } from "./workstream-registry.mjs";

const WORKSTREAMS = AAHANA_WORKSTREAM_IDS;
const WORKSTREAM_SET = new Set(WORKSTREAMS);
const MAX_TASKS = 500;

function boundedText(value, field, max = 500) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(field + " must be non-empty text of at most " + max + " characters.");
  }
  return value.trim();
}
function timestamp(value, field) {
  if (!Number.isFinite(value) || value < 0) throw new TypeError(field + " must be a non-negative timestamp.");
  return value;
}
function boundedEvidenceRef(value, field) {
  const reference = boundedText(value, field, 300);
  const separator = reference.indexOf("://");
  const scheme = separator > 0 ? reference.slice(0, separator) : "";
  const resource = separator > 0 ? reference.slice(separator + 3) : "";
  const allowedSchemes = new Set(["ci", "pr", "commit", "artifact", "test", "report", "approval", "run"]);
  if (!allowedSchemes.has(scheme) || !/^[A-Za-z0-9._~:/-]{1,280}$/.test(resource)) {
    throw new TypeError(field + " must be an opaque evidence reference, not raw content or a URL with query parameters.");
  }
  return reference;
}
const freeze = (value) => Object.freeze(value);

function boundedTaskResult(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Task result must be a JSON object.");
  }
  let serialized;
  try { serialized = JSON.stringify(value); } catch {
    throw new TypeError("Task result must be serializable JSON.");
  }
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") > 64 * 1024) {
    throw new RangeError("Task result exceeded the 64 KB persistence limit.");
  }
  const normalized = JSON.parse(serialized);
  const deepFreeze = (item) => {
    if (item && typeof item === "object" && !Object.isFrozen(item)) {
      Object.values(item).forEach(deepFreeze);
      Object.freeze(item);
    }
    return item;
  };
  return deepFreeze(normalized);
}

/** Pure proposal policy only: no persistence, atomic claims, execution or authorization. */
export function selectParallelWorkstreamCandidates({
  tasks, activeWorkstreams = [], completedIdempotencyKeys = [], openIdempotencyKeys = [],
  completedTaskIds = [], openConflictKeys = [],
  afterWorkstream = null, now = Date.now(), maxWorkstreams = WORKSTREAMS.length,
} = {}) {
  if (!Array.isArray(tasks) || tasks.length > MAX_TASKS) throw new RangeError("tasks must contain at most 500 entries.");
  if (!Array.isArray(activeWorkstreams) || !Array.isArray(completedIdempotencyKeys) || !Array.isArray(openIdempotencyKeys) || !Array.isArray(completedTaskIds) || !Array.isArray(openConflictKeys)) {
    throw new TypeError("Active workstreams and idempotency collections must be arrays.");
  }
  if (!Number.isInteger(maxWorkstreams) || maxWorkstreams < 1 || maxWorkstreams > WORKSTREAMS.length) {
    throw new RangeError(`maxWorkstreams must be between 1 and ${WORKSTREAMS.length}.`);
  }
  timestamp(now, "now");
  if (afterWorkstream !== null && !WORKSTREAM_SET.has(afterWorkstream)) throw new Error("afterWorkstream is not an approved Aahana workstream.");

  const active = new Set(activeWorkstreams);
  for (const item of active) if (!WORKSTREAM_SET.has(item)) throw new Error("Active workstream is outside the approved Aahana scope.");
  const knownKeys = new Set([...completedIdempotencyKeys, ...openIdempotencyKeys].map((key) => boundedText(key, "idempotency key", 180)));
  const completedIds = new Set(completedTaskIds.map((id) => boundedText(id, "completed task id", 100)));
  const reservedConflictKeys = new Set(openConflictKeys.map((key) => boundedText(key, "open conflict key", 180)));
  const seenIds = new Set();
  const seenKeys = new Set();
  const normalized = tasks.map((task) => {
    if (!task || typeof task !== "object" || Array.isArray(task)) throw new TypeError("Every candidate task must be an object.");
    const taskId = boundedText(task.taskId, "taskId", 100);
    const workstream = boundedText(task.workstream, "workstream", 40);
    const idempotencyKey = boundedText(task.idempotencyKey, "idempotencyKey", 180);
    const title = boundedText(task.title, "title", 160);
    if (!WORKSTREAM_SET.has(workstream)) throw new Error("Task workstream is outside the approved Aahana scope.");
    if (task.state !== "queued") throw new Error("Only queued tasks can be proposed for scheduling.");
    if (!Number.isInteger(task.priority) || task.priority < 0 || task.priority > 100) throw new RangeError("Task priority must be an integer from 0 to 100.");
    timestamp(task.createdAt, "createdAt");
    if (task.createdAt > now) throw new RangeError("Task creation time cannot be in the future.");
    const dependsOnInput = task.dependsOn === undefined ? [] : task.dependsOn;
    const conflictKeysInput = task.conflictKeys === undefined ? [] : task.conflictKeys;
    if (!Array.isArray(dependsOnInput) || dependsOnInput.length > 30) throw new RangeError("dependsOn must contain at most 30 task IDs.");
    if (!Array.isArray(conflictKeysInput) || conflictKeysInput.length > 50) throw new RangeError("conflictKeys must contain at most 50 keys.");
    const dependsOn = dependsOnInput.map((id) => boundedText(id, "dependency task id", 100));
    const conflictKeys = conflictKeysInput.map((key) => boundedText(key, "conflict key", 180));
    if (new Set(dependsOn).size !== dependsOn.length) throw new Error("Dependency task IDs must be unique.");
    if (new Set(conflictKeys).size !== conflictKeys.length) throw new Error("Conflict keys must be unique.");
    if (dependsOn.includes(taskId)) throw new Error("A task cannot depend on itself.");
    if (seenIds.has(taskId)) throw new Error("Task IDs must be unique within a scheduling batch.");
    if (seenKeys.has(idempotencyKey)) throw new Error("Idempotency keys must be unique within a scheduling batch.");
    seenIds.add(taskId); seenKeys.add(idempotencyKey);
    return { taskId, workstream, idempotencyKey, title, state: "queued", priority: task.priority, createdAt: task.createdAt, dependsOn: freeze(dependsOn), conflictKeys: freeze(conflictKeys) };
  });

  const eligible = normalized.filter((task) =>
    !active.has(task.workstream) &&
    !knownKeys.has(task.idempotencyKey) &&
    task.dependsOn.every((dependency) => completedIds.has(dependency)) &&
    !task.conflictKeys.some((key) => reservedConflictKeys.has(key))
  );
  const byWorkstream = new Map();
  for (const task of eligible) {
    const candidates = byWorkstream.get(task.workstream) || [];
    candidates.push(task);
    byWorkstream.set(task.workstream, candidates);
  }
  for (const candidates of byWorkstream.values()) {
    candidates.sort((left, right) =>
      right.priority - left.priority ||
      left.createdAt - right.createdAt ||
      left.taskId.localeCompare(right.taskId)
    );
  }
  const startIndex = afterWorkstream === null ? 0 : (WORKSTREAMS.indexOf(afterWorkstream) + 1) % WORKSTREAMS.length;
  const ordered = [...WORKSTREAMS.slice(startIndex), ...WORKSTREAMS.slice(0, startIndex)];
  const selected = [];
  for (const workstream of ordered) {
    const candidates = byWorkstream.get(workstream) || [];
    const candidate = candidates.find((task) => !task.conflictKeys.some((key) => reservedConflictKeys.has(key)));
    if (candidate) {
      selected.push(freeze({ ...candidate, proposedAt: now }));
      for (const key of candidate.conflictKeys) reservedConflictKeys.add(key);
    }
    if (selected.length >= maxWorkstreams) break;
  }
  return freeze({
    selected: freeze(selected),
    selectedWorkstreams: freeze(selected.map((task) => task.workstream)),
    nextAfterWorkstream: selected.length ? selected[selected.length - 1].workstream : afterWorkstream,
    maxParallelWorkstreams: maxWorkstreams,
    reason: selected.length ? "candidates-proposed" : "no-eligible-work",
    executionStarted: false,
    atomicClaimPerformed: false,
  });
}

/** Pure lifecycle guard. Draft changes require explicit owner approval before completion. */
export function canTransitionOrchestrationTask({ state, actionScope, event, ownerApproved = false, ownerDecisionVerified = false, checkpointEvidenceProvided = false } = {}) {
  const scopes = new Set(["read-only", "draft-change"]);
  const transitions = {
    queued: new Set(["claim", "block", "fail", "cancel"]),
    claimed: new Set(["checkpoint", "request-owner-review", "complete", "fail", "release", "cancel"]),
    checkpointed: new Set(["claim", "request-owner-review", "complete", "fail", "release", "cancel"]),
    "awaiting-owner-review": new Set(["approve", "reject", "complete", "fail", "cancel"]),
    blocked: new Set(["queue", "fail", "cancel"]),
    failed: new Set(["queue", "cancel"]),
    completed: new Set(),
    cancelled: new Set(),
  };
  if (!scopes.has(actionScope)) return freeze({ allowed: false, reason: "protected-action-scope" });
  if (!Object.hasOwn(transitions, state) || !transitions[state].has(event)) return freeze({ allowed: false, reason: "invalid-transition" });
  if (event === "complete" && actionScope === "draft-change" && (state !== "awaiting-owner-review" || !ownerApproved)) return freeze({ allowed: false, reason: "owner-approval-required" });
  if (event === "complete" && actionScope === "read-only" && !(state === "checkpointed" || (state === "claimed" && checkpointEvidenceProvided === true))) return freeze({ allowed: false, reason: "verification-checkpoint-required" });
  if (event === "request-owner-review" && state !== "claimed" && state !== "checkpointed") return freeze({ allowed: false, reason: "review-evidence-required" });
  if ((event === "approve" || event === "reject") && state !== "awaiting-owner-review") return freeze({ allowed: false, reason: "owner-review-not-pending" });
  if ((event === "approve" || event === "reject") && ownerDecisionVerified !== true) return freeze({ allowed: false, reason: "verified-owner-decision-required" });
  return freeze({ allowed: true, reason: "policy-allows-transition" });
}


const TASK_STATES = new Set([
  "queued", "claimed", "checkpointed", "awaiting-owner-review", "blocked", "failed", "completed", "cancelled",
]);

/**
 * Validate and return a minimal orchestration record.
 * This intentionally excludes prompts, user content, credentials and arbitrary payloads.
 * It is a data contract only; it does not persist or claim a record.
 */
export function validateOrchestrationTaskRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new TypeError("Task record must be an object.");
  }
  const taskId = boundedText(record.taskId, "taskId", 100);
  const ownerId = boundedText(record.ownerId, "ownerId", 100);
  const workstream = boundedText(record.workstream, "workstream", 40);
  const idempotencyKey = boundedText(record.idempotencyKey, "idempotencyKey", 180);
  const title = boundedText(record.title, "title", 160);
  const actionScope = boundedText(record.actionScope, "actionScope", 30);
  if (!WORKSTREAM_SET.has(workstream)) throw new Error("Task workstream is outside the approved Aahana scope.");
  if (actionScope !== "read-only" && actionScope !== "draft-change") throw new Error("Task action scope is protected.");
  if (!isAahanaWorkstreamActionAllowed(workstream, actionScope)) throw new Error("Task action scope is not approved for this workstream.");
  if (!TASK_STATES.has(record.state)) throw new Error("Task state is not recognised.");
  if (!Number.isInteger(record.priority) || record.priority < 0 || record.priority > 100) throw new RangeError("Task priority must be an integer from 0 to 100.");
  if (!Number.isInteger(record.attempt) || record.attempt < 0 || record.attempt > 20) throw new RangeError("Task attempt must be an integer from 0 to 20.");
  if (!Number.isInteger(record.maxAttempts) || record.maxAttempts < 1 || record.maxAttempts > 20 || record.attempt > record.maxAttempts) {
    throw new RangeError("Task maxAttempts must be 1 to 20 and cannot be below attempt.");
  }
  const createdAt = timestamp(record.createdAt, "createdAt");
  const updatedAt = timestamp(record.updatedAt, "updatedAt");
  if (updatedAt < createdAt) throw new RangeError("updatedAt cannot precede createdAt.");

  let lease = null;
  if (record.lease !== null && record.lease !== undefined) {
    if (!record.lease || typeof record.lease !== "object" || Array.isArray(record.lease)) throw new TypeError("lease must be null or an object.");
    lease = freeze({
      workerId: boundedText(record.lease.workerId, "lease.workerId", 100),
      claimToken: boundedText(record.lease.claimToken, "lease.claimToken", 180),
      expiresAt: timestamp(record.lease.expiresAt, "lease.expiresAt"),
    });
  }
  if (record.state === "claimed" && !lease) throw new Error("Claimed tasks require a lease.");
  if (record.state === "claimed" && record.attempt < 1) throw new Error("Claimed tasks must have at least one attempt.");
  if (lease && lease.expiresAt <= updatedAt) throw new RangeError("A task lease must expire after the latest task update.");
  if (record.state !== "claimed" && lease) throw new Error("Only claimed tasks may hold an active lease.");

  if (!Array.isArray(record.checkpoints) || record.checkpoints.length > 100) throw new RangeError("checkpoints must be an array containing at most 100 entries.");
  const checkpointIds = new Set();
  let previousCheckpointAt = createdAt;
  const checkpoints = record.checkpoints.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("Checkpoint must be an object.");
    const checkpointId = boundedText(item.checkpointId, "checkpointId", 100);
    const summary = boundedText(item.summary, "checkpoint.summary", 300);
    const evidenceRef = boundedEvidenceRef(item.evidenceRef, "checkpoint.evidenceRef");
    const at = timestamp(item.at, "checkpoint.at");
    if (checkpointIds.has(checkpointId)) throw new Error("Checkpoint IDs must be unique.");
    if (at < createdAt || at > updatedAt || at < previousCheckpointAt) throw new RangeError("Checkpoint timestamps must be ordered within task lifetime.");
    previousCheckpointAt = at;
    checkpointIds.add(checkpointId);
    return freeze({ checkpointId, summary, evidenceRef, at });
  });
  if (["checkpointed", "awaiting-owner-review"].includes(record.state) && checkpoints.length === 0) {
    throw new Error("Checkpointed and owner-review tasks require checkpoint evidence.");
  }
  if (record.state === "completed" && checkpoints.length === 0) {
    throw new Error("Completed tasks require checkpoint evidence.");
  }

  let ownerApproval = null;
  if (record.ownerApproval !== null && record.ownerApproval !== undefined) {
    if (!record.ownerApproval || typeof record.ownerApproval !== "object" || Array.isArray(record.ownerApproval)) {
      throw new TypeError("ownerApproval must be null or an object.");
    }
    ownerApproval = freeze({
      approved: record.ownerApproval.approved === true,
      approverId: boundedText(record.ownerApproval.approverId, "ownerApproval.approverId", 100),
      evidenceRef: boundedEvidenceRef(record.ownerApproval.evidenceRef, "ownerApproval.evidenceRef"),
      approvedAt: timestamp(record.ownerApproval.approvedAt, "ownerApproval.approvedAt"),
    });
    if (ownerApproval.approvedAt < createdAt || ownerApproval.approvedAt > updatedAt) throw new RangeError("Owner approval timestamp must fall within task lifetime.");
  }
  if (record.state === "completed" && actionScope === "draft-change" && (!ownerApproval || !ownerApproval.approved)) {
    throw new Error("Completed draft-change tasks require recorded owner approval.");
  }
  const result = record.result === null || record.result === undefined ? null : boundedTaskResult(record.result);
  return freeze({
    taskId, ownerId, workstream, idempotencyKey, title, actionScope, state: record.state,
    priority: record.priority, attempt: record.attempt, maxAttempts: record.maxAttempts,
    createdAt, updatedAt, lease, checkpoints: freeze(checkpoints), ownerApproval, result,
  });
}

export const AAHANA_ORCHESTRATION_WORKSTREAMS = WORKSTREAMS;
