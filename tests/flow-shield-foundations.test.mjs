import { validateWorkspaceMembership } from "../src/lib/security/workspace-membership-contract.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createFlowRun, transitionFlowRun, canRetryFlowStep } from "../src/lib/flow/flow-engine-contract.mjs";
import { validateIntegrationGrant, transitionIntegrationGrant, isIntegrationActionAllowed } from "../src/lib/flow/integration-contract.mjs";
import { classifySecurityEvent } from "../src/lib/shield/security-event-triage.mjs";
import { getDataProtectionRequirements, evaluateDataAccess } from "../src/lib/shield/data-protection-policy.mjs";
import { authorizeWorkspaceAction } from "../src/lib/security/workspace-access-policy.mjs";

test("Flow run lifecycle starts queued and enforces human approval to resume", () => {
  const created = createFlowRun({ runId: "run_1", workflowId: "wf_1", tenantId: "tenant_1" });
  assert.equal(created.ok, true);
  assert.equal(created.run.state, "queued");
  const running = transitionFlowRun(created.run, "running");
  assert.equal(running.run.state, "running");
  const waiting = transitionFlowRun(running.run, "waiting-approval");
  assert.equal(waiting.run.state, "waiting-approval");
  assert.equal(transitionFlowRun(waiting.run, "running").ok, false);
  assert.equal(transitionFlowRun(waiting.run, "running", { approvalGranted: true }).ok, true);
});

test("Flow retries require idempotency for unsafe actions and respect retry limit", () => {
  assert.equal(canRetryFlowStep({ idempotent: false }).allowed, false);
  assert.equal(canRetryFlowStep({ idempotent: false, idempotencyKey: "flow-retry-0001" }).allowed, true);
  assert.equal(canRetryFlowStep({ idempotent: false, idempotencyKey: "short" }).allowed, false);
  assert.equal(canRetryFlowStep({ idempotent: true, attempt: 3 }).allowed, false);
});

test("Integration grants reject unknown scopes and raw credentials", () => {
  const invalid = validateIntegrationGrant({ provider: "email", tenantId: "t1", connectionId: "c1", approvedBy: "u1", scopes: ["email.send", "admin.all"], secretReference: "plain-secret" });
  assert.equal(invalid.valid, false);
  const valid = validateIntegrationGrant({ provider: "email", tenantId: "t1", connectionId: "c1", approvedBy: "u1", scopes: ["email.read"], secretReference: "vault:integrations/email/c1" });
  assert.equal(valid.valid, true);
  assert.equal(valid.connection.status, "pending-provider-consent");
  assert.equal(isIntegrationActionAllowed(valid.connection, { tenantId: "t1", requiredScope: "email.read" }).allowed, false);
});

test("Integration activation requires verified tenant-bound provider consent", () => {
  const grant = validateIntegrationGrant({
    provider: "spreadsheets", tenantId: "t1", connectionId: "c2", approvedBy: "u1",
    scopes: ["sheets.read"], secretReference: "vault:integrations/sheets/c2",
  }).connection;
  assert.equal(transitionIntegrationGrant(grant, "activate", {
    tenantId: "t2", providerConsentVerified: true,
    providerAccountRef: "account_1", consentedAt: "2026-11-30T10:00:00.000Z",
  }).ok, false);
  assert.equal(transitionIntegrationGrant(grant, "activate", {
    tenantId: "t1", providerConsentVerified: false,
    providerAccountRef: "account_1", consentedAt: "2026-11-30T10:00:00.000Z",
  }).ok, false);
  const active = transitionIntegrationGrant(grant, "activate", {
    tenantId: "t1", providerConsentVerified: true,
    providerAccountRef: "account_1", consentedAt: "2026-11-30T10:00:00.000Z",
  });
  assert.equal(active.ok, true);
  assert.equal(active.connection.status, "active");
  assert.equal(isIntegrationActionAllowed(active.connection, {
    tenantId: "t1", requiredScope: "sheets.read",
  }).allowed, true);
});

