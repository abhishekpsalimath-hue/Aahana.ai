import test from "node:test";
import assert from "node:assert/strict";
import { createDryRunPlan, FLOW_LIMITS, validateWorkflow } from "./workflow-model.mjs";

const workflowFor = (operation) => ({
  id: "approval-gate",
  name: "Approval gate",
  steps: [
    { id: "start", type: "trigger", label: "Start" },
    { id: "prepare", type: "action", label: "Prepare", operation },
    { id: "review", type: "approval", label: "Human approval" },
  ],
});

test("FL-005 every operation requiring human review validates only with a final approval step", () => {
  assert.ok(FLOW_LIMITS.approvalRequiredOperations.length > 0);
  for (const operation of FLOW_LIMITS.approvalRequiredOperations) {
    const withApproval = workflowFor(operation);
    assert.deepEqual(validateWorkflow(withApproval), { valid: true, errors: [] });

    const withoutApproval = workflowFor(operation);
    withoutApproval.steps.pop();
    withoutApproval.steps.push({
      id: "finish",
      type: "action",
      label: "Continue",
      operation: "capture_event",
    });
    const result = validateWorkflow(withoutApproval);
    assert.equal(result.valid, false, "expected approval requirement for " + operation);
    assert.ok(result.errors.some((error) => error.includes("final human approval gate")));
    assert.ok(result.errors.some((error) => error.includes("end with a human approval gate")));
  }
});

test("FL-005 dry-run plan pauses at human approval and never performs external side effects", () => {
  for (const operation of FLOW_LIMITS.approvalRequiredOperations) {
    const plan = createDryRunPlan(workflowFor(operation));
    assert.equal(plan.ok, true);
    assert.equal(plan.externalSideEffects, false);
    assert.equal(plan.steps.at(-1).status, "awaiting-human-approval");
    assert.ok(plan.steps.slice(0, -1).every((step) => step.status === "simulated"));
  }
});

test("FL-005 invalid approval workflow returns no executable steps", () => {
  const invalid = workflowFor(FLOW_LIMITS.approvalRequiredOperations[0]);
  invalid.steps.pop();
  invalid.steps.push({ id: "finish", type: "action", label: "Finish", operation: "capture_event" });
  const plan = createDryRunPlan(invalid);
  assert.equal(plan.ok, false);
  assert.equal(plan.externalSideEffects, false);
  assert.deepEqual(plan.steps, []);
});
