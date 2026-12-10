const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const INPUT_KEYS = new Set(["workflow", "actor", "reviewerGrant", "expectedRevision", "decision", "note", "now"]);
const WORKFLOW_KEYS = new Set(["id", "tenantId", "ownerId", "revision", "submittedRevision", "status"]);
const ACTOR_KEYS = new Set(["userId", "tenantId"]);
const GRANT_KEYS = new Set(["grantId", "tenantId", "reviewerId", "active", "expiresAt", "revokedAt"]);

function readOwnDataRecord(value, allowedKeys) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== "string" || !allowedKeys.has(key))) return null;
    const result = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function validIsoTimestamp(value) {
  const match = typeof value === "string"
    ? /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/.exec(value)
    : null;
  if (!match) return false;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return false;
  const normalized = match[1] + "." + (match[2] ?? "").padEnd(3, "0") + "Z";
  return new Date(parsed).toISOString() === normalized;
}

const validId = (value) => typeof value === "string" && SAFE_ID.test(value);

/**
 * Pure decision policy for an independent Flow reviewer.
 * The caller MUST resolve actor and reviewerGrant from trusted server-side
 * authentication and persistence, then re-check workflow revision and grant
 * inside one database transaction before writing an immutable decision event.
 * This helper does not authenticate, authorize database access or persist.
 */
export function evaluateFlowReviewDecision(input = {}) {
  const values = readOwnDataRecord(input, INPUT_KEYS);
  if (!values || Reflect.ownKeys(values).length !== INPUT_KEYS.size ||
      !validIsoTimestamp(values.now) ||
      !Number.isSafeInteger(values.expectedRevision) || values.expectedRevision < 1 ||
      !["approved", "rejected"].includes(values.decision) ||
      typeof values.note !== "string" || values.note.trim().length < 1 ||
      values.note.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(values.note)) {
    return { authorized: false, reason: "Review decision input is malformed or incomplete.", decision: null };
  }

  const workflow = readOwnDataRecord(values.workflow, WORKFLOW_KEYS);
  const actor = readOwnDataRecord(values.actor, ACTOR_KEYS);
  const grant = readOwnDataRecord(values.reviewerGrant, GRANT_KEYS);
  if (!workflow || !actor || !grant ||
      Reflect.ownKeys(workflow).length !== WORKFLOW_KEYS.size ||
      Reflect.ownKeys(actor).length !== ACTOR_KEYS.size ||
      Reflect.ownKeys(grant).length !== GRANT_KEYS.size) {
    return { authorized: false, reason: "Trusted workflow, actor and reviewer-grant snapshots are required.", decision: null };
  }

  if (!validId(workflow.id) || !validId(workflow.tenantId) || !validId(workflow.ownerId) ||
      !Number.isSafeInteger(workflow.revision) || workflow.revision < 1 ||
      !Number.isSafeInteger(workflow.submittedRevision) || workflow.submittedRevision < 1 ||
      workflow.status !== "pending_approval" ||
      workflow.revision !== values.expectedRevision ||
      workflow.submittedRevision !== workflow.revision) {
    return { authorized: false, reason: "Workflow is not awaiting review at the expected saved revision.", decision: null };
  }

  if (!validId(actor.userId) || !validId(actor.tenantId) ||
      actor.tenantId !== workflow.tenantId) {
    return { authorized: false, reason: "Reviewer identity does not belong to the workflow tenant.", decision: null };
  }
  if (actor.userId === workflow.ownerId) {
    return { authorized: false, reason: "Workflow owners cannot approve or reject their own submissions.", decision: null };
  }

  if (!validId(grant.grantId) || !validId(grant.tenantId) ||
      !validId(grant.reviewerId) || grant.tenantId !== workflow.tenantId ||
      grant.reviewerId !== actor.userId || grant.active !== true ||
      grant.revokedAt !== null || !validIsoTimestamp(grant.expiresAt) ||
      Date.parse(grant.expiresAt) <= Date.parse(values.now)) {
    return { authorized: false, reason: "An active, unexpired reviewer grant for this actor and tenant is required.", decision: null };
  }

  return {
    authorized: true,
    reason: "Independent reviewer policy checks passed; persistence must re-check revision and grant transactionally.",
    decision: Object.freeze({
      workflowId: workflow.id,
      tenantId: workflow.tenantId,
      revision: workflow.revision,
      reviewerId: actor.userId,
      reviewerGrantId: grant.grantId,
      decision: values.decision,
      note: values.note.trim(),
      decidedAt: new Date(values.now).toISOString(),
    }),
  };
}
