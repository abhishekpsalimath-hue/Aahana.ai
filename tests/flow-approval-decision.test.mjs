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

test("Flow rejects inherited, extra-key and symbol-bearing submission objects", () => {
  const valid = { workflowId: "123e4567-e89b-12d3-a456-426614174000", decision: "submitted" };
  assert.equal(validateFlowApprovalSubmission(Object.assign(Object.create({ decision: "submitted" }), { workflowId: valid.workflowId })).ok, false);
  assert.equal(validateFlowApprovalSubmission({ ...valid, unexpected: true }).ok, false);
  const symbolKey = { ...valid }; symbolKey[Symbol("extra")] = true;
  assert.equal(validateFlowApprovalSubmission(symbolKey).ok, false);
});

test("Flow rejects accessor submissions without invoking getters", () => {
  let invoked = false;
  const input = { workflowId: "123e4567-e89b-12d3-a456-426614174000", decision: "submitted" };
  Object.defineProperty(input, "note", { enumerable: true, get() { invoked = true; return ""; } });
  assert.equal(validateFlowApprovalSubmission(input).ok, false);
  assert.equal(invoked, false);
});

test("Flow fails closed when hostile proxy inspection throws", () => {
  const input = new Proxy({ workflowId: "123e4567-e89b-12d3-a456-426614174000", decision: "submitted" }, {
    ownKeys() { throw new Error("hostile input"); },
  });
  assert.doesNotThrow(() => validateFlowApprovalSubmission(input));
  assert.equal(validateFlowApprovalSubmission(input).ok, false);
});
