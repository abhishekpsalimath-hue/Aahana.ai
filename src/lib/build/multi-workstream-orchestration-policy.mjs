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

function snapshotDataRecord(value, allowedKeys, field) {
  let prototype;
  let keys;
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(field + " must be an object.");
    prototype = Object.getPrototypeOf(value);
    keys = Reflect.ownKeys(value);
  } catch (error) {
    if (error instanceof TypeError && /must be an object/.test(error.message)) throw error;
    throw new TypeError(field + " could not be safely inspected.");
  }
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError(field + " must be a plain data object.");
  const snapshot = Object.create(null);
  for (const key of keys) {
    if (typeof key !== "string" || !allowedKeys.includes(key)) throw new TypeError(field + " contains unsupported fields (first: " + String(key).slice(0, 80) + ").");
    let descriptor;
    try { descriptor = Object.getOwnPropertyDescriptor(value, key); }
    catch { throw new TypeError(field + " could not be safely inspected."); }
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(field + " must not contain accessors or hidden fields.");
    }
    snapshot[key] = descriptor.value;
  }
  return snapshot;
}

function snapshotDenseArray(value, field, maxLength = 100) {
  let prototype;
  let keys;
  let length;
  try {
    if (!Array.isArray(value)) throw new TypeError(field + " must be an array.");
    prototype = Object.getPrototypeOf(value);
    keys = Reflect.ownKeys(value);
    const descriptor = Object.getOwnPropertyDescriptor(value, "length");
    length = descriptor?.value;
  } catch (error) {
    if (error instanceof TypeError && /must be an array/.test(error.message)) throw error;
    throw new TypeError(field + " could not be safely inspected.");
  }
  if (!Number.isInteger(length) || length < 0 || length > maxLength) {
    throw new RangeError(field + " must contain at most " + maxLength + " entries.");
  }
  if (prototype !== Array.prototype || keys.length !== length + 1 || !keys.includes("length")) {
    throw new TypeError(field + " must be a dense, bounded array.");
  }
  const result = [];
  for (let index = 0; index < length; index += 1) {
    let descriptor;
    try { descriptor = Object.getOwnPropertyDescriptor(value, String(index)); }
    catch { throw new TypeError(field + " could not be safely inspected."); }
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(field + " must contain only dense data entries.");
    }
    result.push(descriptor.value);
  }
  return result;
}

function snapshotJsonData(value, budget = { nodes: 0 }, depth = 0) {
  budget.nodes += 1;
  if (budget.nodes > 5000 || depth > 20) throw new RangeError("Task result exceeded safe JSON complexity limits.");
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.length > 16000) throw new RangeError("Task result contains an oversized string.");
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) {
    return snapshotDenseArray(value, "Task result array", 1000)
      .map((item) => snapshotJsonData(item, budget, depth + 1));
  }
  if (!value || typeof value !== "object") throw new TypeError("Task result must contain only JSON data.");
  let keys;
  let prototype;
  try { prototype = Object.getPrototypeOf(value); keys = Reflect.ownKeys(value); }
  catch { throw new TypeError("Task result could not be safely inspected."); }
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Task result must contain only plain data objects.");
  const copy = Object.create(null);
  for (const key of keys) {
    if (typeof key !== "string" || key.length > 200) throw new TypeError("Task result contains unsupported object keys.");
    let descriptor;
    try { descriptor = Object.getOwnPropertyDescriptor(value, key); }
    catch { throw new TypeError("Task result could not be safely inspected."); }
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Task result must not contain accessors or hidden fields.");
    }
    copy[key] = snapshotJsonData(descriptor.value, budget, depth + 1);
  }
  return copy;
}

