import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const [route, model] = await Promise.all([
  readFile(new URL("src/app/api/flow/runs/route.js", root), "utf8"),
  readFile(new URL("src/lib/flow/workflow-model.mjs", root), "utf8"),
]);

test("FL-009 dry-run authority is scoped to the authenticated owner and requested saved workflow", () => {
  assert.match(route, /supabase\.auth\.getUser\(\)/);
  assert.match(route, /\.eq\("id", workflowId\)\.eq\("user_id", user\.id\)/);
  assert.match(route, /workflow\.revision !== expectedRevision/);
});

test("FL-009 planner input and persisted snapshots come only from the fetched saved definition", () => {
  assert.match(route, /createDryRunPlan\(workflow\.definition\)/);
  assert.match(route, /input_snapshot:\s*workflow\.definition/);
  assert.match(route, /result_snapshot:\s*plan/);
  assert.doesNotMatch(route, /createDryRunPlan\(\s*body\./);
  assert.doesNotMatch(route, /result_snapshot:\s*body\./);
  assert.doesNotMatch(route, /input_snapshot:\s*body\./);
});

test("FL-009 the server-side planner revalidates the saved workflow before producing a dry-run", () => {
  assert.match(model, /export function createDryRunPlan\(workflow\)/);
  const planner = model.slice(model.indexOf("export function createDryRunPlan"));
  assert.match(planner, /validateWorkflow\(workflow\)/);
  assert.match(planner, /externalSideEffects:\s*false/);
  assert.match(planner, /status:\s*step\.type === "approval" \? "awaiting-human-approval" : "simulated"/);
});
