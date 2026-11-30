const WORKSTREAMS = Object.freeze([
  "core-assistant", "build-intelligence", "creative-intelligence",
  "voice-experience", "student-mode", "shared-platform", "autonomous-agent",
]);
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
const freeze = (value) => Object.freeze(value);

/** Pure proposal policy only: no persistence, atomic claims, execution or authorization. */
export function selectParallelWorkstreamCandidates({
  tasks, activeWorkstreams = [], completedIdempotencyKeys = [], openIdempotencyKeys = [],
  afterWorkstream = null, now = Date.now(), maxWorkstreams = WORKSTREAMS.length,
} = {}) {
  if (!Array.isArray(tasks) || tasks.length > MAX_TASKS) throw new RangeError("tasks must contain at most 500 entries.");
  if (!Array.isArray(activeWorkstreams) || !Array.isArray(completedIdempotencyKeys) || !Array.isArray(openIdempotencyKeys)) {
    throw new TypeError("Active workstreams and idempotency collections must be arrays.");
  }
  if (!Number.isInteger(maxWorkstreams) || maxWorkstreams < 1 || maxWorkstreams > WORKSTREAMS.length) {
    throw new RangeError("maxWorkstreams must be between 1 and 7.");
  }
  timestamp(now, "now");
  if (afterWorkstream !== null && !WORKSTREAM_SET.has(afterWorkstream)) throw new Error("afterWorkstream is not an approved Aahana workstream.");

  const active = new Set(activeWorkstreams);
  for (const item of active) if (!WORKSTREAM_SET.has(item)) throw new Error("Active workstream is outside the approved Aahana scope.");
  const knownKeys = new Set([...completedIdempotencyKeys, ...openIdempotencyKeys].map((key) => boundedText(key, "idempotency key", 180)));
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
    if (seenIds.has(taskId)) throw new Error("Task IDs must be unique within a scheduling batch.");
    if (seenKeys.has(idempotencyKey)) throw new Error("Idempotency keys must be unique within a scheduling batch.");
    seenIds.add(taskId); seenKeys.add(idempotencyKey);
    return { taskId, workstream, idempotencyKey, title, state: "queued", priority: task.priority, createdAt: task.createdAt };
  });

  const eligible = normalized.filter((task) => !active.has(task.workstream) && !knownKeys.has(task.idempotencyKey));
  const byWorkstream = new Map();
  for (const task of eligible) {
    const current = byWorkstream.get(task.workstream);
    if (!current || task.priority > current.priority ||
      (task.priority === current.priority && task.createdAt < current.createdAt) ||
      (task.priority === current.priority && task.createdAt === current.createdAt && task.taskId.localeCompare(current.taskId) < 0)) {
      byWorkstream.set(task.workstream, task);
    }
  }
  const startIndex = afterWorkstream === null ? 0 : (WORKSTREAMS.indexOf(afterWorkstream) + 1) % WORKSTREAMS.length;
  const ordered = [...WORKSTREAMS.slice(startIndex), ...WORKSTREAMS.slice(0, startIndex)];
  const selected = [];
  for (const workstream of ordered) {
    const candidate = byWorkstream.get(workstream);
    if (candidate) selected.push(freeze({ ...candidate, proposedAt: now }));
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
export function canTransitionOrchestrationTask({ state, actionScope, event, ownerApproved = false } = {}) {
  const scopes = new Set(["read-only", "draft-change"]);
  const transitions = {
    queued: new Set(["claim", "block", "fail"]),
    claimed: new Set(["checkpoint", "request-owner-review", "complete", "fail", "release"]),
    checkpointed: new Set(["claim", "request-owner-review", "complete", "fail", "release"]),
    "awaiting-owner-review": new Set(["approve", "reject", "complete", "fail"]),
    blocked: new Set(["queue", "fail"]),
    failed: new Set(["queue"]),
    completed: new Set(),
  };
  if (!scopes.has(actionScope)) return freeze({ allowed: false, reason: "protected-action-scope" });
  if (!Object.hasOwn(transitions, state) || !transitions[state].has(event)) return freeze({ allowed: false, reason: "invalid-transition" });
  if (event === "complete" && actionScope === "draft-change" && (state !== "awaiting-owner-review" || !ownerApproved)) return freeze({ allowed: false, reason: "owner-approval-required" });
  if (event === "complete" && actionScope === "read-only" && state !== "checkpointed" && state !== "claimed") return freeze({ allowed: false, reason: "verification-checkpoint-required" });
  if (event === "request-owner-review" && state !== "claimed" && state !== "checkpointed") return freeze({ allowed: false, reason: "review-evidence-required" });
  if (event === "approve" && state !== "awaiting-owner-review") return freeze({ allowed: false, reason: "owner-review-not-pending" });
  return freeze({ allowed: true, reason: "policy-allows-transition" });
}

export const AAHANA_ORCHESTRATION_WORKSTREAMS = WORKSTREAMS;