test("Integration consent timestamps accept canonical UTC and reject malformed or normalized dates", () => {
  const grant = validateIntegrationGrant({
    provider: "spreadsheets", tenantId: "t1", connectionId: "c4", approvedBy: "u1",
    scopes: ["sheets.read"], secretReference: "vault:integrations/sheets/c4",
  }).connection;
  for (const consentedAt of [
    "2026-02-30T10:00:00.000Z",
    "2026-11-30T10:00:00+00:00",
    "not-a-date",
    "2026-11-30T10:00:00.0000Z",
  ]) {
    assert.equal(transitionIntegrationGrant(grant, "activate", {
      tenantId: "t1", providerConsentVerified: true,
      providerAccountRef: "account_4", consentedAt,
    }).ok, false, consentedAt);
  }
  assert.equal(transitionIntegrationGrant(grant, "activate", {
    tenantId: "t1", providerConsentVerified: true,
    providerAccountRef: "account_4", consentedAt: "2026-11-30T10:00:00.000Z",
  }).ok, true);
  const secondGrant = validateIntegrationGrant({
    provider: "spreadsheets", tenantId: "t1", connectionId: "c5", approvedBy: "u1",
    scopes: ["sheets.read"], secretReference: "vault:integrations/sheets/c5",
  }).connection;
  assert.equal(transitionIntegrationGrant(secondGrant, "activate", {
    tenantId: "t1", providerConsentVerified: true,
    providerAccountRef: "account_5", consentedAt: "2026-11-30T10:00:00Z",
  }).ok, true);
});

test("Integration access rejects forged active snapshots and supports scoped revocation", () => {
  const forged = { tenantId: "t1", status: "active", scopes: ["sheets.read"] };
  assert.equal(isIntegrationActionAllowed(forged, {
    tenantId: "t1", requiredScope: "sheets.read",
  }).allowed, false);

  const pending = validateIntegrationGrant({
    provider: "spreadsheets", tenantId: "t1", connectionId: "c3", approvedBy: "u1",
    scopes: ["sheets.read"], secretReference: "vault:integrations/sheets/c3",
  }).connection;
  const active = transitionIntegrationGrant(pending, "activate", {
    tenantId: "t1", providerConsentVerified: true,
    providerAccountRef: "account_2", consentedAt: "2026-11-30T10:00:00.000Z",
  }).connection;
  const revoked = transitionIntegrationGrant(active, "revoke", {
    tenantId: "t1", revokedBy: "u1", revokedAt: "2026-11-30T11:00:00.000Z",
  });
  assert.equal(revoked.ok, true);
  assert.equal(revoked.connection.status, "revoked");
  assert.equal(isIntegrationActionAllowed(revoked.connection, {
    tenantId: "t1", requiredScope: "sheets.read",
  }).allowed, false);
  assert.equal(transitionIntegrationGrant(revoked.connection, "activate", {}).ok, false);
});

test("Shield event triage classifies known events without automated remediation", () => {
  const result = classifySecurityEvent({ eventId: "evt_1", tenantId: "t1", type: "unusual_data_export", occurredAt: "2026-11-30T10:00:00Z" });
  assert.equal(result.accepted, true);
  assert.equal(result.event.severity, "critical");
  assert.equal(result.event.automatedRemediation, false);
  assert.equal(classifySecurityEvent({ eventId: "evt_2", tenantId: "t1", type: "unknown", occurredAt: "2026-11-30T10:00:00Z" }).accepted, false);
});

test("Shield data policy fails closed when controls or export approval are missing", () => {
  assert.equal(getDataProtectionRequirements("restricted").valid, true);
  assert.equal(evaluateDataAccess({ classification: "confidential", action: "read" }).allowed, false);
  const controls = { encryptionAtRest: true, encryptionInTransit: true, mfa: true, audit: true };
  assert.equal(evaluateDataAccess({ classification: "confidential", action: "export", controls }).allowed, false);
  assert.equal(evaluateDataAccess({ classification: "confidential", action: "export", controls, humanApproval: true }).allowed, true);
});

