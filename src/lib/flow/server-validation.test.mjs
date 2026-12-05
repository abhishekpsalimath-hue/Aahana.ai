import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const [runRoute, workflowRoute, model] = await Promise.all([
  readFile(new URL("src/app/api/flow/runs/route.js", root), "utf8"),
  readFile(new URL("src/app/api/flow/workflows/route.js", root), "utf8"),
  readFile(new URL("src/lib/flow/workflow-model.mjs", root), "utf8"),
]);

test("Flow dry-run history is recomputed from the persisted workflow on the server", () => {
  assert.match(runRoute, /createDryRunPlan\(workflow\.definition\)/);
  assert.match(runRoute, /const status = plan\.ok \? "succeeded" : "blocked"/);
  assert.match(runRoute, /result_snapshot:\s*plan/);
  assert.doesNotMatch(runRoute, /const \{ workflowId, result/);
});

test("Flow workflow persistence validates the exact definition and identity", () => {
  assert.match(workflowRoute, /validateWorkflow\(definition\)/);
  assert.match(workflowRoute, /definition\.id !== workflowKey/);
  assert.match(workflowRoute, /definition\.name !== name\.trim\(\)/);
  assert.match(model, /export function validateWorkflow/);
});
