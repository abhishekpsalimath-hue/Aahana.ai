import test from "node:test";
import assert from "node:assert/strict";
import { suggestWorkflowTemplate } from "./workflow-planner.mjs";

test("FL-006 assigns low confidence to one matching phrase and moderate to multiple matches", () => {
  assert.equal(suggestWorkflowTemplate("Review this invoice").confidence, "low");
  assert.equal(suggestWorkflowTemplate("Send a daily report every morning").confidence, "moderate");
});

test("FL-006 normalizes case and punctuation without changing the stable intent ID", () => {
  const result = suggestWorkflowTemplate("INVOICE!!! please review");
  assert.equal(result.matched, true);
  assert.equal(result.templateId, "invoice");
});

test("FL-006 returns stable deterministic suggestions and deterministic tie fallback", () => {
  const request = "Coordinate new employee induction";
  assert.deepEqual(suggestWorkflowTemplate(request), suggestWorkflowTemplate(request));

  const ambiguous = suggestWorkflowTemplate("invoice inventory");
  assert.equal(ambiguous.matched, false);
  assert.equal(ambiguous.templateId, null);
  assert.equal(ambiguous.confidence, "none");
  assert.match(ambiguous.reason, /no workflow was generated/i);
});

test("FL-006 safely falls back for unsupported, empty and malformed requests", () => {
  for (const request of ["build a rocket ship", "", "   ", null, 42]) {
    const result = suggestWorkflowTemplate(request);
    assert.equal(result.matched, false);
    assert.equal(result.templateId, null);
    assert.equal(result.confidence, "none");
    assert.ok(result.reason.length > 0);
  }
});
