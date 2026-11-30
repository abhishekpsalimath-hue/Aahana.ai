const STATES = new Set([
  "queued", "claimed", "planning", "awaiting_approval", "executing",
  "validating", "proposed", "blocked", "failed", "completed", "cancelled",
]);
const ACTIVE = new Set(["claimed", "planning", "executing", "validating"]);
const TERMINAL = new Set(["proposed", "failed", "completed", "cancelled"]);
const APPROVED_WORKSTREAMS = new Set(["core-assistant", "creative-intelligence", "autonomous-agent"]);
const SHA_PATTERN = /^[a-f0-9]{40}$/i;
const TRANSITIONS = Object.freeze({
  queued: new Set(["claimed", "cancelled"]),
  claimed: new Set(["planning", "executing", "queued", "failed", "cancelled"]),
  planning: new Set(["awaiting_approval", "blocked", "failed", "cancelled"]),
  awaiting_approval: new Set(["queued", "blocked", "cancelled"]),
  executing: new Set(["validating", "blocked", "failed", "cancelled"]),
  validating: new Set(["proposed", "blocked", "failed", "cancelled"]),
  proposed: new Set(),
  blocked: new Set(["queued", "cancelled"]),
  failed: new Set(["queued", "cancelled"]),
  completed: new Set(),
  cancelled: new Set(),
});

function requiredText(value, name, max = 200) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(`${name} must be a non-empty string of at most ${max} characters.`);
  }
  return value.trim();
}

function assertTask(task) {
  if (!task || typeof task !== "object" || !STATES.has(task.state)) {
    throw new TypeError("A valid Aahana task is required.");
  }
  if (!APPROVED_WORKSTREAMS.has(task.workstream) || !SHA_PATTERN.test(task.baseSha || "")) {
    throw new TypeError("Task scope or pinned base commit is invalid.");
  }
  if (!Array.isArray(task.history)) throw new TypeError("Task history must be an array.");
  if (!Number.isInteger(task.attempts) || task.attempts < 0 ||
      !Number.isInteger(task.maxAttempts) || task.maxAttempts < 1 || task.maxAttempts > 5 ||
      task.attempts > task.maxAttempts) {
    throw new TypeError("Task attempt counters are invalid.");
  }
  if (ACTIVE.has(task.state) && (!task.lease || !task.lease.owner ||
      !Number.isFinite(task.lease.expiresAt))) {
    throw new TypeError("An active task must have a valid lease.");
  }
  if ((task.approvedAt === null) !== (task.approvedBy === null) ||
      (task.approvedAt !== null && (!Number.isFinite(task.approvedAt) || typeof task.approvedBy !== "string" || !task.approvedBy.trim()))) {
    throw new TypeError("Task approval metadata is invalid.");
  }
}

function cloneValue(value) {
  if (Array.isArray(value)) return value.map(cloneValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, cloneValue(nested)]));
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const nested of Object.values(value)) deepFreeze(nested);
  return Object.freeze(value);
}

function copy(task) {
  return { ...task, lease: task.lease ? { ...task.lease } : null,
    result: task.result ? cloneValue(task.result) : null,
    history: task.history.map((entry) => ({ ...entry })) };
}

export function createSelfBuildTask({
  id, idempotencyKey, workstream, title, description, baseSha,
  maxAttempts = 3, createdAt = Date.now(),
}) {
  const task = {
    id: requiredText(id, "id", 100),
    idempotencyKey: requiredText(idempotencyKey, "idempotencyKey", 160),
    workstream: requiredText(workstream, "workstream", 40),
    title: requiredText(title, "title", 160),
    description: requiredText(description, "description", 3000),
    baseSha: requiredText(baseSha, "baseSha", 64),
    state: "queued",
    attempts: 0,
    maxAttempts,
    lease: null,
    result: null,
    failure: null,
    approvedAt: null,
    approvedBy: null,
    createdAt,
    updatedAt: createdAt,
    history: [{ state: "queued", at: createdAt, reason: "created" }],
  };
  if (!APPROVED_WORKSTREAMS.has(task.workstream)) {
    throw new Error("The task workstream is outside Aahana's approved improvement scope.");
  }
  if (!SHA_PATTERN.test(task.baseSha)) {
    throw new TypeError("baseSha must be a full 40-character commit SHA.");
  }
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
    throw new RangeError("maxAttempts must be between 1 and 5.");
  }
  if (!Number.isFinite(createdAt)) throw new TypeError("createdAt must be a timestamp.");
  return deepFreeze(task);
}

