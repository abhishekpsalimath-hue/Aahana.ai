import { validateOrchestrationTaskRecord } from "./multi-workstream-orchestration-policy.mjs";

function assertPlainDataRecord(value, allowedKeys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("A task request object is required.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("Task request must be a plain data object.");
  }
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowedKeys.has(key)) {
      throw new TypeError("The task request contains unsupported fields.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Task request must not contain accessors or hidden fields.");
    }
  }
}

const WORKSTREAMS = new Set([
  "core-assistant", "creative-intelligence", "autonomous-agent", "flow",
  "shield", "student-mode", "graphicx", "learning-videos", "games",
]);

export function createOwnerRequestedTask({ body, ownerId, taskId, now = Date.now() } = {}) {
  const allowedKeys = new Set(["title", "workstream", "actionScope", "idempotencyKey", "priority"]);
  assertPlainDataRecord(body, allowedKeys);
  if (typeof ownerId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
    throw new TypeError("An authenticated owner UUID is required.");
  }
  if (typeof taskId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId)) {
    throw new TypeError("A task UUID is required.");
  }
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("Task time must be a non-negative integer.");
  if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 160) {
    throw new TypeError("Task title must contain 1 to 160 characters.");
  }
  if (typeof body.workstream !== "string" || !WORKSTREAMS.has(body.workstream)) {
    throw new TypeError("Select an approved Aahana workstream.");
  }
  if (body.actionScope !== "read-only" && body.actionScope !== "draft-change") {
    throw new TypeError("Select an approved task action scope.");
  }
  if (typeof body.idempotencyKey !== "string" || !body.idempotencyKey.trim() || body.idempotencyKey.length > 180) {
    throw new TypeError("An idempotency key of 1 to 180 characters is required.");
  }
  const priority = body.priority === undefined ? 50 : body.priority;
  if (!Number.isInteger(priority) || priority < 0 || priority > 100) {
    throw new RangeError("Task priority must be an integer from 0 to 100.");
  }

  return validateOrchestrationTaskRecord({
    taskId,
    ownerId,
    workstream: body.workstream,
    idempotencyKey: body.idempotencyKey.trim(),
    title: body.title.trim(),
    actionScope: body.actionScope,
    state: "queued",
    priority,
    attempt: 0,
    maxAttempts: 3,
    createdAt: now,
    updatedAt: now,
    lease: null,
    checkpoints: [],
    ownerApproval: null,
    result: null,
  });
}
