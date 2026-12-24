import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../app/flow/flow-workspace.jsx", import.meta.url), "utf8");

test("approval and persisted dry-run actions require the exact saved workflow snapshot", () => {
  assert.match(source, /workflowFingerprint=JSON\.stringify\(\{id:workflowId,name:workflowName,steps:workflowSteps\}\)/);
  assert.match(source, /savedWorkflowIsCurrent=Boolean\(savedWorkflowId&&savedWorkflowFingerprint===workflowFingerprint\)/);
  assert.match(source, /if\(!savedWorkflowIsCurrent\)\{setPersistenceMessage\("Save the exact current workflow revision/);
  assert.match(source, /disabled=\{busy\|\|!savedWorkflowIsCurrent\} onClick=\{\(\)=>submitApproval\(\)\}/);
  assert.match(source, /disabled=\{busy\|\|!savedWorkflowIsCurrent\} onClick=\{\(\)=>persistDryRun/);
});

test("saving a new workflow revision invalidates the previous dry-run retry key", () => {
  const saveWorkflow = source.slice(source.indexOf("async function saveWorkflow()"), source.indexOf("async function submitApproval"));
  const fingerprintUpdate = saveWorkflow.indexOf("setSavedWorkflowFingerprint(JSON.stringify({id:data.workflow.workflow_key,name:data.workflow.name,steps:data.workflow.definition.steps||[]}))");
  const retryKeyReset = saveWorkflow.indexOf("pendingRunKey.current=null");
  assert.ok(fingerprintUpdate >= 0, "saving must record the exact persisted workflow fingerprint");
  assert.ok(retryKeyReset > fingerprintUpdate, "saving a new revision must invalidate the previous dry-run retry key after persistence");
});

test("Flow restores and displays persisted approvals and dry-run history", () => {
  assert.match(source, /fetch\("\/api\/flow\/runs"\)/);
  assert.match(source, /fetch\("\/api\/flow\/approvals"\)/);
  assert.match(source, /Saved Flow execution history/);
  assert.match(source, /history\.approvals\.slice\(0,8\)/);
  assert.match(source, /history\.runs\.slice\(0,8\)/);
});


test("Flow dry-run retries are bound to the exact saved workflow revision", async () => {
  assert.match(source, /savedWorkflowRevision/);
  assert.match(source, /expectedRevision:savedWorkflowRevision/);
  const route = await readFile(new URL("../../app/api/flow/runs/route.js", import.meta.url), "utf8");
  assert.match(route, /workflow\.revision !== expectedRevision/);
  assert.match(route, /existingRun\.workflow_revision !== expectedRevision/);
});


test("Flow and Shield mutation endpoints bound JSON bodies before parsing", async () => {
  const routes = [
    "../../app/api/flow/runs/route.js",
    "../../app/api/flow/approvals/route.js",
    "../../app/api/shield/reviewers/route.js",
    "../../app/api/shield/verify/route.js",
  ];
  for (const routePath of routes) {
    const route = await readFile(new URL(routePath, import.meta.url), "utf8");
    assert.match(route, /readBoundedJsonRequest\(request, 16 \* 1024\)/, routePath);
    assert.match(route, /if \(!parsedBody\.ok\)/, routePath);
    assert.doesNotMatch(route, /request\.json\(\)/, routePath);
  }
});


test("Flow workspace exposes review-request submission but no client-side approval or rejection controls", () => {
  assert.match(source, /onClick=\{\(\)=>submitApproval\(\)\}/);
  assert.doesNotMatch(source, /submitApproval\("approved"\)/);
  assert.doesNotMatch(source, /submitApproval\("rejected"\)/);
});

test("Flow restores any saved account workflow and validates its saved definition before selection", async () => {
  assert.match(source, /const workflows=Array\.isArray\(data\.workflows\)\?data\.workflows:\[\]/);
  assert.match(source, /workflows\.find\(x=>x\.workflow_key==="enquiries"\)\|\|workflows\[0\]/);
  assert.match(source, /function restoreSavedWorkflow\(id\)/);
  assert.match(source, /const validation=validateWorkflow\(candidate\)/);
  assert.match(source, /savedWorkflows\.map\(item=>/);
  assert.match(source, /setSavedWorkflowRevision\(saved\.revision\)/);
  assert.match(source, /setSavedWorkflows\(current=>\[data\.workflow,/);
  const route = await readFile(new URL("../../app/api/flow/workflows/route.js", import.meta.url), "utf8");
  assert.match(route, /\.eq\("user_id", user\.id\)/);
  assert.match(route, /\.limit\(100\)/);
});

test("Flow exposes a visible keyboard focus indicator on every primary interactive surface", async () => {
  const css = await readFile(new URL("../../app/flow/flow.module.css", import.meta.url), "utf8");
  for (const selector of [".prompt button:focus-visible", ".prompt input:focus-visible", ".card:focus-visible", ".cardOn:focus-visible", ".builderActions button:focus-visible", ".builderActions select:focus-visible", ".addStep button:focus-visible", ".addStep input:focus-visible", ".addStep select:focus-visible", ".canvas footer button:focus-visible", ".draft button:focus-visible"]) {
    assert.ok(css.includes(selector), `Missing keyboard focus rule: ${selector}`);
  }
  assert.match(css, /outline:2px solid #bca0ec;outline-offset:3px/);\n  assert.match(css, /:focus-visible[^}]*outline:2px solid #bca0ec;outline-offset:2px/);
});


test("Flow client approval submission has no caller-controlled decision", () => {
  const start = source.indexOf("async function submitApproval()");
  const end = source.indexOf("const [workflowMeta", start);
  assert.ok(start >= 0, "review submission must expose a zero-argument function");
  const submit = source.slice(start, end);
  assert.match(submit, /decision:"submitted"/);
  assert.doesNotMatch(submit, /decision\s*,/);
  assert.doesNotMatch(submit, /function submitApproval\([^)]/);
  assert.match(submit, /Review requested for this workflow revision/);
});
