import test from "node:test";
import assert from "node:assert/strict";
import { validateFlowApprovalSubmission } from "../src/lib/flow/approval-decision.mjs";

test("Flow accepts a bounded review request submission", () => {
  assert.deepEqual(
    validateFlowApprovalSubmission({ workflowId: "workflow-1", decision: "submitted", note: "Please review." }),
    { ok: true, value: { workflowId: "workflow-1", note: "Please review." } }
  );
});

test("Flow rejects client approval, rejection and revocation decisions", () => {
  for (const decision of ["approved", "rejected", "revoked", "owner_approved", ""]) {
    assert.equal(validateFlowApprovalSubmission({ workflowId: "workflow-1", decision }).ok, false, decision);
  }
});

test("Flow rejects malformed IDs and oversized notes", () => {
  assert.equal(validateFlowApprovalSubmission({ workflowId: "", decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: "   ", decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: 12, decision: "submitted" }).ok, false);
  assert.equal(validateFlowApprovalSubmission({ workflowId: "workflow-1", decision: "submitted", note: "x".repeat(2001) }).ok, false);
});

test("Flow never coerces non-string notes", () => {
  assert.equal(validateFlowApprovalSubmission({ workflowId: "workflow-1", decision: "submitted", note: 7 }).ok, false);
});

test("Flow rejects accessor-backed submission fields without invoking getters", () => {
  let getterCalls = 0;
  const input = { decision: "submitted" };
  Object.defineProperty(input, "workflowId", {
    enumerable: true,
    get() { getterCalls += 1; throw new Error("must not execute"); },
  });
  assert.equal(validateFlowApprovalSubmission(input).ok, false);
  assert.equal(getterCalls, 0);
});

test("Flow requires own enumerable data fields and rejects symbol or unknown keys", () => {
  const inherited = Object.create({ workflowId: "workflow-1" });
  inherited.decision = "submitted";
  assert.equal(validateFlowApprovalSubmission(inherited).ok, false);

  const symbolField = { workflowId: "workflow-1", decision: "submitted" };
  symbolField[Symbol("unexpected")] = "value";
  assert.equal(validateFlowApprovalSubmission(symbolField).ok, false);

  assert.equal(validateFlowApprovalSubmission({
    workflowId: "workflow-1", decision: "submitted", unexpected: true,
  }).ok, false);
});

test("Flow accepts a null-prototype record with own data properties", () => {
  const input = Object.assign(Object.create(null), {
    workflowId: " workflow-1 ", decision: "submitted", note: "Review this.",
  });
  assert.deepEqual(validateFlowApprovalSubmission(input), {
    ok: true, value: { workflowId: "workflow-1", note: "Review this." },
  });
});
