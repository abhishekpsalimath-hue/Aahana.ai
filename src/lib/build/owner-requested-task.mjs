import { validateOrchestrationTaskRecord } from "./multi-workstream-orchestration-policy.mjs";

const WORKSTREAMS = new Set([
  "core-assistant", "creative-intelligence", "autonomous-agent", "flow",
  "shield", "student-mode", "graphicx", "learning-videos", "games",
]);
const REQUEST_KEYS = new Set(["title", "workstream", "actionScope", "idempotencyKey", "priority"]);

function readTaskRequest(value) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("A task request object is required.");
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("The task request must be a plain data object.");
    }
    const snapshot = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !REQUEST_KEYS.has(key)) {
        throw new TypeError("The task request contains unsupported fields.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("The task request must contain only enumerable data properties.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof TypeError) throw error;
    throw new TypeError("The task request could not be safely inspected.");
  }
}

export function createOwnerRequestedTask({ body, ownerId, taskId, now = Date.now() } = {}) {
  const request = readTaskRequest(body);
  if (typeof ownerId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
    throw new TypeError("An authenticated owner UUID is required.");
  }
  if (typeof taskId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId)) {
    throw new TypeError("A task UUID is required.");
  }
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("Task time must be a non-negative integer.");
  if (typeof request.title !== "string" || !request.title.trim() || request.title.trim().length > 160) {
    throw new TypeError("Task title must contain 1 to 160 characters.");
  }
  if (typeof request.workstream !== "string" || !WORKSTREAMS.has(request.workstream)) {
    throw new TypeError("Select an approved Aahana workstream.");
  }
  if (request.actionScope !== "read-only" && request.actionScope !== "draft-change") {
    throw new TypeError("Select an approved task action scope.");
  }
  if (typeof request.idempotencyKey !== "string" || !request.idempotencyKey.trim() || request.idempotencyKey.length > 180) {
    throw new TypeError("An idempotency key of 1 to 180 characters is required.");
  }
  const priority = request.priority === undefined ? 50 : request.priority;
  if (!Number.isInteger(priority) || priority < 0 || priority > 100) {
    throw new RangeError("Task priority must be an integer from 0 to 100.");
  }

  return validateOrchestrationTaskRecord({
    taskId,
    ownerId,
    workstream: request.workstream,
    idempotencyKey: request.idempotencyKey.trim(),
    title: request.title.trim(),
    actionScope: request.actionScope,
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
