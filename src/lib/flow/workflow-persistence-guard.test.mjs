import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../app/flow/flow-workspace.jsx", import.meta.url), "utf8");

test("approval and persisted dry-run actions require the exact saved workflow snapshot", () => {
  assert.match(source, /workflowFingerprint=JSON\.stringify\(\{id:workflowId,name:workflowName,steps:workflowSteps\}\)/);
  assert.match(source, /savedWorkflowIsCurrent=Boolean\(savedWorkflowId&&savedWorkflowFingerprint===workflowFingerprint\)/);
  assert.match(source, /if\(!savedWorkflowIsCurrent\)\{setPersistenceMessage\("Save the exact current workflow revision/);
  assert.match(source, /disabled=\{busy\|\|!savedWorkflowIsCurrent\} onClick=\{submitApproval\}/);
  assert.match(source, /disabled=\{busy\|\|!savedWorkflowIsCurrent\} onClick=\{\(\)=>persistDryRun/);
});

test("saving a new workflow revision invalidates the previous dry-run retry key", () => {
  const fingerprintUpdate = source.indexOf("setSavedWorkflowFingerprint(JSON.stringify({id:data.workflow.workflow_key,name:data.workflow.name,steps:data.workflow.definition.steps||[]}));");
  const retryKeyReset = source.indexOf("pendingRunKey.current=null", fingerprintUpdate);
  assert.notEqual(fingerprintUpdate, -1, "saved workflow fingerprint must be updated");
  assert.notEqual(retryKeyReset, -1, "the prior dry-run retry key must be cleared after saving");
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


test("Flow editor can request review but cannot approve or reject its own workflow", () => {
  assert.match(source, /decision:"submitted"/);
  assert.match(source, /Request review/);
  assert.doesNotMatch(source, /submitApproval\("approved"\)/);
  assert.doesNotMatch(source, /submitApproval\("rejected"\)/);
  assert.doesNotMatch(source, />Approve<|>Reject</);
});


test("Flow approval API accepts review requests only and rejects client-authored decisions", async () => {
  const route = await readFile(new URL("../../app/api/flow/approvals/route.js", import.meta.url), "utf8");
  assert.match(route, /decision !== "submitted"/);
  assert.doesNotMatch(route, /\["submitted","approved","rejected","revoked"\]/);
  assert.match(route, /Only review requests can be submitted from this workspace/);
});


test("Flow database RPC fails closed for owner-authored approval decisions", async () => {
  const migration = await readFile(new URL("../../../supabase/migrations/20261209000100_flow_restrict_client_approval_transitions.sql", import.meta.url), "utf8");
  assert.match(migration, /security definer[\s\S]*set search_path = ''/);
  assert.match(migration, /if p_decision is distinct from 'submitted' then[\s\S]*errcode = '42501'/);
  assert.match(migration, /where id = p_workflow_id and user_id = v_user_id[\s\S]*for update/);
  assert.match(migration, /set status = 'pending_approval'/);
  assert.match(migration, /values \([\s\S]*'submitted'/);
  assert.doesNotMatch(migration, /p_decision in \('approved'|'approved' then|'rejected' then|'revoked' then/);
  assert.match(migration, /revoke all on function public\.flow_record_approval/);
});
