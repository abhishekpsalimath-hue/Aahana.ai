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
  requestedBy: "owner-1",
  secretReference: "vault:integrations/email/connection-1",
  ...overrides,
});

test("integration grant starts pending and never returns credentials to the client", () => {
  const result = validateIntegrationGrant(validGrant());
  assert.equal(result.valid, true);
  assert.equal(result.connection.status, "pending-provider-consent");
  assert.equal(result.connection.credentialsReturnedToClient, false);
  assert.equal(result.connection.requestedBy, "owner-1");
  assert.equal(Object.hasOwn(result.connection, "approvedBy"), false);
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
  assert.equal(validateIntegrationGrant(validGrant({ approvedBy: "owner-1" })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ rawToken: "secret" })).valid, false);
});

test("caller-supplied consent booleans and account references can never activate a grant", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  const forged = transitionIntegrationGrant(pending, "activate", {
    tenantId: "tenant-a",
    providerConsentVerified: true,
    providerAccountRef: "account-1",
    consentedAt: "2026-12-10T00:00:00.000Z",
  });
  assert.equal(forged.ok, false);
  assert.equal(forged.connection, pending);
  assert.match(forged.reason, /server-side OAuth callback/u);
  assert.equal(pending.status, "pending-provider-consent");
  assert.equal(isIntegrationActionAllowed(pending, {
    tenantId: "tenant-a", requiredScope: "email.read",
  }).allowed, false);
});

test("a pending grant can be cancelled only by a tenant-bound cancellation request", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  const wrongTenant = transitionIntegrationGrant(pending, "cancel", {
    tenantId: "tenant-b", requestedBy: "owner-1",
    cancelledAt: "2026-12-10T01:00:00.000Z",
  });
  assert.equal(wrongTenant.ok, false);
  const wrongRequester = transitionIntegrationGrant(pending, "cancel", {
    tenantId: "tenant-a", requestedBy: "different-owner",
    cancelledAt: "2026-12-10T01:00:00.000Z",
  });
  assert.equal(wrongRequester.ok, false);
  const cancelled = transitionIntegrationGrant(pending, "cancel", {
    tenantId: "tenant-a", requestedBy: "owner-1",
    cancelledAt: "2026-12-10T01:00:00.000Z",
  });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.connection.status, "cancelled");
  assert.equal(isIntegrationActionAllowed(cancelled.connection, {
    tenantId: "tenant-a", requiredScope: "email.read",
  }).allowed, false);
  assert.match(cancelled.reason, /no provider-side action/u);
});

test("forged snapshots and unsupported transitions are denied", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  assert.equal(transitionIntegrationGrant({ ...pending }, "cancel", {}).ok, false);
  assert.equal(transitionIntegrationGrant(pending, "approve", {}).ok, false);
  assert.equal(isIntegrationActionAllowed({ ...pending }, {
    tenantId: "tenant-a", requiredScope: "email.read",
  }).allowed, false);
});

test("grant validation fails closed for hostile proxies and inherited records", () => {
  const hostileRecord = new Proxy({}, {
    ownKeys() { throw new Error("blocked ownKeys"); },
  });
  const hostileScopes = new Proxy(["email.read"], {
    getOwnPropertyDescriptor() { throw new Error("blocked descriptor"); },
  });
  assert.equal(validateIntegrationGrant(hostileRecord).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ scopes: hostileScopes })).valid, false);
  const inherited = Object.assign(Object.create({ inherited: true }), validGrant());
  assert.equal(validateIntegrationGrant(inherited).valid, false);
});

test("pending grant cancellation rejects invalid and non-canonical timestamps", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  for (const cancelledAt of [
    "2026-02-30T00:00:00.000Z",
    "2026-12-10T00:00:00+05:30",
    "2026-12-10",
    "not-a-date",
  ]) {
    const result = transitionIntegrationGrant(pending, "cancel", {
      tenantId: "tenant-a",
      requestedBy: "owner-1",
      cancelledAt,
    });
    assert.equal(result.ok, false, `must reject non-canonical timestamp: ${cancelledAt}`);
  }
});


test("grant scope validation snapshots proxy-backed arrays without invoking get traps", () => {
  let invoked = false;
  const scopes = new Proxy(["email.read"], {
    get() { invoked = true; throw new Error("scope get trap must not execute"); },
  });
  const result = validateIntegrationGrant(validGrant({ scopes }));
  assert.equal(result.valid, true);
  assert.equal(invoked, false);
});

test("grant input rejects non-enumerable data properties", () => {
  const input = validGrant();
  Object.defineProperty(input, "tenantId", { value: "tenant-a", enumerable: false });
  assert.equal(validateIntegrationGrant(input).valid, false);
});
