import test from "node:test";
import assert from "node:assert/strict";
import { evaluateFlowReviewDecision } from "../src/lib/flow/reviewer-decision-contract.mjs";

const validInput = (overrides = {}) => ({
  workflow: {
    id: "workflow-1",
    tenantId: "tenant-a",
    ownerId: "owner-1",
    revision: 4,
    submittedRevision: 4,
    status: "pending_approval",
  },
  actor: { userId: "reviewer-1", tenantId: "tenant-a" },
  reviewerGrant: {
    grantId: "grant-1",
    tenantId: "tenant-a",
    reviewerId: "reviewer-1",
    active: true,
    expiresAt: "2026-12-11T12:00:00.000Z",
    revokedAt: null,
  },
  expectedRevision: 4,
  decision: "approved",
  note: "Reviewed the saved workflow revision.",
  now: "2026-12-10T12:00:00.000Z",
  ...overrides,
});

test("active independent reviewer can decide only the exact pending revision", () => {
  const result = evaluateFlowReviewDecision(validInput());
  assert.equal(result.authorized, true);
  assert.equal(result.decision.workflowId, "workflow-1");
  assert.equal(result.decision.revision, 4);
  assert.equal(result.decision.reviewerId, "reviewer-1");
  assert.equal(Object.isFrozen(result.decision), true);
});

test("workflow owner cannot approve or reject their own submission", () => {
  const result = evaluateFlowReviewDecision(validInput({
    actor: { userId: "owner-1", tenantId: "tenant-a" },
    reviewerGrant: {
      grantId: "grant-owner",
      tenantId: "tenant-a",
      reviewerId: "owner-1",
      active: true,
      expiresAt: "2026-12-11T12:00:00.000Z",
      revokedAt: null,
    },
  }));
  assert.equal(result.authorized, false);
  assert.match(result.reason, /cannot approve or reject/u);
});

test("cross-tenant actors and reviewer grants are denied", () => {
  assert.equal(evaluateFlowReviewDecision(validInput({
    actor: { userId: "reviewer-1", tenantId: "tenant-b" },
  })).authorized, false);
  assert.equal(evaluateFlowReviewDecision(validInput({
    reviewerGrant: {
      grantId: "grant-1", tenantId: "tenant-b", reviewerId: "reviewer-1",
      active: true, expiresAt: "2026-12-11T12:00:00.000Z", revokedAt: null,
    },
  })).authorized, false);
});

test("inactive, revoked, expired or differently assigned grants are denied", () => {
  const grant = validInput().reviewerGrant;
  for (const reviewerGrant of [
    { ...grant, active: false },
    { ...grant, revokedAt: "2026-12-10T11:00:00.000Z" },
    { ...grant, expiresAt: "2026-12-10T12:00:00.000Z" },
    { ...grant, reviewerId: "reviewer-2" },
  ]) {
    assert.equal(evaluateFlowReviewDecision(validInput({ reviewerGrant })).authorized, false);
  }
});

test("stale workflow revisions and non-pending states are denied", () => {
  assert.equal(evaluateFlowReviewDecision(validInput({ expectedRevision: 3 })).authorized, false);
  assert.equal(evaluateFlowReviewDecision(validInput({
    workflow: { ...validInput().workflow, submittedRevision: 3 },
  })).authorized, false);
  assert.equal(evaluateFlowReviewDecision(validInput({
    workflow: { ...validInput().workflow, status: "draft" },
  })).authorized, false);
});

test("only explicit approve or reject decisions with bounded notes are accepted", () => {
  assert.equal(evaluateFlowReviewDecision(validInput({ decision: "delete" })).authorized, false);
  assert.equal(evaluateFlowReviewDecision(validInput({ note: "" })).authorized, false);
  assert.equal(evaluateFlowReviewDecision(validInput({ note: "x".repeat(1001) })).authorized, false);
});

test("accessor-backed, hostile and unsupported snapshots fail closed without invoking getters", () => {
  let invoked = false;
  const actor = { userId: "reviewer-1", tenantId: "tenant-a" };
  Object.defineProperty(actor, "tenantId", {
    enumerable: true,
    get() { invoked = true; return "tenant-a"; },
  });
  assert.equal(evaluateFlowReviewDecision(validInput({ actor })).authorized, false);
  assert.equal(invoked, false);
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(evaluateFlowReviewDecision(validInput({ reviewerGrant: hostile })).authorized, false);
  assert.equal(evaluateFlowReviewDecision({ ...validInput(), clientApproval: true }).authorized, false);
});

test("invalid and non-canonical UTC timestamps fail closed", () => {
  for (const now of [
    "2026-02-30T00:00:00.000Z",
    "2026-12-10T12:00:00+05:30",
    "2026-12-10",
    "not-a-date",
  ]) {
    assert.equal(evaluateFlowReviewDecision(validInput({ now })).authorized, false);
  }
});
