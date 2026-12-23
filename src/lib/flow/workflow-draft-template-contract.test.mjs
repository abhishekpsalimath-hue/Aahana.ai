import test from "node:test";
import assert from "node:assert/strict";
import { createWorkflowDraft } from "./workflow-draft.mjs";
import { FLOW_LIMITS, validateWorkflow } from "./workflow-model.mjs";

const starters = [
  ["enquiries", "Handle new customer enquiries and follow up"],
  ["invoice", "Review supplier invoices"],
  ["daily", "Prepare a daily report every morning"],
  ["inventory", "Run a cycle count and review stock variance"],
  ["onboarding", "Create new employee onboarding"],
  ["support", "Triage customer support tickets"],
  ["content", "Prepare social post content review and approval"],
  ["incident", "Coordinate incident response and escalation"],
];

test("FL-008 each starter has a stable template ID and deterministic step definition", () => {
  for (const [id, prompt] of starters) {
    const first = createWorkflowDraft(prompt);
    const second = createWorkflowDraft(prompt);
    assert.equal(first.ok, true, id);
    assert.equal(first.workflow.id, id);
    assert.deepEqual(second.workflow, first.workflow);
    assert.deepEqual(second.explanations, first.explanations);
    assert.equal(validateWorkflow(first.workflow).valid, true);
  }
});

test("FL-008 every step has exactly one matching explanation and a stable sequence", () => {
  for (const [id, prompt] of starters) {
    const draft = createWorkflowDraft(prompt);
    assert.equal(draft.workflow.steps.length, draft.explanations.length, id);
    draft.workflow.steps.forEach((step, index) => {
      const explanation = draft.explanations[index];
      assert.equal(explanation.stepId, step.id);
      assert.equal(explanation.sequence, index + 1);
      assert.equal(explanation.label, step.label);
      assert.ok(explanation.explanation.trim().length > 0);
    });
  }
});

test("FL-008 starter definitions expose only allowlisted step types and action operations", () => {
  const allowedTypes = new Set(["trigger", "action", "approval"]);
  for (const [id, prompt] of starters) {
    const draft = createWorkflowDraft(prompt);
    for (const step of draft.workflow.steps) {
      assert.ok(allowedTypes.has(step.type), id + ":" + step.id);
      const keys = Object.keys(step).sort();
      const expected = step.type === "action"
        ? ["id", "label", "operation", "type"]
        : ["id", "label", "type"];
      assert.deepEqual(keys, expected);
      if (step.type === "action") assert.ok(FLOW_LIMITS.operations.includes(step.operation));
    }
    assert.equal(draft.workflow.steps[0].type, "trigger");
    assert.equal(draft.workflow.steps.at(-1).type, "approval");
  }
});

test("FL-008 template drafts explicitly declare no side effects or executable actions", () => {
  for (const [, prompt] of starters) {
    const draft = createWorkflowDraft(prompt);
    assert.equal(draft.externalSideEffects, false);
    assert.equal(draft.executionEnabled, false);
    assert.equal(draft.validation.valid, true);
    assert.ok(draft.workflow.steps.every((step) => !Object.hasOwn(step, "url") && !Object.hasOwn(step, "callback")));
  }
});
