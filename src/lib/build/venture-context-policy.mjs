const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;

const CAPABILITY_SCOPE = Object.freeze({
  "assistant.read": "read-only",
  "assistant.respond": "read-only",
  "assistant.research": "read-only",
  "assistant.create-draft": "draft-change",
  "assistant.update-draft": "draft-change",
});

function requiredIdentifier(value, label, pattern = IDENTIFIER) {
  if (typeof value !== "string" || !pattern.test(value)) {
    throw new TypeError(label + " must be a valid server-derived identifier.");
  }
  return value;
}

/**
 * Construct context only from trusted server-side identity and routing data.
 * Never pass raw browser request fields directly to this function.
 */
export function createVentureContext({
  ventureId,
  workspaceId,
  ownerId,
  actorId,
  requestId,
} = {}) {
  return Object.freeze({
    ventureId: requiredIdentifier(ventureId, "ventureId"),
    workspaceId: requiredIdentifier(workspaceId, "workspaceId"),
    ownerId: requiredIdentifier(ownerId, "ownerId"),
    actorId: requiredIdentifier(actorId, "actorId"),
    requestId: requiredIdentifier(requestId, "requestId", REQUEST_ID),
  });
}

/**
 * Fail-closed capability check. Cross-venture/workspace access requires a
 * separately verified, narrowly scoped approval; a request-body assertion
 * is not an approval. This pure policy does not verify signatures or sessions.
 */
export function authorizeVentureCapability({
  context,
  target,
  capability,
  actionScope,
  verifiedApproval = null,
  now = Date.now(),
} = {}) {
  if (!context || !target || typeof context !== "object" || typeof target !== "object") {
    return Object.freeze({ allowed: false, reason: "missing-context" });
  }
  if (!Object.values(CAPABILITY_SCOPE).includes(CAPABILITY_SCOPE[capability])) {
    return Object.freeze({ allowed: false, reason: "unknown-capability" });
  }
  if (CAPABILITY_SCOPE[capability] !== actionScope) {
    return Object.freeze({ allowed: false, reason: "capability-scope-mismatch" });
  }
  if (!Number.isSafeInteger(now) || now < 0) {
    return Object.freeze({ allowed: false, reason: "invalid-clock" });
  }

  const sameOwner = context.ownerId === target.ownerId;
  const sameVenture = context.ventureId === target.ventureId;
  const sameWorkspace = context.workspaceId === target.workspaceId;
  const sameTenant = sameOwner && sameVenture && sameWorkspace;
  if (sameTenant && actionScope === "read-only") {
    return Object.freeze({ allowed: true, reason: "same-tenant" });
  }

  if (!verifiedApproval || typeof verifiedApproval !== "object") {
    return Object.freeze({
      allowed: false,
      reason: sameTenant ? "owner-approval-required" : "cross-tenant-approval-required",
    });
  }
  const approvalMatches =
    verifiedApproval.verified === true &&
    verifiedApproval.approverId === context.ownerId &&
    verifiedApproval.sourceVentureId === context.ventureId &&
    verifiedApproval.targetVentureId === target.ventureId &&
    verifiedApproval.targetWorkspaceId === target.workspaceId &&
    verifiedApproval.targetOwnerId === target.ownerId &&
    verifiedApproval.capability === capability &&
    verifiedApproval.actionScope === actionScope &&
    typeof verifiedApproval.purpose === "string" &&
    verifiedApproval.purpose.trim().length >= 12 &&
    Number.isSafeInteger(verifiedApproval.expiresAt) &&
    verifiedApproval.expiresAt > now;
  if (!approvalMatches) {
    return Object.freeze({
      allowed: false,
      reason: sameTenant ? "owner-approval-invalid" : "cross-tenant-approval-invalid",
    });
  }
  return Object.freeze({
    allowed: true,
    reason: sameTenant ? "explicitly-approved-same-tenant-write" : "explicitly-approved-cross-tenant",
  });
}

export const AAHANA_VENTURE_CAPABILITY_SCOPES = CAPABILITY_SCOPE;
