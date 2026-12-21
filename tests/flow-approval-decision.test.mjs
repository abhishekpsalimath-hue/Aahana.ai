import test from "node:test";
import assert from "node:assert/strict";
import { validateFlowApprovalSubmission } from "../src/lib/flow/approval-decision.mjs";

test("Flow accepts a bounded review request submission", () => {
  assert.deepEqual(
    validateFlowApprovalSubmission({ workflowId: "123e4567-e89b-12d3-a456-426614174000", decision: "submitted", note: "Please review." }),
    { ok: true, value: { workflowId: "123e4567-e89b-12d3-a456-426614174000", note: "Please review." } }
  );
});

test("Flow rejects client approval, rejection and revocation decisions", () => {
  for (const decision of ["approved", "rejected", "revoked", "owner_approved", ""]) {
    assert.equal(validateFlowApprovalSubmission({ workflowId: "123e4567-e89b-12d3-a456-426614174000", decision }).ok, false, decision);
  }
});

test("Flow rejects malformed IDs and oversized notes", () => {
  assert.equal(validateFlowApprovalSubmission({ workflowId: "", decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: "   ", decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: 12, decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: "workflow-1", decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: "123e4567-e89b-12d3-a456-426614174000-extra", decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: "123e4567-e89b-12d3-a456-426614174000", decision: "submitted", note: "x".repeat(2001) }).ok, false);
});

test("Flow never coerces non-string notes", () => {
  assert.equal(validateFlowApprovalSubmission({ workflowId: "123e4567-e89b-12d3-a456-426614174000", decision: "submitted", note: 7 }).ok, false);
});
