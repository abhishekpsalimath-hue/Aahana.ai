import test from "node:test";
import assert from "node:assert/strict";
import { defineWorkerIdentity, transitionWorkerIdentity, authorizeWorkerAction, getWorkerIdentityPolicySummary } from "./worker-identity-policy.mjs";

const input = (overrides = {}) => ({
  workerId: "worker-a", ownerId: "owner-1", ventureId: "aahana-ai",
  repository: "abhishekpsalimath-hue/Aahana.ai", roleTemplateId: "engineering.specialist",
  capabilities: ["tasks:draft"], dataScopes: ["project:assigned"], pathScopes: ["src/lib/company-workforce"], ...overrides,
});
const define = (overrides = {}) => defineWorkerIdentity(input(overrides)).identity;

test("identity starts defined and is never provisioned or authenticated", () => {
  const result = defineWorkerIdentity(input());
  assert.equal(result.ok, true);
  assert.equal(result.identity.state, "defined");
  assert.equal(result.identity.ownerApproved, false);
  assert.equal(result.provisioned, false);
  assert.equal(result.authenticated, false);
});
test("unknown roles and repositories fail closed", () => {
  assert.equal(defineWorkerIdentity(input({ roleTemplateId: "root.admin" })).reason, "unknown_role_template");
  assert.equal(defineWorkerIdentity(input({ repository: "attacker/repo" })).reason, "repository_not_allowlisted");
});
test("permission and data scope escalation are rejected", () => {
  assert.equal(defineWorkerIdentity(input({ capabilities: ["repository:write"] })).reason, "role_permission_escalation");
  assert.equal(defineWorkerIdentity(input({ dataScopes: ["company:internal"] })).reason, "role_permission_escalation");
});
test("unsafe or missing path scopes are rejected", () => {
  assert.equal(defineWorkerIdentity(input({ pathScopes: [] })).reason, "explicit_safe_path_scopes_required");
  assert.equal(defineWorkerIdentity(input({ pathScopes: ["src/../secrets"] })).reason, "explicit_safe_path_scopes_required");
});
test("only the owning authority can register and self/foreign grants are rejected", () => {
  const identity = define();
  assert.equal(transitionWorkerIdentity(identity, { actorId: "worker-a", nextState: "registered" }).reason, "owner_authorisation_required");
  assert.equal(transitionWorkerIdentity(identity, { actorId: "other", actorIsOwner: true, nextState: "registered" }).reason, "owner_authorisation_required");
  const registered = transitionWorkerIdentity(identity, { actorId: "owner-1", actorIsOwner: true, nextState: "registered", at: 10 });
  assert.equal(registered.identity.state, "registered");
});
test("suspended and revoked identities cannot authorize work; revocation is terminal", () => {
  const registered = transitionWorkerIdentity(define(), { actorId: "owner-1", actorIsOwner: true, nextState: "registered" }).identity;
  const suspended = transitionWorkerIdentity(registered, { actorId: "owner-1", actorIsOwner: true, nextState: "suspended" });
  assert.equal(suspended.invalidatesOutstandingLeases, true);
  assert.equal(authorizeWorkerAction(suspended.identity, { workerId: "worker-a", ownerId: "owner-1" }).reason, "identity_not_active");
  const revoked = transitionWorkerIdentity(suspended.identity, { actorId: "owner-1", actorIsOwner: true, nextState: "revoked" });
  assert.equal(revoked.identity.state, "revoked");
  assert.equal(transitionWorkerIdentity(revoked.identity, { actorId: "owner-1", actorIsOwner: true, nextState: "registered" }).reason, "invalid_identity_transition");
});
test("cross-owner, cross-repository, out-of-path and ungranted actions fail closed", () => {
  const registered = transitionWorkerIdentity(define(), { actorId: "owner-1", actorIsOwner: true, nextState: "registered" }).identity;
  const base = { workerId: "worker-a", ownerId: "owner-1", repository: "abhishekpsalimath-hue/Aahana.ai", path: "src/lib/company-workforce/policy.mjs", capability: "tasks:draft", providerReady: true, budgetUsd: 1 };
  assert.equal(authorizeWorkerAction(registered, { ...base, ownerId: "other" }).reason, "owner_mismatch");
  assert.equal(authorizeWorkerAction(registered, { ...base, repository: "abhishekpsalimath-hue/bandi-platform" }).reason, "repository_scope_mismatch");
  assert.equal(authorizeWorkerAction(registered, { ...base, path: "src/app/admin/secrets.mjs" }).reason, "path_outside_explicit_scope");
  assert.equal(authorizeWorkerAction(registered, { ...base, capability: "secrets:read" }).reason, "capability_not_granted");
});
test("zero budget, unconfigured provider and production writes remain blocked", () => {
  const registered = transitionWorkerIdentity(define({ capabilities: ["tasks:draft"] }), { actorId: "owner-1", actorIsOwner: true, nextState: "registered" }).identity;
  const base = { workerId: "worker-a", ownerId: "owner-1", repository: "abhishekpsalimath-hue/Aahana.ai", path: "src/lib/company-workforce/policy.mjs", capability: "tasks:draft" };
  assert.equal(authorizeWorkerAction(registered, { ...base, providerReady: true, budgetUsd: 0 }).reason, "provider_or_budget_not_ready");
  assert.equal(authorizeWorkerAction(registered, { ...base, providerReady: false, budgetUsd: 10 }).reason, "provider_or_budget_not_ready");
  assert.equal(authorizeWorkerAction(registered, { ...base, capability: "repository:write", providerReady: true, budgetUsd: 10 }).reason, "capability_not_granted");
});
test("policy summary does not claim production authentication or execution", () => {
  const summary = getWorkerIdentityPolicySummary();
  assert.equal(summary.productionAuthenticationImplemented, false);
  assert.equal(summary.durableIdentityStoreImplemented, false);
  assert.equal(summary.productionExecutionEnabled, false);
});
