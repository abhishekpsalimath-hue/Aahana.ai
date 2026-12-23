import test from "node:test";
import assert from "node:assert/strict";
import { validateWorkflow } from "./workflow-model.mjs";

const base = () => ({
  id: "type-contract",
  name: "Type contract",
  steps: [
    { id: "start", type: "trigger", label: "Start" },
    { id: "work", type: "action", label: "Capture event", operation: "capture_event" },
    { id: "review", type: "approval", label: "Human review" },
  ],
});

test("FL-004 rejects keys that do not belong to a trigger, action or approval step", () => {
  for (const [index, extra] of [
    [0, { operation: "capture_event" }],
    [1, { unexpected: true }],
    [2, { operation: "capture_event" }],
  ]) {
    const workflow = base();
    Object.assign(workflow.steps[index], extra);
    const result = validateWorkflow(workflow);
    assert.equal(result.valid, false);
    assert.ok(result.errors.length > 0, "rejection should include a validation error");
  }
});

test("FL-004 rejects unsupported action operations", () => {
  const workflow = base();
  workflow.steps[1].operation = "execute_external";
  const result = validateWorkflow(workflow);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("unsupported operation")));
});

test("FL-004 rejects missing action operations", () => {
  const workflow = base();
  delete workflow.steps[1].operation;
  assert.equal(validateWorkflow(workflow).valid, false);
});

test("FL-004 rejects ASCII control characters in workflow names and step labels", () => {
  for (const invalid of ["bad\u0000name", "bad\nname", "bad\u007fname"]) {
    const workflow = base();
    workflow.name = invalid;
    assert.equal(validateWorkflow(workflow).valid, false, "expected name rejection");
  }

  for (const invalid of ["bad\u0000label", "bad\nlabel", "bad\u007flabel"]) {
    const workflow = base();
    workflow.steps[1].label = invalid;
    assert.equal(validateWorkflow(workflow).valid, false, "expected label rejection");
  }
});

test("FL-004 keeps valid type-specific keys and allowlisted operations accepted", () => {
  assert.deepEqual(validateWorkflow(base()), { valid: true, errors: [] });
});
