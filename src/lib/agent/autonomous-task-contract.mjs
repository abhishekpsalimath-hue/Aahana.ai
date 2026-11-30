/**
 * Policy boundary for autonomous Aahana tasks.
 *
 * This module validates task intent and action permissions only. It does not
 * schedule work, invoke tools, access user data, or execute side effects.
 */

export const AUTONOMOUS_TASK_STATES = Object.freeze([
  "queued",
  "running",
  "awaiting-approval",
  "succeeded",
  "failed",
  "cancelled",
]);

export const AUTONOMOUS_CAPABILITIES = Object.freeze({
  "read-workspace": Object.freeze({ risk: "low", approvalRequired: false }),
  "analyze-user-file": Object.freeze({ risk: "low", approvalRequired: false }),
  "draft-content": Object.freeze({ risk: "low", approvalRequired: false }),
  "prepare-code-change": Object.freeze({ risk: "medium", approvalRequired: false }),
  "run-isolated-tests": Object.freeze({ risk: "medium", approvalRequired: false }),
  "send-external-message": Object.freeze({ risk: "high", approvalRequired: true }),
  "write-external-record": Object.freeze({ risk: "high", approvalRequired: true }),
  "change-account-settings": Object.freeze({ risk: "critical", approvalRequired: true }),
  "change-authentication": Object.freeze({ risk: "critical", approvalRequired: true }),
  "manage-billing": Object.freeze({ risk: "critical", approvalRequired: true }),
  "deploy-production": Object.freeze({ risk: "critical", approvalRequired: true }),
});

const BLOCKED_CAPABILITIES = new Set([
  "read-other-tenant-data",
  "extract-secrets",
  "disable-security-controls",
  "unauthorized-security-scan",
]);

const TRANSITIONS = Object.freeze({
  queued: new Set(["running", "cancelled"]),
  running: new Set(["awaiting-approval", "succeeded", "failed", "cancelled"]),
  "awaiting-approval": new Set(["queued", "cancelled"]),
  failed: new Set(["queued", "cancelled"]),
  succeeded: new Set(),
  cancelled: new Set(),
});

const TASK_KEYS = new Set([
  "id", "tenantId", "ownerId", "title", "description", "capabilities",
  "state", "attempt", "maxAttempts", "createdAt", "approval", "lastRetryKey",
]);

function isPlainRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyOwnDataKeys(value, allowed) {
  if (!isPlainRecord(value)) return false;
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowed.has(key)) return false;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return false;
  }
  return true;
}

function boundedText(value, max) {
  return typeof value === "string" && value.trim().length > 0 &&
    value.length <= max && !/[\u0000-\u001f\u007f]/u.test(value);
}

export function createAutonomousTask(input, { now = new Date().toISOString() } = {}) {
  if (!hasOnlyOwnDataKeys(input, TASK_KEYS)) {
    return { ok: false, errors: ["Task must be a plain object containing only supported own data fields."] };
  }
  const errors = [];
  if (!boundedText(input.id, 80) || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/u.test(input.id)) errors.push("Task ID is invalid.");
  if (!boundedText(input.tenantId, 128)) errors.push("Tenant ID is required.");
  if (!boundedText(input.ownerId, 128)) errors.push("Owner ID is required.");
  if (!boundedText(input.title, 160)) errors.push("Task title must be 1–160 characters.");
  if (!boundedText(input.description, 2000)) errors.push("Task description must be 1–2,000 characters.");
  if (!Array.isArray(input.capabilities) || input.capabilities.length < 1 || input.capabilities.length > 10) {
    errors.push("Choose between 1 and 10 task capabilities.");
  } else {
    const seen = new Set();
    for (const capability of input.capabilities) {
      if (typeof capability !== "string" || seen.has(capability) ||
          !Object.hasOwn(AUTONOMOUS_CAPABILITIES, capability) || BLOCKED_CAPABILITIES.has(capability)) {
        errors.push("Task contains an unsupported or duplicate capability.");
        break;
      }
      seen.add(capability);
    }
  }
  if (input.state !== undefined && input.state !== "queued") errors.push("New tasks must begin in the queued state.");
  if (input.attempt !== undefined && input.attempt !== 0) errors.push("New tasks must begin at attempt zero.");
  if (input.maxAttempts !== undefined && input.maxAttempts !== 3) errors.push("The maximum attempt count is fixed at three.");
  if (input.createdAt !== undefined && input.createdAt !== now) errors.push("Creation time is assigned by the task service.");
  if (input.approval !== undefined && input.approval !== null) errors.push("Approval cannot be supplied when creating a task.");
  if (errors.length) return { ok: false, errors };

  const capabilities = [...input.capabilities];
  const approvalRequired = capabilities.some((name) => AUTONOMOUS_CAPABILITIES[name].approvalRequired);
  const task = {
    id: input.id,
    tenantId: input.tenantId,
    ownerId: input.ownerId,
    title: input.title.trim(),
    description: input.description.trim(),
    capabilities,
    state: "queued",
    attempt: 0,
    maxAttempts: 3,
    createdAt: now,
    lastRetryKey: null,
    approval: approvalRequired ? { required: true, status: "not-requested" } : { required: false, status: "not-required" },
  };
  return { ok: true, task: Object.freeze({ ...task, capabilities: Object.freeze(capabilities), approval: Object.freeze(task.approval) }) };
}