test("Shared access policy blocks cross-tenant and sensitive actions without step-up MFA", () => {
  assert.equal(authorizeWorkspaceAction({ actorTenantId: "t1", resourceTenantId: "t2", role: "owner", permission: "workspace.read" }).allowed, false);
  assert.equal(authorizeWorkspaceAction({ actorTenantId: "t1", resourceTenantId: "t1", role: "admin", permission: "security.manage" }).allowed, false);
  assert.equal(authorizeWorkspaceAction({ actorTenantId: "t1", resourceTenantId: "t1", role: "owner", permission: "data.export", mfaVerified: true }).allowed, false);
  assert.equal(authorizeWorkspaceAction({ actorTenantId: "t1", resourceTenantId: "t1", role: "owner", permission: "data.export", mfaVerified: true, humanApproval: true }).allowed, true);
});


test("Shield event triage rejects hostile proxies, revoked proxies and accessor metadata without throwing", () => {
  const hostile = new Proxy({
    eventId: "evt_2", tenantId: "t1", type: "suspicious_sign_in",
    occurredAt: "2026-11-30T10:00:00.000Z",
  }, { ownKeys() { throw new Error("hostile ownKeys"); } });
  assert.equal(classifySecurityEvent(hostile).accepted, false);

  const revocable = Proxy.revocable({
    eventId: "evt_3", tenantId: "t1", type: "suspicious_sign_in",
    occurredAt: "2026-11-30T10:00:00.000Z",
  }, {});
  revocable.revoke();
  assert.equal(classifySecurityEvent(revocable.proxy).accepted, false);

  let invoked = false;
  const accessor = {
    eventId: "evt_4", tenantId: "t1", type: "suspicious_sign_in",
    get occurredAt() { invoked = true; return "2026-11-30T10:00:00.000Z"; },
  };
  assert.equal(classifySecurityEvent(accessor).accepted, false);
  assert.equal(invoked, false);
});

test("Shared access policy fails closed on hostile, accessor-backed and unsupported input", () => {
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(authorizeWorkspaceAction(hostile).allowed, false);

  let invoked = false;
  const accessor = {
    actorTenantId: "t1",
    resourceTenantId: "t1",
    role: "owner",
    permission: "workspace.read",
    get mfaVerified() { invoked = true; return true; },
  };
  assert.equal(authorizeWorkspaceAction(accessor).allowed, false);
  assert.equal(invoked, false);

  assert.equal(authorizeWorkspaceAction({
    actorTenantId: "t1", resourceTenantId: "t1", role: "owner",
    permission: "workspace.read", isAdmin: true,
  }).allowed, false);
});

test("Shield data policy rejects hostile, accessor-backed and unsupported policy inputs", () => {
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(evaluateDataAccess(hostile).allowed, false);

  let invoked = false;
  const accessor = {
    classification: "confidential",
    action: "read",
    get humanApproval() { invoked = true; return true; },
  };
  assert.equal(evaluateDataAccess(accessor).allowed, false);
  assert.equal(invoked, false);

  assert.equal(evaluateDataAccess({
    classification: "confidential",
    action: "read",
    controls: { encryptionAtRest: true, encryptionInTransit: true, mfa: true, audit: true, bypass: true },
  }).allowed, false);
});

