import test from "node:test";
import assert from "node:assert/strict";
import {
  createDryRunPlan,
  parseWorkflowExport,
  validateWorkflow,
} from "../src/lib/flow/workflow-model.mjs";

function workflow(overrides = {}) {
  return {
    id: "inventory",
    name: "Inventory review",
    steps: [
      { id: "start", type: "trigger", label: "Count reported" },
      { id: "check", type: "action", operation: "validate_fields", label: "Validate count" },
      { id: "approval", type: "approval", label: "Human review" },
    ],
    ...overrides,
  };
}

test("workflow validation accepts plain and null-prototype data records", () => {
  const value = Object.assign(Object.create(null), workflow());
  value.steps = workflow().steps.map((step) => Object.assign(Object.create(null), step));
  assert.equal(validateWorkflow(value).valid, true);
});

test("workflow validation rejects inherited, symbol and unsupported own keys", () => {
  const inherited = Object.assign(Object.create({ hidden: true }), workflow());
  assert.equal(validateWorkflow(inherited).valid, false);

  const symbolKeyed = workflow();
  symbolKeyed[Symbol("unexpected")] = true;
  assert.equal(validateWorkflow(symbolKeyed).valid, false);

  assert.equal(validateWorkflow(workflow({ unexpected: true })).valid, false);
});

test("workflow validation rejects accessor properties without invoking getters", () => {
  let getterCalls = 0;
  const value = workflow();
  Object.defineProperty(value, "name", {
    enumerable: true,
    get() {
      getterCalls += 1;
      throw new Error("getter must not execute");
    },
  });
  assert.equal(validateWorkflow(value).valid, false);
  assert.equal(getterCalls, 0);
});

test("workflow validation rejects sparse and augmented step arrays", () => {
  const sparse = workflow();
  sparse.steps = [sparse.steps[0], , sparse.steps[2]];
  assert.equal(validateWorkflow(sparse).valid, false);

  const augmented = workflow();
  augmented.steps.extra = true;
  assert.equal(validateWorkflow(augmented).valid, false);
});

test("workflow validation rejects duplicate IDs, invalid ordering and control characters", () => {
  const duplicate = workflow();
  duplicate.steps[1] = { ...duplicate.steps[1], id: "start" };
  assert.equal(validateWorkflow(duplicate).valid, false);

  const misplacedTrigger = workflow();
  misplacedTrigger.steps[1] = { id: "middle", type: "trigger", label: "Second trigger" };
  assert.equal(validateWorkflow(misplacedTrigger).valid, false);

  assert.equal(validateWorkflow(workflow({ name: "Inventory\u0000review" })).valid, false);
});

test("dry-run plans are deterministic and explicitly side-effect free", () => {
  const first = createDryRunPlan(workflow());
  const second = createDryRunPlan(workflow());
  assert.deepEqual(first, second);
  assert.equal(first.ok, true);
  assert.equal(first.externalSideEffects, false);
  assert.deepEqual(first.steps.map((step) => step.status), [
    "simulated",
    "simulated",
    "awaiting-human-approval",
  ]);
});

test("workflow export parser accepts canonical exports and freezes returned data", () => {
  const parsed = parseWorkflowExport({
    format: "aahana-flow-workflow",
    version: 1,
    exportedAt: "2026-12-26T00:00:00.000Z",
    workflow: workflow(),
  });
  assert.equal(parsed.valid, true);
  assert.equal(Object.isFrozen(parsed.workflow), true);
  assert.equal(Object.isFrozen(parsed.workflow.steps), true);
  assert.equal(Object.isFrozen(parsed.workflow.steps[0]), true);
});

test("workflow export parser rejects accessor, extra-key and noncanonical timestamp payloads", () => {
  let getterCalls = 0;
  const accessor = {
    format: "aahana-flow-workflow",
    version: 1,
    exportedAt: "2026-12-26T00:00:00.000Z",
    workflow: workflow(),
  };
  Object.defineProperty(accessor, "workflow", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return workflow();
    },
  });
  assert.equal(parseWorkflowExport(accessor).valid, false);
  assert.equal(getterCalls, 0);

  assert.equal(parseWorkflowExport({
    format: "aahana-flow-workflow",
    version: 1,
    exportedAt: "2026-12-26T00:00:00.000Z",
    workflow: workflow(),
    unexpected: true,
  }).valid, false);

  assert.equal(parseWorkflowExport({
    format: "aahana-flow-workflow",
    version: 1,
    exportedAt: "2026-12-26",
    workflow: workflow(),
  }).valid, false);
});
