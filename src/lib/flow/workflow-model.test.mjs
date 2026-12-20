import test from "node:test";
import assert from "node:assert/strict";
import { validateWorkflow } from "./workflow-model.mjs";

const validWorkflow = () => ({
  id: "daily-check",
  name: "Daily check",
  steps: [
    { id: "start", type: "trigger", label: "Start" },
    { id: "review", type: "approval", label: "Human review" },
  ],
});

test("FL-001 accepts the exact supported top-level workflow keys", () => {
  assert.deepEqual(validateWorkflow(validWorkflow()), { valid: true, errors: [] });
});

test("FL-001 rejects extra string and symbol top-level keys", () => {
  const withExtra = { ...validWorkflow(), executable: true };
  assert.equal(validateWorkflow(withExtra).valid, false);

  const withSymbol = validWorkflow();
  withSymbol[Symbol("unexpected")] = "value";
  assert.equal(validateWorkflow(withSymbol).valid, false);
});

test("FL-001 rejects custom-prototype workflow objects", () => {
  const inherited = Object.assign(Object.create({ inherited: true }), validWorkflow());
  assert.equal(validateWorkflow(inherited).valid, false);
});

test("FL-001 rejects accessor properties without invoking their getters", () => {
  const workflow = validWorkflow();
  let getterCalls = 0;
  Object.defineProperty(workflow, "name", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return "unexpected";
    },
  });

  assert.equal(validateWorkflow(workflow).valid, false);
  assert.equal(getterCalls, 0);
});
