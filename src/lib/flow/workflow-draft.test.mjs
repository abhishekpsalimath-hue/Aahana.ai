import test from "node:test";
import assert from "node:assert/strict";
import { createWorkflowDraft } from "./workflow-draft.mjs";
import { suggestWorkflowTemplate } from "./workflow-planner.mjs";
import { validateWorkflow } from "./workflow-model.mjs";

const cases = [
  ["inventory", "Run a cycle count and review stock variance"],
  ["onboarding", "Create new employee onboarding"],
  ["support", "Triage customer support tickets"],
  ["content", "Prepare social post content review and approval"],
  ["incident", "Coordinate incident response and escalation"],
  ["invoice", "Review supplier invoices"],
  ["daily", "Prepare a daily report every morning"],
  ["enquiries", "Handle new customer enquiries and follow up"],
];

test("Flow recognizes eight distinct workflow families without guessing ambiguous requests", () => {
  for (const [templateId, prompt] of cases) {
    const result = suggestWorkflowTemplate(prompt);
    assert.equal(result.matched, true, prompt);
    assert.equal(result.templateId, templateId, prompt);
  }
  assert.equal(suggestWorkflowTemplate("do something useful").matched, false);
  assert.equal(suggestWorkflowTemplate("invoice and inventory").matched, false);
});

test("every starter produces a validated workflow with a human approval gate", () => {
  for (const [templateId, prompt] of cases) {
    const result = createWorkflowDraft(prompt);
    assert.equal(result.ok, true, prompt);
    assert.equal(result.workflow.id, templateId);
    assert.equal(validateWorkflow(result.workflow).valid, true);
    assert.equal(result.workflow.steps[0].type, "trigger");
    assert.equal(result.workflow.steps.at(-1).type, "approval");
    assert.equal(result.externalSideEffects, false);
    assert.equal(result.executionEnabled, false);
  }
});

test("approval-sensitive operations always remain behind a final human approval gate", () => {
  for (const [, prompt] of cases) {
    const result = createWorkflowDraft(prompt);
    if (!result.ok) continue;
    const needsApproval = result.workflow.steps.some(step =>
      step.type === "action" && ["prepare_draft", "notify_owner"].includes(step.operation)
    );
    if (needsApproval) assert.equal(result.workflow.steps.at(-1).type, "approval");
  }
});

test("workflow request size and invalid input are bounded", () => {
  assert.equal(createWorkflowDraft("").ok, false);
  assert.equal(createWorkflowDraft("x".repeat(501)).ok, false);
  assert.equal(createWorkflowDraft(null).ok, false);
});

test("draft creation strips control characters before planning and exposes only normalized request text", () => {
  const raw = "Run a cycle\u0000count\u0007 and review stock variance";
  const result = createWorkflowDraft(raw);
  assert.equal(result.ok, true);
  assert.equal(result.workflow.id, "inventory");
  assert.equal(result.requestSummary, "Run a cycle count and review stock variance");
  assert.equal(/[\u0000-\u001f\u007f]/.test(result.requestSummary), false);
  assert.equal(result.executionEnabled, false);
  assert.equal(result.externalSideEffects, false);
});

test("control-character-only requests cannot produce an executable workflow draft", () => {
  const result = createWorkflowDraft("\u0000\u0007\u001f");
  assert.equal(result.ok, false);
  assert.equal(result.workflow, null);
  assert.equal(result.executionEnabled, undefined);
  assert.equal(result.externalSideEffects, undefined);
});