export function claimSelfBuildTask(task, { workerId, now = Date.now(), leaseMs = 60_000 }) {
  assertTask(task);
  const owner = requiredText(workerId, "workerId", 120);
  if (task.state !== "queued") throw new Error("Only queued tasks can be claimed.");
  if (!Number.isFinite(now) || !Number.isInteger(leaseMs) || leaseMs < 1_000 || leaseMs > 300_000) {
    throw new RangeError("A valid clock and 1–300 second lease are required.");
  }
  if (task.attempts >= task.maxAttempts) throw new Error("Task retry budget is exhausted.");
  const next = copy(task);
  next.state = "claimed";
  next.attempts += 1;
  next.failure = null;
  next.lease = { owner, expiresAt: now + leaseMs };
  next.updatedAt = now;
  next.history.push({ state: "claimed", at: now, reason: "claimed", workerId: owner });
  return deepFreeze(next);
}

export function transitionSelfBuildTask(task, {
  to, workerId, now = Date.now(), reason, result = null, failure = null, approvedBy,
}) {
  assertTask(task);
  if (!STATES.has(to) || !TRANSITIONS[task.state].has(to)) {
    throw new Error(`Invalid task transition: ${task.state} -> ${to}.`);
  }
  if (!Number.isFinite(now)) throw new TypeError("A valid transition timestamp is required.");
  if (ACTIVE.has(task.state)) {
    if (task.lease.owner !== workerId) throw new Error("Only the current lease owner may transition an active task.");
    if (task.lease.expiresAt <= now) throw new Error("The task lease has expired.");
  }
  if (to === "executing" && !Number.isFinite(task.approvedAt)) {
    throw new Error("Execution requires explicit owner approval.");
  }
  if (task.state === "awaiting_approval" && to === "queued") {
    if (typeof approvedBy !== "string" || !approvedBy.trim()) {
      throw new Error("Returning an approved task to the queue requires an owner identity.");
    }
  }
  if (task.state === "failed" && to === "queued" && task.attempts >= task.maxAttempts) {
    throw new Error("The task retry budget is exhausted and cannot be re-queued.");
  }
  if (to === "proposed") {
    let artifactUrl;
    try { artifactUrl = new URL(result?.url); } catch {}
    if (!artifactUrl || artifactUrl.protocol !== "https:" ||
        artifactUrl.hostname !== "github.com" || !/^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/\d+\/?$/.test(artifactUrl.pathname)) {
      throw new Error("A proposed task must include a valid HTTPS GitHub pull-request URL.");
    }
  }
  if (to === "failed" && !failure) throw new Error("A failed task must include a failure reason.");
  const next = copy(task);
  next.state = to;
  next.updatedAt = now;
  if (task.state === "awaiting_approval" && to === "queued") {
    next.approvedAt = now;
    next.approvedBy = requiredText(approvedBy, "approvedBy", 160);
  } else if ((task.state === "blocked" || task.state === "failed") && to === "queued") {
    // A changed/retried task must be reviewed again before execution resumes.
    next.approvedAt = null;
    next.approvedBy = null;
    next.failure = null;
  }
  if (to === "proposed") next.result = cloneValue(result);
  if (to === "failed" || to === "blocked") next.failure = requiredText(String(failure || reason || ""), "failure", 500);
  if (!ACTIVE.has(to)) next.lease = null;
  next.history.push({ state: to, at: now, reason: requiredText(reason || to, "reason", 300),
    ...(workerId ? { workerId } : {}),
    ...(task.state === "awaiting_approval" && to === "queued" ? { approvedBy: next.approvedBy } : {}) });
  return deepFreeze(next);
}

export function recoverExpiredSelfBuildTask(task, { now = Date.now() } = {}) {
  assertTask(task);
  if (!Number.isFinite(now)) throw new TypeError("A valid recovery timestamp is required.");
  if (!ACTIVE.has(task.state) || task.lease.expiresAt > now) {
    throw new Error("Only tasks with an expired active lease can be recovered.");
  }
  const next = copy(task);
  next.lease = null;
  next.updatedAt = now;
  // A crashed worker cannot carry forward an approval to a new worker.
  next.approvedAt = null;
  next.approvedBy = null;
  if (next.attempts >= next.maxAttempts) {
    next.state = "failed";
    next.failure = "Worker lease expired and retry budget was exhausted.";
  } else {
    next.state = "queued";
    next.failure = "Worker lease expired; task returned to the queue.";
  }
  next.history.push({ state: next.state, at: now, reason: "expired_lease_recovery" });
  return deepFreeze(next);
}

export function isTerminalSelfBuildTask(task) {
  assertTask(task);
  return TERMINAL.has(task.state);
}
