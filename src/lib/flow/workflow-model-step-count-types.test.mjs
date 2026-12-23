import test from "node:test";
import assert from "node:assert/strict";
import { validateWorkflow } from "./workflow-model.mjs";

const makeWorkflow = (count) => ({
  id: "step-boundary",
  name: "Step boundary",
  steps: Array.from({ length: count }, (_, index) => {
    if (index === 0) return { id: "start", type: "trigger", label: "Start" };
    if (index === count - 1) return { id: "review", type: "approval", label: "Human review" };
    return { id: "action-" + index, type: "action", label: "Capture event", operation: "capture_event" };
  }),
});

test("FL-003 accepts the minimum valid two-step trigger and approval workflow", () => {
  assert.deepEqual(validateWorkflow(makeWorkflow(2)), { valid: true, errors: [] });
});

test("FL-003 accepts the maximum of thirty supported steps", () => {
  assert.deepEqual(validateWorkflow(makeWorkflow(30)), { valid: true, errors: [] });
});

test("FL-003 rejects one-step and thirty-one-step workflows", () => {
  for (const count of [1, 31]) {
    const result = validateWorkflow(makeWorkflow(count));
    assert.equal(result.valid, false, "expected rejection for " + count + " steps");
    assert.ok(result.errors.some((error) => error.includes("between 2 and 30")));
  }
});

test("FL-003 accepts only trigger, action and approval step types in their required positions", () => {
  const valid = makeWorkflow(3);
  assert.deepEqual(validateWorkflow(valid), { valid: true, errors: [] });

  const unsupported = makeWorkflow(3);
  unsupported.steps[1] = { id: "middle", type: "condition", label: "Condition" };
  const result = validateWorkflow(unsupported);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("unsupported type")));
});
