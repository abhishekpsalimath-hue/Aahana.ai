import { validateOrchestrationTaskRecord } from "./multi-workstream-orchestration-policy.mjs";
import { AAHANA_WORKSTREAM_IDS, isAahanaWorkstreamActionAllowed } from "./workstream-registry.mjs";

export function createOwnerRequestedTask({ body, ownerId, taskId, now = Date.now() } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new TypeError("A task request object is required.");
  }
  if (typeof ownerId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
    throw new TypeError("An authenticated owner UUID is required.");
  }
  if (typeof taskId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId)) {
    throw new TypeError("A task UUID is required.");
  }
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("Task time must be a non-negative integer.");
  const allowedKeys = new Set(["title", "workstream", "actionScope", "idempotencyKey", "priority"]);
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
    throw new TypeError("The task request contains unsupported fields.");
  }
  if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 160) {
    throw new TypeError("Task title must contain 1 to 160 characters.");
  }
  if (typeof body.workstream !== "string") {
    throw new TypeError("Select an approved Aahana workstream.");
  }
  if (!AAHANA_WORKSTREAM_IDS.includes(body.workstream)) {
    throw new TypeError("Select an approved Aahana workstream.");
  }
  if (body.actionScope !== "read-only" && body.actionScope !== "draft-change") {
    throw new TypeError("Select an approved task action scope.");
  }
  if (!isAahanaWorkstreamActionAllowed(body.workstream, body.actionScope)) {
    throw new TypeError("This action scope is not approved for this workstream.");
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
  });
}
