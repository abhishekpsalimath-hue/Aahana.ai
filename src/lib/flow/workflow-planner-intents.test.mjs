import test from "node:test";
import assert from "node:assert/strict";
import { suggestWorkflowTemplate } from "./workflow-planner.mjs";

const cases = [
  ["customer enquiry", "Capture a new customer enquiry", "enquiries"],
  ["invoice", "Review this invoice", "invoice"],
  ["daily", "Send a daily report every morning", "daily"],
  ["inventory", "Perform a stock count", "inventory"],
  ["onboarding", "Coordinate new employee induction", "onboarding"],
  ["support", "Triage a support ticket", "support"],
];

test("FL-006 deterministically identifies each required workflow intent", () => {
  for (const [label, request, expected] of cases) {
    const first = suggestWorkflowTemplate(request);
    const second = suggestWorkflowTemplate(request);
    assert.equal(first.matched, true, label + " should match");
    assert.equal(first.templateId, expected, label + " should map to its stable intent");
    assert.deepEqual(first, second, label + " should be deterministic");
    assert.ok(["low", "moderate"].includes(first.confidence));
  }
});

test("FL-006 reports low confidence for a single keyword match and moderate for multiple matches", () => {
  assert.equal(suggestWorkflowTemplate("Review this invoice").confidence, "low");
  assert.equal(suggestWorkflowTemplate("Send a daily report every morning").confidence, "moderate");
});

test("FL-006 returns a safe no-match fallback for tied intent scores", () => {
  const result = suggestWorkflowTemplate("invoice inventory");
  assert.equal(result.matched, false);
  assert.equal(result.templateId, null);
  assert.equal(result.confidence, "none");
  assert.match(result.reason, /no workflow was generated/i);
});

test("FL-006 returns a safe fallback for unsupported or empty requests", () => {
  for (const request of ["build a rocket ship", "", "   ", null, 42]) {
    const result = suggestWorkflowTemplate(request);
    assert.equal(result.matched, false);
    assert.equal(result.templateId, null);
    assert.equal(result.confidence, "none");
    assert.ok(result.reason.length > 0);
  }
});

test("FL-006 normalizes case and punctuation before intent matching", () => {
  const result = suggestWorkflowTemplate("INVOICE!!! please review");
  assert.equal(result.matched, true);
  assert.equal(result.templateId, "invoice");
});
