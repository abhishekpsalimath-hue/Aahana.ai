import test from "node:test";
import assert from "node:assert/strict";
import {
  validateIntegrationGrant,
  transitionIntegrationGrant,
  isIntegrationActionAllowed,
  INTEGRATION_PROVIDERS,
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

test("provider catalogue is explicit and a valid grant remains pending", () => {
  assert.deepEqual(INTEGRATION_PROVIDERS, ["email", "spreadsheets", "storage", "webhook"]);
  const result = validateIntegrationGrant(validGrant());
  assert.equal(result.valid, true);
  assert.equal(result.connection.status, "pending-provider-consent");
  assert.equal(result.connection.credentialsReturnedToClient, false);
  assert.equal(Object.hasOwn(result.connection, "approvedBy"), false);
  assert.deepEqual(result.connection.scopes, ["email.read", "email.draft"]);
  assert.equal(Object.isFrozen(result.connection), true);
  assert.equal(Object.isFrozen(result.connection.scopes), true);
});

test("provider-specific scope allowlists reject unknown, duplicate and cross-provider scopes", () => {
  assert.equal(validateIntegrationGrant(validGrant({ provider: "calendar" })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ scopes: ["email.admin"] })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ scopes: ["email.read", "email.read"] })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ provider: "storage", scopes: ["email.read"] })).valid, false);
});

test("grant input rejects raw credentials, extra keys, inherited fields and accessors", () => {
  assert.equal(validateIntegrationGrant(validGrant({ secretReference: "sk-live-secret" })).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ rawToken: "secret" })).valid, false);
  const inherited = Object.assign(Object.create({ tenantId: "tenant-a" }), validGrant());
  assert.equal(validateIntegrationGrant(inherited).valid, false);
  const accessor = validGrant();
  Object.defineProperty(accessor, "tenantId", { enumerable: true, get() { throw new Error("must not execute"); } });
  assert.equal(validateIntegrationGrant(accessor).valid, false);
});

test("scope arrays must be dense plain data arrays with no extra properties", () => {
  const sparse = [];
  sparse.length = 1;
  assert.equal(validateIntegrationGrant(validGrant({ scopes: sparse })).valid, false);
  const accessor = ["email.read"];
  Object.defineProperty(accessor, "0", { enumerable: true, get() { throw new Error("must not execute"); } });
  assert.equal(validateIntegrationGrant(validGrant({ scopes: accessor })).valid, false);
  const decorated = ["email.read"];
  decorated.extra = true;
  assert.equal(validateIntegrationGrant(validGrant({ scopes: decorated })).valid, false);
});

test("hostile proxy reflection failures fail closed", () => {
  const hostileRecord = new Proxy({}, { ownKeys() { throw new Error("blocked ownKeys"); } });
  const hostileScopes = new Proxy(["email.read"], {
    getPrototypeOf() { throw new Error("blocked prototype"); },
  });
  assert.equal(validateIntegrationGrant(hostileRecord).valid, false);
  assert.equal(validateIntegrationGrant(validGrant({ scopes: hostileScopes })).valid, false);
});

test("caller-supplied consent evidence can never activate a grant", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  const result = transitionIntegrationGrant(pending, "activate", {
    tenantId: "tenant-a",
    providerConsentVerified: true,
    providerAccountRef: "account-1",
    consentedAt: "2026-12-30T00:00:00.000Z",
  });
  assert.equal(result.ok, false);
  assert.equal(result.connection, pending);
  assert.match(result.reason, /server-side OAuth callback/u);
  assert.equal(pending.status, "pending-provider-consent");
  assert.equal(isIntegrationActionAllowed(pending, {
    tenantId: "tenant-a", requiredScope: "email.read",
  }).allowed, false);
});

test("pending grant cancellation is bound to the original requester and tenant", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  const wrongTenant = transitionIntegrationGrant(pending, "cancel", {
    tenantId: "tenant-b", requestedBy: "owner-1",
    cancelledAt: "2026-12-30T01:00:00.000Z",
  });
  const wrongRequester = transitionIntegrationGrant(pending, "cancel", {
    tenantId: "tenant-a", requestedBy: "owner-2",
    cancelledAt: "2026-12-30T01:00:00.000Z",
  });
  assert.equal(wrongTenant.ok, false);
  assert.equal(wrongRequester.ok, false);
  const cancelled = transitionIntegrationGrant(pending, "cancel", {
    tenantId: "tenant-a", requestedBy: "owner-1",
    cancelledAt: "2026-12-30T01:00:00.000Z",
  });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.connection.status, "cancelled");
  assert.equal(isIntegrationActionAllowed(cancelled.connection, {
    tenantId: "tenant-a", requiredScope: "email.read",
  }).allowed, false);
  assert.match(cancelled.reason, /no provider-side action/u);
});

test("cancellation rejects invalid and non-canonical timestamps", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  for (const cancelledAt of [
    "2026-02-30T00:00:00.000Z",
    "2026-12-30T00:00:00+05:30",
    "2026-12-30",
    "not-a-date",
  ]) {
    const result = transitionIntegrationGrant(pending, "cancel", {
      tenantId: "tenant-a", requestedBy: "owner-1", cancelledAt,
    });
    assert.equal(result.ok, false, `must reject non-canonical timestamp: ${cancelledAt}`);
  }
});

test("forged snapshots and unsupported transitions are denied", () => {
  const pending = validateIntegrationGrant(validGrant()).connection;
  assert.equal(transitionIntegrationGrant({ ...pending }, "cancel", {}).ok, false);
  assert.equal(transitionIntegrationGrant(pending, "approve", {}).ok, false);
  assert.equal(isIntegrationActionAllowed({ ...pending }, {
    tenantId: "tenant-a", requiredScope: "email.read",
  }).allowed, false);
});

test("scope validation never invokes proxy get traps for length or indexed entries", () => {
  let getCount = 0;
  const scopes = new Proxy(["email.read", "email.draft"], {
    get(target, key, receiver) {
      getCount += 1;
      throw new Error(`unexpected scope property read: ${String(key)}`);
    },
  });

  const result = validateIntegrationGrant(validGrant({ scopes }));

  assert.equal(result.valid, true);
  assert.deepEqual(result.connection.scopes, ["email.read", "email.draft"]);
  assert.equal(getCount, 0);
});
