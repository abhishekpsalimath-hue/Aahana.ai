import test from "node:test";
import assert from "node:assert/strict";
import { filterValidSavedWorkflows } from "../src/lib/flow/saved-workflow-read.mjs";

function row(overrides = {}) {
  const definition = {
    id: "enquiries",
    name: "New enquiry follow-up",
    steps: [
      { id: "start", type: "trigger", label: "Enquiry received" },
      { id: "prepare", type: "action", operation: "prepare_draft", label: "Prepare response" },
      { id: "approval", type: "approval", label: "Human approval" },
    ],
  };
  return {
    id: "row-1",
    workflow_key: "enquiries",
    name: "New enquiry follow-up",
    definition,
    status: "draft",
    revision: 2,
    created_at: "2026-12-24T00:00:00.000Z",
    updated_at: "2026-12-24T01:00:00.000Z",
    ...overrides,
  };
}

test("saved workflow reads retain valid definitions and metadata", () => {
  const result = filterValidSavedWorkflows([row()]);
  assert.equal(result.invalidWorkflowCount, 0);
  assert.equal(result.workflows.length, 1);
  assert.equal(result.workflows[0].definition.steps.length, 3);
  assert.equal(result.workflows[0].revision, 2);
});

test("saved workflow reads exclude invalid definitions and report the rejected count", () => {
  const invalidSteps = row({ definition: { id: "enquiries", name: "New enquiry follow-up", steps: [] } });
  const mismatchedKey = row({ workflow_key: "other" });
  const mismatchedName = row({ name: "Renamed outside definition" });
  const invalidRevision = row({ revision: 0 });
  const result = filterValidSavedWorkflows([row(), invalidSteps, mismatchedKey, mismatchedName, invalidRevision]);
  assert.equal(result.workflows.length, 1);
  assert.equal(result.invalidWorkflowCount, 4);
});

test("saved workflow reads reject accessor-backed rows without invoking getters", () => {
  let getterCalls = 0;
  const input = row();
  Object.defineProperty(input, "workflow_key", {
    enumerable: true,
    get() { getterCalls += 1; throw new Error("must not execute"); },
  });
  const result = filterValidSavedWorkflows([input]);
  assert.equal(result.workflows.length, 0);
  assert.equal(result.invalidWorkflowCount, 1);
  assert.equal(getterCalls, 0);
});

test("saved workflow reads fail closed for malformed collections and inherited rows", () => {
  assert.deepEqual(filterValidSavedWorkflows(null), { workflows: [], invalidWorkflowCount: 0 });
  const inherited = Object.assign(Object.create({ id: "inherited" }), row());
  const result = filterValidSavedWorkflows([inherited]);
  assert.equal(result.workflows.length, 0);
  assert.equal(result.invalidWorkflowCount, 1);
});

import { readFile } from "node:fs/promises";

const routePath = new URL("../src/app/api/flow/workflows/route.js", import.meta.url);
const workflowRoute = await readFile(routePath, "utf8");

test("authenticated workflow GET applies the saved-row filter before returning data", () => {
  assert.match(workflowRoute, /filterValidSavedWorkflows\(data \|\| \[\]\)/);
  assert.match(workflowRoute, /workflows:\s*safeRows\.workflows/);
  assert.match(workflowRoute, /invalidWorkflowCount:\s*safeRows\.invalidWorkflowCount/);
});

test("workflow GET preserves the collection contract and reports only the rejected count", () => {
  assert.match(workflowRoute, /return NextResponse\.json\(\{\s*workflows:\s*safeRows\.workflows,\s*invalidWorkflowCount:\s*safeRows\.invalidWorkflowCount,?\s*\}\)/);
  assert.doesNotMatch(workflowRoute, /invalidRows|rejectedRows|invalidDefinitions/);
  assert.doesNotMatch(workflowRoute, /return NextResponse\.json\(safeRows\)/);
});
