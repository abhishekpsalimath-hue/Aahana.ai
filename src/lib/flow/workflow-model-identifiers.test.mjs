import test from "node:test";
import assert from "node:assert/strict";
import { validateWorkflow } from "./workflow-model.mjs";

const makeWorkflow = (stepIds = ["start", "review"]) => ({
  id: "identifier-check",
  name: "Identifier check",
  steps: stepIds.map((id, index) => ({
    id,
    type: index === 0 ? "trigger" : "approval",
    label: index === 0 ? "Start" : "Human review",
  })),
});

test("FL-002 accepts the shortest and longest supported step identifiers", () => {
  const shortest = makeWorkflow(["a", "b"]);
  const longest = makeWorkflow(["a".repeat(64), "b".repeat(64)]);
  assert.equal(validateWorkflow(shortest).valid, true);
  assert.equal(validateWorkflow(longest).valid, true);
});

test("FL-002 rejects step identifiers longer than 64 characters", () => {
  const workflow = makeWorkflow(["a".repeat(65), "review"]);
  const result = validateWorkflow(workflow);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("invalid id")));
});

test("FL-002 rejects identifiers outside the approved ASCII pattern", () => {
  for (const invalidId of ["-starts-with-dash", "_starts-with-underscore", "has space", "has.dot", "has/slash", "has\nnewline"]) {
    const result = validateWorkflow(makeWorkflow([invalidId, "review"]));
    assert.equal(result.valid, false, "expected rejection for " + JSON.stringify(invalidId));
    assert.ok(result.errors.some((error) => error.includes("invalid id")));
  }
});

test("FL-002 rejects duplicate identifiers across workflow steps", () => {
  const result = validateWorkflow(makeWorkflow(["same-step", "same-step"]));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("duplicate id")));
});

test("FL-002 accepts distinct identifiers with approved separators", () => {
  const result = validateWorkflow(makeWorkflow(["step_1", "step-2"]));
  assert.deepEqual(result, { valid: true, errors: [] });
});
