import test from "node:test";
import assert from "node:assert/strict";
import { resolveServerWorkspaceContext } from "./server-workspace-context.mjs";

const user = { id: "user_123" };
const membership = {
  membershipId: "membership_1",
  userId: "user_123",
  tenantId: "tenant_1",
  role: "owner",
  status: "active",
};
const supabase = { auth: { getUser: async () => ({ data: { user }, error: null }) } };
const resolver = async ({ userId, tenantId }) => {
  assert.equal(userId, user.id);
  assert.equal(tenantId, "tenant_1");
  return membership;
};

test("creates context only from verified auth and server-resolved active membership", async () => {
  const result = await resolveServerWorkspaceContext({
    supabase, requestedTenantId: "tenant_1", permission: "workspace.read",
    resolveMembership: resolver,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.context, {
    userId: "user_123", tenantId: "tenant_1",
    membershipId: "membership_1", role: "owner", permission: "workspace.read",
  });
});

test("rejects absent and invalid authenticated users", async () => {
  for (const auth of [
    { data: { user: null }, error: null },
    { data: { user: { id: "bad id" } }, error: null },
    { data: { user }, error: new Error("expired") },
  ]) {
    const result = await resolveServerWorkspaceContext({
      supabase: { auth: { getUser: async () => auth } },
      requestedTenantId: "tenant_1", permission: "workspace.read",
      resolveMembership: resolver,
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 401);
  }
});

test("fails closed when membership lookup is missing, mismatched or inactive", async () => {
  const cases = [
    undefined,
    { ...membership, userId: "other_user" },
    { ...membership, tenantId: "other_tenant" },
    { ...membership, status: "invited" },
    { ...membership, role: "superadmin" },
  ];
  for (const item of cases) {
    const result = await resolveServerWorkspaceContext({
      supabase, requestedTenantId: "tenant_1", permission: "workspace.read",
      resolveMembership: async () => item,
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.equal(result.context, null);
  }
});

test("does not trust client-supplied role or tenant without resolver proof", async () => {
  const result = await resolveServerWorkspaceContext({
    supabase, requestedTenantId: "tenant_1", permission: "security.manage",
    role: "owner", tenantId: "tenant_1",
    resolveMembership: async () => ({ ...membership, role: "viewer" }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 403);
});

test("enforces step-up MFA and permission policy after membership", async () => {
  const result = await resolveServerWorkspaceContext({
    supabase, requestedTenantId: "tenant_1", permission: "security.manage",
    resolveMembership: resolver,
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /MFA/);
  const approved = await resolveServerWorkspaceContext({
    supabase, requestedTenantId: "tenant_1", permission: "security.manage",
    mfaVerified: true, resolveMembership: resolver,
  });
  assert.equal(approved.ok, true);
});

test("rejects malformed requests and catches auth or membership service failures", async () => {
  const malformed = await resolveServerWorkspaceContext({
    supabase, requestedTenantId: "../tenant", permission: "workspace.read",
    resolveMembership: resolver,
  });
  assert.equal(malformed.status, 400);
  const authFailure = await resolveServerWorkspaceContext({
    supabase: { auth: { getUser: async () => { throw new Error("offline"); } } },
    requestedTenantId: "tenant_1", permission: "workspace.read",
    resolveMembership: resolver,
  });
  assert.equal(authFailure.status, 401);
  const membershipFailure = await resolveServerWorkspaceContext({
    supabase, requestedTenantId: "tenant_1", permission: "workspace.read",
    resolveMembership: async () => { throw new Error("db offline"); },
  });
  assert.equal(membershipFailure.status, 403);
});