function boundedTaskResult(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Task result must be a JSON object.");
  }
  const safeValue = snapshotJsonData(value);
  let serialized;
  try { serialized = JSON.stringify(safeValue); } catch {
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
export function selectParallelWorkstreamCandidates(input = {}) {
  const options = snapshotDataRecord(input, [
    "tasks", "activeWorkstreams", "completedIdempotencyKeys", "openIdempotencyKeys",
    "completedTaskIds", "openConflictKeys", "afterWorkstream", "now", "maxWorkstreams",
  ], "Scheduling input");
  const tasks = snapshotDenseArray(options.tasks, "tasks", MAX_TASKS);
  const activeWorkstreams = snapshotDenseArray(options.activeWorkstreams ?? [], "activeWorkstreams", WORKSTREAMS.length);
  const completedIdempotencyKeys = snapshotDenseArray(options.completedIdempotencyKeys ?? [], "completedIdempotencyKeys", MAX_TASKS);
  const openIdempotencyKeys = snapshotDenseArray(options.openIdempotencyKeys ?? [], "openIdempotencyKeys", MAX_TASKS);
  const completedTaskIds = snapshotDenseArray(options.completedTaskIds ?? [], "completedTaskIds", MAX_TASKS);
  const openConflictKeys = snapshotDenseArray(options.openConflictKeys ?? [], "openConflictKeys", MAX_TASKS);
  const afterWorkstream = options.afterWorkstream ?? null;
  const now = options.now ?? Date.now();
  const maxWorkstreams = options.maxWorkstreams ?? WORKSTREAMS.length;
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
  const normalized = tasks.map((inputTask) => {
    const task = snapshotDataRecord(inputTask, [
      "taskId", "workstream", "idempotencyKey", "title", "state", "priority",
      "createdAt", "dependsOn", "conflictKeys",
    ], "Candidate task");
    const taskId = boundedText(task.taskId, "taskId", 100);
    const workstream = boundedText(task.workstream, "workstream", 40);
    const idempotencyKey = boundedText(task.idempotencyKey, "idempotencyKey", 180);
    const title = boundedText(task.title, "title", 160);
    if (!WORKSTREAM_SET.has(workstream)) throw new Error("Task workstream is outside the approved Aahana scope.");
    if (task.state !== "queued") throw new Error("Only queued tasks can be proposed for scheduling.");
    if (!Number.isInteger(task.priority) || task.priority < 0 || task.priority > 100) throw new RangeError("Task priority must be an integer from 0 to 100.");
    timestamp(task.createdAt, "createdAt");
    if (task.createdAt > now) throw new RangeError("Task creation time cannot be in the future.");
    const dependsOnInput = snapshotDenseArray(task.dependsOn ?? [], "dependsOn", 30);
    const conflictKeysInput = snapshotDenseArray(task.conflictKeys ?? [], "conflictKeys", 50);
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
export function canTransitionOrchestrationTask({ state, actionScope, event, ownerApproved = false, ownerDecisionVerified = false } = {}) {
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
  if (event === "complete" && actionScope === "read-only" && state !== "checkpointed") return freeze({ allowed: false, reason: "verification-checkpoint-required" });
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
export function validateOrchestrationTaskRecord(inputRecord) {
  const record = snapshotDataRecord(inputRecord, [
    "taskId", "ownerId", "workstream", "idempotencyKey", "title", "actionScope", "state",
    "priority", "attempt", "maxAttempts", "createdAt", "updatedAt", "lease", "checkpoints",
    "ownerApproval", "result",
  ], "Task record");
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
    const leaseInput = snapshotDataRecord(record.lease, ["workerId", "claimToken", "expiresAt"], "lease");
    lease = freeze({
      workerId: boundedText(leaseInput.workerId, "lease.workerId", 100),
      claimToken: boundedText(leaseInput.claimToken, "lease.claimToken", 180),
      expiresAt: timestamp(leaseInput.expiresAt, "lease.expiresAt"),
    });
  }
  if (record.state === "claimed" && !lease) throw new Error("Claimed tasks require a lease.");
  if (record.state === "claimed" && record.attempt < 1) throw new Error("Claimed tasks must have at least one attempt.");
  if (lease && lease.expiresAt <= updatedAt) throw new RangeError("A task lease must expire after the latest task update.");
  if (! ["claimed", "checkpointed"].includes(record.state) && lease) throw new Error("Only claimed or actively checkpointed tasks may hold an active lease.");

  const checkpointInputs = snapshotDenseArray(record.checkpoints, "checkpoints", 100);
  const checkpointIds = new Set();
  let previousCheckpointAt = createdAt;
  const checkpoints = checkpointInputs.map((input) => {
    const item = snapshotDataRecord(input, ["checkpointId", "summary", "evidenceRef", "at"], "checkpoint");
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
    const approvalInput = snapshotDataRecord(record.ownerApproval, ["approved", "approverId", "evidenceRef", "approvedAt"], "ownerApproval");
    ownerApproval = freeze({
      approved: approvalInput.approved === true,
      approverId: boundedText(approvalInput.approverId, "ownerApproval.approverId", 100),
      evidenceRef: boundedEvidenceRef(approvalInput.evidenceRef, "ownerApproval.evidenceRef"),
      approvedAt: timestamp(approvalInput.approvedAt, "ownerApproval.approvedAt"),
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
