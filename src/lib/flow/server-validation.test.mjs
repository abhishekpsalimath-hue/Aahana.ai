import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const [runRoute, workflowRoute, model, idempotencyMigration, flowWorkspace, runEligibility] = await Promise.all([
  readFile(new URL("src/app/api/flow/runs/route.js", root), "utf8"),
  readFile(new URL("src/app/api/flow/workflows/route.js", root), "utf8"),
  readFile(new URL("src/lib/flow/workflow-model.mjs", root), "utf8"),
  readFile(new URL("supabase/migrations/20261205203741_flow_dry_run_idempotency.sql", root), "utf8"),
  readFile(new URL("src/app/flow/flow-workspace.jsx", root), "utf8"),
  readFile(new URL("src/lib/flow/workflow-run-eligibility.mjs", root), "utf8"),
]);

test("Flow dry-run history is recomputed from the persisted workflow on the server", () => {
  assert.match(runRoute, /createPersistedWorkflowDryRun\(workflow\)/);
  assert.match(runRoute, /workflow_key,name,revision,definition/);
  assert.doesNotMatch(runRoute, /createDryRunPlan\(workflow\.definition\)/);
  assert.match(runEligibility, /definition\.id !== fields\.workflow_key/);
  assert.match(runEligibility, /definition\.name !== fields\.name/);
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

test("Flow dry-run retries reuse a unique account-scoped request identity", () => {
  assert.match(idempotencyMigration, /unique index if not exists flow_execution_runs_user_idempotency_key/);
  assert.match(runRoute, /\.eq\("idempotency_key", idempotencyKey\)/);
  assert.match(runRoute, /replayed:\s*true/);
  assert.match(flowWorkspace, /pendingRunKey\.current/);
  assert.match(flowWorkspace, /idempotencyKey:requestIdentity\.key/);
});
