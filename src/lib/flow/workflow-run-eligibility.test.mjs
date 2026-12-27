import test from "node:test";
import assert from "node:assert/strict";
import { createPersistedWorkflowDryRun } from "./workflow-run-eligibility.mjs";

function row(overrides = {}) {
  return {
    id: "row-1",
    workflow_key: "enquiries",
    name: "New enquiry follow-up",
    revision: 3,
    definition: {
      id: "enquiries",
      name: "New enquiry follow-up",
      steps: [
        { id: "start", type: "trigger", label: "Enquiry received" },
        { id: "prepare", type: "action", operation: "prepare_draft", label: "Prepare response" },
        { id: "approval", type: "approval", label: "Human approval" },
      ],
    },
    ...overrides,
  };
}

test("creates a side-effect-free dry-run only when persisted metadata matches its definition", () => {
  const result = createPersistedWorkflowDryRun(row());
  assert.equal(result.ok, true);
  assert.equal(result.plan.ok, true);
  assert.equal(result.plan.externalSideEffects, false);
  assert.equal(result.plan.workflowId, "enquiries");
});

test("keeps invalid workflow definitions as blocked dry-run plans", () => {
  const invalid = row({
    definition: {
      id: "enquiries",
      name: "New enquiry follow-up",
      steps: [],
    },
  });
  const result = createPersistedWorkflowDryRun(invalid);
  assert.equal(result.ok, true);
  assert.equal(result.plan.ok, false);
  assert.equal(result.plan.externalSideEffects, false);
});

test("rejects persisted workflow-key and name mismatches before planning", () => {
  assert.equal(
    createPersistedWorkflowDryRun(row({ workflow_key: "other" })).code,
    "persisted_workflow_metadata_mismatch",
  );
  assert.equal(
    createPersistedWorkflowDryRun(row({ name: "Different name" })).code,
    "persisted_workflow_metadata_mismatch",
  );
});

test("rejects malformed row metadata and invalid revisions", () => {
  for (const value of [
    row({ id: "" }),
    row({ workflow_key: "" }),
    row({ name: " " }),
    row({ revision: 0 }),
    row({ revision: 1.5 }),
  ]) {
    assert.equal(createPersistedWorkflowDryRun(value).ok, false);
  }
});

test("rejects accessor-backed and unsupported persisted fields without invoking getters", () => {
  let getterCalls = 0;
  const accessor = row();
  Object.defineProperty(accessor, "definition", {
    enumerable: true,
    get() {
      getterCalls += 1;
      throw new Error("must not execute");
    },
  });
  assert.equal(createPersistedWorkflowDryRun(accessor).ok, false);
  assert.equal(getterCalls, 0);

  assert.equal(createPersistedWorkflowDryRun({ ...row(), unexpected: true }).ok, false);
  const symbolKeyed = row();
  symbolKeyed[Symbol("unexpected")] = true;
  assert.equal(createPersistedWorkflowDryRun(symbolKeyed).ok, false);
});

test("rejects a definition with unexpected own fields before planning", () => {
  const definition = { ...row().definition, unexpected: true };
  assert.equal(createPersistedWorkflowDryRun(row({ definition })).ok, false);
});