export function authorizeAutonomousCapability({
  capability,
  taskTenantId,
  actorTenantId,
  approvalGranted = false,
  stepUpVerified = false,
} = {}) {
  if (typeof capability !== "string" || BLOCKED_CAPABILITIES.has(capability) ||
      !Object.hasOwn(AUTONOMOUS_CAPABILITIES, capability)) {
    return { allowed: false, reason: "Capability is not permitted." };
  }
  if (!boundedText(taskTenantId, 128) || taskTenantId !== actorTenantId) {
    return { allowed: false, reason: "Tenant boundary check failed." };
  }
  const policy = AUTONOMOUS_CAPABILITIES[capability];
  if (policy.approvalRequired && !approvalGranted) {
    return { allowed: false, approvalRequired: true, reason: "Explicit user approval is required." };
  }
  if (policy.risk === "critical" && !stepUpVerified) {
    return { allowed: false, approvalRequired: true, reason: "Fresh step-up verification is required." };
  }
  return { allowed: true, risk: policy.risk };
}

export function transitionAutonomousTask(task, nextState, {
  approvalGranted = false,
  retryKey = "",
} = {}) {
  if (!isPlainRecord(task) || !AUTONOMOUS_TASK_STATES.includes(task.state) ||
      !AUTONOMOUS_TASK_STATES.includes(nextState)) {
    return { ok: false, error: "Invalid task or state." };
  }
  if (!TRANSITIONS[task.state].has(nextState)) {
    return { ok: false, error: `Transition from ${task.state} to ${nextState} is not allowed.` };
  }
  if (task.state === "awaiting-approval" && nextState === "queued" && approvalGranted !== true) {
    return { ok: false, error: "Approval must be explicitly granted before resuming the task." };
  }
  if (task.state === "failed" && nextState === "queued") {
    if (task.attempt >= task.maxAttempts || typeof retryKey !== "string" || retryKey.length < 8 || retryKey.length > 128 || /[\\u0000-\\u001f\\u007f]/u.test(retryKey)) {
      return { ok: false, error: "Retry limit reached or a valid idempotency key is missing." };
    }
    if (typeof task.lastRetryKey === "string" && task.lastRetryKey === retryKey) {
      return { ok: false, error: "This retry idempotency key has already been used." };
    }
  }
  const attempt = nextState === "running" && task.state === "queued" ? task.attempt + 1 : task.attempt;
  if (attempt > task.maxAttempts) return { ok: false, error: "Task retry limit reached." };
  return {
    ok: true,
    task: Object.freeze({
      ...task,
      state: nextState,
      attempt,
      ...(task.state === "failed" && nextState === "queued" ? { lastRetryKey: retryKey } : {}),
      ...(task.state === "awaiting-approval" && nextState === "queued"
        ? { approval: Object.freeze({ required: true, status: "granted" }) }
        : {}),
    }),
  };
}
