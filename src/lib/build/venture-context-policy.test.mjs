import test from "node:test";
import assert from "node:assert/strict";
import {
  authorizeVentureCapability,
  createVentureContext,
} from "./venture-context-policy.mjs";

const context = () => createVentureContext({
  ventureId: "aahana",
  workspaceId: "workspace-a",
  ownerId: "owner-1",
  actorId: "bii-agent",
  requestId: "request-0001",
});
const target = (overrides = {}) => ({
  ventureId: "aahana",
  workspaceId: "workspace-a",
  ownerId: "owner-1",
  ...overrides,
});
const approval = (overrides = {}) => ({
  verified: true,
  approverId: "owner-1",
  sourceVentureId: "aahana",
  targetVentureId: "butti",
  targetWorkspaceId: "workspace-b",
  targetOwnerId: "owner-1",
  capability: "assistant.read",
  actionScope: "read-only",
  purpose: "Retrieve explicitly shared creator guidance",
  expiresAt: 2_000,
  ...overrides,
});

test("context is immutable and captures server-derived venture identity", () => {
  const value = context();
  assert.equal(value.ventureId, "aahana");
  assert.equal(value.workspaceId, "workspace-a");
  assert.equal(Object.isFrozen(value), true);
});

test("context rejects missing or malformed identity", () => {
  assert.throws(() => createVentureContext({}), /server-derived identifier/);
  assert.throws(() => createVentureContext({
    ventureId: "aahana", workspaceId: "workspace-a", ownerId: "owner-1",
    actorId: "bii-agent", requestId: "short",
  }), /server-derived identifier/);
});

test("same owner, venture and workspace can use an allowed read capability", () => {
  assert.deepEqual(authorizeVentureCapability({
    context: context(), target: target(), capability: "assistant.read",
    actionScope: "read-only", now: 1_000,
  }), { allowed: true, reason: "same-tenant" });
});

test("same-tenant draft writes require explicit verified owner approval", () => {
  assert.deepEqual(authorizeVentureCapability({
    context: context(), target: target(), capability: "assistant.create-draft",
    actionScope: "draft-change", now: 1_000,
  }), { allowed: false, reason: "owner-approval-required" });
});

test("same-tenant draft write requires and accepts a matching verified owner approval", () => {
  const result = authorizeVentureCapability({
    context: context(), target: target(), capability: "assistant.create-draft",
    actionScope: "draft-change",
    verifiedApproval: {
      verified: true, approverId: "owner-1", sourceVentureId: "aahana",
      targetVentureId: "aahana", targetWorkspaceId: "workspace-a",
      targetOwnerId: "owner-1", capability: "assistant.create-draft",
      actionScope: "draft-change", purpose: "Create a draft requested by owner",
      expiresAt: 2_000,
    },
    now: 1_000,
  });
  assert.deepEqual(result, { allowed: true, reason: "explicitly-approved-same-tenant-write" });
});

test("cross-venture access is denied by default", () => {
  assert.deepEqual(authorizeVentureCapability({
    context: context(), target: target({ ventureId: "butti", workspaceId: "workspace-b" }),
    capability: "assistant.read", actionScope: "read-only", now: 1_000,
  }), { allowed: false, reason: "cross-tenant-approval-required" });
});

test("a browser-style approval assertion without verified provenance is denied", () => {
  assert.deepEqual(authorizeVentureCapability({
    context: context(), target: target({ ventureId: "butti", workspaceId: "workspace-b" }),
    capability: "assistant.read", actionScope: "read-only",
    verifiedApproval: { ...approval(), verified: false }, now: 1_000,
  }), { allowed: false, reason: "cross-tenant-approval-invalid" });
});

test("explicit approval is bound to owner, source, target, capability and expiry", () => {
  const result = authorizeVentureCapability({
    context: context(), target: target({ ventureId: "butti", workspaceId: "workspace-b" }),
    capability: "assistant.read", actionScope: "read-only",
    verifiedApproval: approval(), now: 1_000,
  });
  assert.deepEqual(result, { allowed: true, reason: "explicitly-approved-cross-tenant" });
});

test("approval cannot be replayed for another venture, workspace or capability", () => {
  for (const change of [
    { targetVentureId: "bandi" },
    { targetWorkspaceId: "workspace-other" },
    { capability: "assistant.research" },
    { approverId: "attacker" },
  ]) {
    const result = authorizeVentureCapability({
      context: context(), target: target({ ventureId: "butti", workspaceId: "workspace-b" }),
      capability: "assistant.read", actionScope: "read-only",
      verifiedApproval: approval(change), now: 1_000,
    });
    assert.equal(result.allowed, false);
  }
});

test("missing context fails closed", () => {
  assert.deepEqual(authorizeVentureCapability({
    context: null, target: target(), capability: "assistant.read",
    actionScope: "read-only", now: 1_000,
  }), { allowed: false, reason: "missing-context" });
});

test("expired approval and invalid clock fail closed", () => {
  assert.equal(authorizeVentureCapability({
    context: context(), target: target({ ventureId: "butti", workspaceId: "workspace-b" }),
    capability: "assistant.read", actionScope: "read-only",
    verifiedApproval: approval({ expiresAt: 1_000 }), now: 1_000,
  }).allowed, false);
  assert.equal(authorizeVentureCapability({
    context: context(), target: target(), capability: "assistant.read",
    actionScope: "read-only", now: NaN,
  }).allowed, false);
});

test("unknown capabilities and scope escalation are denied", () => {
  assert.equal(authorizeVentureCapability({
    context: context(), target: target(), capability: "admin.delete",
    actionScope: "draft-change", now: 1_000,
  }).allowed, false);
  assert.equal(authorizeVentureCapability({
    context: context(), target: target(), capability: "assistant.create-draft",
    actionScope: "read-only", now: 1_000,
  }).allowed, false);
});

test("different owner is denied even if venture and workspace identifiers match", () => {
  assert.equal(authorizeVentureCapability({
    context: context(), target: target({ ownerId: "owner-2" }),
    capability: "assistant.read", actionScope: "read-only", now: 1_000,
  }).allowed, false);
});
