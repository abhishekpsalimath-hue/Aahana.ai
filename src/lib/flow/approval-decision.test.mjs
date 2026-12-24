import test from "node:test";
import assert from "node:assert/strict";
import { validateFlowApprovalSubmission } from "./approval-decision.mjs";

test("accepts a bounded review request with the submitted decision only", () => {
  assert.deepEqual(
    validateFlowApprovalSubmission({
      workflowId: "workflow-123",
      decision: "submitted",
      note: "Please review this saved workflow.",
    }),
    {
      ok: true,
      value: {
        workflowId: "workflow-123",
        note: "Please review this saved workflow.",
      },
    },
  );
});

test("rejects client attempts to approve or reject a workflow", () => {
  for (const decision of ["approved", "rejected"]) {
    const result = validateFlowApprovalSubmission({
      workflowId: "workflow-123",
      decision,
      note: "This must not change approval state.",
    });
    assert.equal(result.ok, false, decision);
    assert.match(result.error, /Only review requests/);
  }
});

test("rejects missing, blank, or non-string workflow identifiers", () => {
  for (const workflowId of [undefined, "", "   ", 42, null]) {
    assert.equal(
      validateFlowApprovalSubmission({ workflowId, decision: "submitted" }).ok,
      false,
    );
  }
});

test("rejects malformed payloads and oversized or non-string notes", () => {
  for (const payload of [
    null,
    [],
    "submitted",
    { workflowId: "workflow-123", decision: "submitted", note: 7 },
    { workflowId: "workflow-123", decision: "submitted", note: "x".repeat(2001) },
  ]) {
    assert.equal(validateFlowApprovalSubmission(payload).ok, false);
  }
});

test("normalizes the workflow identifier and accepts the maximum note length", () => {
  const note = "x".repeat(2000);
  assert.deepEqual(
    validateFlowApprovalSubmission({
      workflowId: "  workflow-123  ",
      decision: "submitted",
      note,
    }),
    { ok: true, value: { workflowId: "workflow-123", note } },
  );
});
