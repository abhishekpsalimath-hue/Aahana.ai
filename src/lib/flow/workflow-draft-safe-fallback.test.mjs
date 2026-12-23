import test from "node:test";
import assert from "node:assert/strict";
import { createWorkflowDraft } from "./workflow-draft.mjs";

test("FL-007 ambiguous requests return a clarification and no workflow draft", () => {
  for (const request of ["invoice and inventory", "support ticket and employee onboarding"]) {
    const result = createWorkflowDraft(request);
    assert.equal(result.ok, false);
    assert.equal(result.workflow, null);
    assert.deepEqual(result.explanations, []);
    assert.match(result.reason, /no clear starter|choose a template/i);
  }
});

test("FL-007 unsupported requests never become workflow drafts", () => {
  for (const request of ["build a rocket ship", "make everything automatic"]) {
    const result = createWorkflowDraft(request);
    assert.equal(result.ok, false);
    assert.equal(result.workflow, null);
    assert.deepEqual(result.explanations, []);
    assert.match(result.reason, /no clear starter/i);
  }
});

test("FL-007 a matched request remains a non-executable draft pending human review", () => {
  const result = createWorkflowDraft("Review a supplier invoice");
  assert.equal(result.ok, true);
  assert.ok(result.workflow);
  assert.equal(result.externalSideEffects, false);
  assert.equal(result.executionEnabled, false);
  assert.equal(result.workflow.steps.at(-1).type, "approval");
  assert.ok(result.explanations.length > 0);
});
