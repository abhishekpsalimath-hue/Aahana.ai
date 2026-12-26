/**
 * SAARTH workforce worker identity and permission reference policy.
 *
 * Pure policy model only. It does not authenticate actors, persist identities,
 * issue credentials, provision workers, or execute tasks.
 */
import { getCompanyWorkforceRoleTemplate } from "./registry.mjs";
import { getWorkforceRepositoryAllowlist } from "./provider-registry.mjs";

const STATES = new Set(["defined", "registered", "suspended", "revoked"]);
const WRITE_CAPABILITIES = new Set(["repository:write", "provider:invoke", "deployment:write", "secrets:read"]);
const freeze = value => Object.freeze(value);

export function defineWorkerIdentity(input = {}) {
  const { workerId, ownerId, ventureId, repository, roleTemplateId } = input;
  if (![workerId, ownerId, ventureId, repository, roleTemplateId].every(v => typeof v === "string" && v.trim())) {
    return freeze({ ok: false, reason: "identity_fields_required" });
  }
  if (!getWorkforceRepositoryAllowlist().includes(repository)) {
    return freeze({ ok: false, reason: "repository_not_allowlisted" });
  }
  const role = getCompanyWorkforceRoleTemplate(roleTemplateId);
  if (!role) return freeze({ ok: false, reason: "unknown_role_template" });
  const capabilities = input.capabilities ?? [];
  const dataScopes = input.dataScopes ?? [];
  const pathScopes = input.pathScopes ?? [];
  if (![capabilities, dataScopes, pathScopes].every(Array.isArray)) {
    return freeze({ ok: false, reason: "permission_scopes_must_be_arrays" });
  }
  if (capabilities.some(x => !role.capabilities.includes(x)) ||
      dataScopes.some(x => !role.dataScopes.includes(x))) {
    return freeze({ ok: false, reason: "role_permission_escalation" });
  }
  if (pathScopes.length === 0 || pathScopes.some(p => typeof p !== "string" || !p.trim() || p.startsWith("/") || p.split("/").includes(".."))) {
    return freeze({ ok: false, reason: "explicit_safe_path_scopes_required" });
  }
  return freeze({
    ok: true,
    identity: freeze({
      workerId, ownerId, ventureId, repository, roleTemplateId,
      capabilities: freeze([...new Set(capabilities)].sort()),
      dataScopes: freeze([...new Set(dataScopes)].sort()),
      pathScopes: freeze([...new Set(pathScopes)].sort()),
      state: "defined",
      ownerApproved: false,
      createdAt: Number.isFinite(input.createdAt) ? input.createdAt : null,
      registeredAt: null,
      revokedAt: null,
    }),
    provisioned: false,
    authenticated: false,
  });
}

/** Owner approval is an explicit input to this reference transition, not authentication. */
export function transitionWorkerIdentity(identity, { actorId, actorIsOwner = false, nextState, at = Date.now() } = {}) {
  if (!identity || !STATES.has(identity.state)) return freeze({ ok: false, reason: "unknown_identity_state" });
  if (!actorIsOwner || actorId !== identity.ownerId) return freeze({ ok: false, reason: "owner_authorisation_required" });
  const allowed = {
    defined: ["registered", "revoked"],
    registered: ["suspended", "revoked"],
    suspended: ["registered", "revoked"],
    revoked: [],
  };
  if (!allowed[identity.state].includes(nextState)) return freeze({ ok: false, reason: "invalid_identity_transition" });
  const updated = {
    ...identity,
    state: nextState,
    ownerApproved: nextState === "registered",
    registeredAt: nextState === "registered" ? at : identity.registeredAt,
    revokedAt: nextState === "revoked" ? at : identity.revokedAt,
  };
  return freeze({ ok: true, identity: freeze(updated), invalidatesOutstandingLeases: nextState === "suspended" || nextState === "revoked", provisioned: false });
}

/**
 * Evaluates a proposed action. This is deny-by-default and never performs it.
 * Write/provider/deploy/secrets capabilities remain blocked in this reference.
 */
export function authorizeWorkerAction(identity, {
  workerId, ownerId, repository, path, capability, providerReady = false, budgetUsd = 0,
} = {}) {
  if (!identity || identity.workerId !== workerId) return freeze({ allowed: false, reason: "worker_identity_mismatch" });
  if (identity.ownerId !== ownerId) return freeze({ allowed: false, reason: "owner_mismatch" });
  if (identity.state !== "registered" || identity.ownerApproved !== true) return freeze({ allowed: false, reason: "identity_not_active" });
  if (repository !== identity.repository || !getWorkforceRepositoryAllowlist().includes(repository)) {
    return freeze({ allowed: false, reason: "repository_scope_mismatch" });
  }
  if (typeof path !== "string" || !identity.pathScopes.some(scope => path === scope || path.startsWith(scope.endsWith("/") ? scope : scope + "/"))) {
    return freeze({ allowed: false, reason: "path_outside_explicit_scope" });
  }
  if (typeof capability !== "string" || !identity.capabilities.includes(capability)) {
    return freeze({ allowed: false, reason: "capability_not_granted" });
  }
  if (WRITE_CAPABILITIES.has(capability)) return freeze({ allowed: false, reason: "production_write_capability_not_implemented" });
  if (providerReady !== true || !Number.isFinite(budgetUsd) || budgetUsd <= 0) {
    return freeze({ allowed: false, reason: "provider_or_budget_not_ready" });
  }
  return freeze({ allowed: true, reason: "policy_candidate_only", executable: false, requiresRuntimeAuthentication: true, requiresOwnerApproval: true });
}

export function getWorkerIdentityPolicySummary() {
  return freeze({ states: freeze([...STATES]), defaultState: "defined", defaultCapabilities: "none",
    defaultBudgetUsd: 0, productionAuthenticationImplemented: false, durableIdentityStoreImplemented: false,
    workerProvisioningEnabled: false, productionExecutionEnabled: false });
}
