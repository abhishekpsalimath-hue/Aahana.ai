import test from "node:test";
import assert from "node:assert/strict";
import { createWorkflowDraft } from "./workflow-draft.mjs";
import { FLOW_LIMITS } from "./workflow-model.mjs";

const cases = [
  "Run a cycle count and review stock variance",
  "Create new employee onboarding",
  "Triage customer support tickets",
  "Prepare social post content review and approval",
  "Coordinate incident response and escalation",
  "Review supplier invoices",
  "Prepare a daily report every morning",
  "Handle new customer enquiries and follow up",
];

test("starter explanations map one-to-one to the ordered workflow steps", () => {
  for (const prompt of cases) {
    const result = createWorkflowDraft(prompt);
    assert.equal(result.ok, true, prompt);
    assert.equal(result.explanations.length, result.workflow.steps.length, prompt);
    result.workflow.steps.forEach((step, index) => {
      const explanation = result.explanations[index];
      assert.equal(explanation.stepId, step.id, prompt);
      assert.equal(explanation.sequence, index + 1, prompt);
      assert.equal(explanation.label, step.label, prompt);
      assert.equal(typeof explanation.explanation, "string", prompt);
      assert.ok(explanation.explanation.trim().length > 0, prompt);
    });
  }
});

test("starter operations remain within the documented allowlist", () => {
  for (const prompt of cases) {
    const result = createWorkflowDraft(prompt);
    assert.equal(result.ok, true, prompt);
    for (const step of result.workflow.steps) {
      if (step.type === "action") assert.ok(FLOW_LIMITS.operations.includes(step.operation), step.operation);
    }
  }
});

test("draft creation sanitizes control characters and collapses whitespace before planning", () => {
  const result = createWorkflowDraft("Review\u0000   supplier\n invoices");
  assert.equal(result.ok, true);
  assert.equal(result.requestSummary, "Review supplier invoices");
  assert.equal(result.externalSideEffects, false);
  assert.equal(result.executionEnabled, false);
});

test("separate draft requests cannot mutate the shared starter definitions", () => {
  const first = createWorkflowDraft("Review supplier invoices");
  const second = createWorkflowDraft("Review supplier invoices");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  first.workflow.steps[0].label = "Mutated by caller";
  first.explanations[0].label = "Mutated explanation";
  const third = createWorkflowDraft("Review supplier invoices");
  assert.equal(second.workflow.steps[0].label, third.workflow.steps[0].label);
  assert.equal(second.explanations[0].label, third.explanations[0].label);
});
