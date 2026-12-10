import test from "node:test";
import assert from "node:assert/strict";
import {
  validateIntegrationGrant,
  transitionIntegrationGrant,
  isIntegrationActionAllowed,
} from "../src/lib/flow/integration-contract.mjs";

const validGrant = (overrides = {}) => ({
  provider: "email",
  tenantId: "tenant-a",
  connectionId: "connection-1",
  scopes: ["email.read", "email.draft"],
  approvedBy: "owner-1",
  secretReference: "vault:integrations/email/connection-1",
  ...overrides,
});

test("integration grant starts pending and never returns credentials to the client", () => {
  const result = validateIntegrationGrant(validGrant());
  assert.equal(result.valid, true);
  assert.equal(result.connection.status, "pending-provider-consent");
  assert.equal(result.connection.credentialsReturnedToClient, false);
  assert.deepEqual(result.connection.scopes, ["email.read", "email.draft"]);
  assert.equal(Object.isFrozen(result.connection), true);
  assert.equal(Object.isFrozen(result.connection.scopes), true);
});

test("grant rejects unknown providers, scopes, duplicate scopes and raw credentials", () => {
  assert.equal(validateIntegrationGrant(validGrant({ provider: "calendar" })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ scopes: ["email.admin"] })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ scopes: ["email.read", "email.read"] })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ secretReference: "sk-live-secret" })).valid, false);
});

test("grant rejects sparse arrays, accessor properties and unsupported input keys", () => {
  const sparse = [];
  sparse.length = 1;
  const accessor = validGrant();
  Object.defineProperty(accessor, "tenantId", { enumerable: true, get() { return "tenant-a"; } });
  assert.equal(validateIntegrationGrant(validGrant({ scopes: sparse })).valid, false);
  assert.equal(validateIntegrationGrant(accessor).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ rawToken: "secret" })).valid, false);
});

test("activation requires verified consent bound to the original tenant", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  const wrongTenant = transitionIntegrationGrant(pending, "activate", {
    tenantId: "tenant-b", providerConsentVerified: true,
    providerAccountRef: "account-1", consentedAt: "2026-12-10T00:00:00.000Z",
  });
  assert.equal(wrongTenant.ok, false);
  const missingConsent = transitionIntegrationGrant(pending, "activate", {
    tenantId: "tenant-a", providerConsentVerified: false,
    providerAccountRef: "account-1", consentedAt: "2026-12-10T00:00:00.000Z",
  });
  assert.equal(missingConsent.ok, false);
  const activated = transitionIntegrationGrant(pending, "activate", {
    tenantId: "tenant-a", providerConsentVerified: true,
    providerAccountRef: "account-1", consentedAt: "2026-12-10T00:00:00.000Z",
  });
  assert.equal(activated.ok, true);
  assert.equal(activated.connection.status, "active");
});

test("only a trusted active grant with matching tenant and scope permits an action", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  assert.equal(isIntegrationActionAllowed(pending, { tenantId: "tenant-a", requiredScope: "email.read" }).allowed, false);
  const activated = transitionIntegrationGrant(pending, "activate", {
    tenantId: "tenant-a", providerConsentVerified: true,
    providerAccountRef: "account-1", consentedAt: "2026-12-10T00:00:00.000Z",
  }).connection;
  assert.equal(isIntegrationActionAllowed(activated, { tenantId: "tenant-a", requiredScope: "email.read" }).allowed, true);
  assert.equal(isIntegrationActionAllowed(activated, { tenantId: "tenant-b", requiredScope: "email.read" }).allowed, false);
  assert.equal(isIntegrationActionAllowed(activated, { tenantId: "tenant-a", requiredScope: "email.send" }).allowed, false);
  assert.equal(isIntegrationActionAllowed({ ...activated }, { tenantId: "tenant-a", requiredScope: "email.read" }).allowed, false);
});

test("revocation is tenant-bound and immediately blocks future contract actions", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  const activated = transitionIntegrationGrant(pending, "activate", {
    tenantId: "tenant-a", providerConsentVerified: true,
    providerAccountRef: "account-1", consentedAt: "2026-12-10T00:00:00.000Z",
  }).connection;
  const denied = transitionIntegrationGrant(activated, "revoke", {
    tenantId: "tenant-b", revokedBy: "owner-1", revokedAt: "2026-12-10T01:00:00.000Z",
  });
  assert.equal(denied.ok, false);
  const revoked = transitionIntegrationGrant(activated, "revoke", {
    tenantId: "tenant-a", revokedBy: "owner-1", revokedAt: "2026-12-10T01:00:00.000Z",
  });
  assert.equal(revoked.ok, true);
  assert.equal(revoked.connection.status, "revoked");
  assert.equal(isIntegrationActionAllowed(revoked.connection, { tenantId: "tenant-a", requiredScope: "email.read" }).allowed, false);
});