test("Workspace membership binds active tenant role to the verified session subject", () => {
  const valid = validateWorkspaceMembership({
    authenticatedUserId: "user_1",
    membership: {
      membershipId: "membership_1",
      userId: "user_1",
      tenantId: "tenant_1",
      role: "operator",
      status: "active",
    },
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.membership, {
    membershipId: "membership_1",
    userId: "user_1",
    tenantId: "tenant_1",
    role: "operator",
  });
  assert.equal(Object.isFrozen(valid.membership), true);

  assert.equal(validateWorkspaceMembership({
    authenticatedUserId: "user_1",
    membership: { membershipId: "m1", userId: "user_2", tenantId: "tenant_1", role: "owner", status: "active" },
  }).valid, false);
  assert.equal(validateWorkspaceMembership({
    authenticatedUserId: "user_1",
    membership: { membershipId: "m1", userId: "user_1", tenantId: "tenant_1", role: "owner", status: "invited" },
  }).valid, false);
  assert.equal(validateWorkspaceMembership({
    authenticatedUserId: "user_1",
    membership: { membershipId: "m1", userId: "user_1", tenantId: "tenant_1", role: "superadmin", status: "active" },
  }).valid, false);
});

test("Workspace membership validation fails closed on accessors, unsupported fields and hostile proxies", () => {
  let invoked = false;
  const accessorMembership = {
    membershipId: "m1",
    userId: "user_1",
    tenantId: "tenant_1",
    role: "owner",
    status: "active",
    get privilege() { invoked = true; return "root"; },
  };
  assert.equal(validateWorkspaceMembership({
    authenticatedUserId: "user_1",
    membership: accessorMembership,
  }).valid, false);
  assert.equal(invoked, false);

  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(validateWorkspaceMembership({
    authenticatedUserId: "user_1",
    membership: hostile,
  }).valid, false);
  assert.equal(validateWorkspaceMembership({
    authenticatedUserId: "user_1",
    membership: { membershipId: "m1", userId: "user_1", tenantId: "tenant_1", role: "owner", status: "active", isRoot: true },
  }).valid, false);
});


test("Flow integration grant validation rejects hostile, accessor-backed and malformed scope inputs", () => {
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(validateIntegrationGrant(hostile).valid, false);

  let invoked = false;
  const accessor = {
    provider: "email",
    tenantId: "t1",
    connectionId: "c1",
    approvedBy: "u1",
    scopes: ["email.read"],
    secretReference: "vault:integrations/email/c1",
    get secretReferenceOverride() { invoked = true; return "vault:bad"; },
  };
  assert.equal(validateIntegrationGrant(accessor).valid, false);
  assert.equal(invoked, false);

  const scopeGetter = ["email.read"];
  Object.defineProperty(scopeGetter, "0", {
    get() { invoked = true; return "email.read"; },
    configurable: true,
  });
  assert.equal(validateIntegrationGrant({
    provider: "email", tenantId: "t1", connectionId: "c1", approvedBy: "u1",
    scopes: scopeGetter, secretReference: "vault:integrations/email/c1",
  }).valid, false);
  assert.equal(invoked, false);

  const sparse = new Array(1);
  assert.equal(validateIntegrationGrant({
    provider: "email", tenantId: "t1", connectionId: "c1", approvedBy: "u1",
    scopes: sparse, secretReference: "vault:integrations/email/c1",
  }).valid, false);
});

test("Flow integration lifecycle rejects accessor-backed consent and access requests", () => {
  const grant = validateIntegrationGrant({
    provider: "email", tenantId: "t1", connectionId: "c4", approvedBy: "u1",
    scopes: ["email.read"], secretReference: "vault:integrations/email/c4",
  }).connection;
  let invoked = false;
  const consent = {
    tenantId: "t1",
    providerConsentVerified: true,
    providerAccountRef: "account_4",
    get consentedAt() { invoked = true; return "2026-11-30T10:00:00.000Z"; },
  };
  assert.equal(transitionIntegrationGrant(grant, "activate", consent).ok, false);
  assert.equal(invoked, false);

  const active = transitionIntegrationGrant(grant, "activate", {
    tenantId: "t1", providerConsentVerified: true,
    providerAccountRef: "account_4", consentedAt: "2026-11-30T10:00:00.000Z",
  }).connection;
  const access = {
    tenantId: "t1",
    get requiredScope() { invoked = true; return "email.read"; },
  };
  assert.equal(isIntegrationActionAllowed(active, access).allowed, false);
  assert.equal(invoked, false);
});
