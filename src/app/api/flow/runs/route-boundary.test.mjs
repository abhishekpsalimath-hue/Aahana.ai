import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/flow/runs/route.js", import.meta.url), "utf8");

function ordered(source, fragments) {
  let cursor = -1;
  for (const fragment of fragments) {
    const next = source.indexOf(fragment, cursor + 1);
    assert.notEqual(next, -1, `Missing route contract fragment: ${fragment}`);
    assert.ok(next > cursor, `Route contract is out of order: ${fragment}`);
    cursor = next;
  }
}

test("Flow run history is authenticated before owner-scoped reads", () => {
  ordered(route, [
    "const supabase = await createClient();",
    "await supabase.auth.getUser()",
    'if (authError || !user)',
    'supabase.from("flow_execution_runs")',
    '.eq("user_id", user.id)',
  ]);
});

test("Flow dry-run requests authenticate and validate bounded identity before reads", () => {
  ordered(route, [
    "await supabase.auth.getUser()",
    'if (authError || !user)',
    "readBoundedJsonRequest(request, 16 * 1024)",
    'if (typeof workflowId !== "string"',
    'supabase.from("flow_workflows")',
    '.eq("id", workflowId).eq("user_id", user.id)',
    "if (workflow.revision !== expectedRevision)",
  ]);
});

test("Flow computes results from the persisted revision and records dry-run only", () => {
  assert.match(route, /createDryRunPlan\(workflow\.definition\)/);
  assert.match(route, /execution_mode:\s*"dry_run"/);
  assert.match(route, /input_snapshot:\s*workflow\.definition/);
  assert.match(route, /result_snapshot:\s*plan/);
  assert.match(route, /status\s*=\s*plan\.ok\s*\?\s*"succeeded"\s*:\s*"blocked"/);
  assert.doesNotMatch(route, /execution_mode:\s*["']live["']/);
});

test("Flow idempotency is owner-scoped and handles concurrent unique-key races", () => {
  assert.match(route, /\.eq\("user_id", user\.id\)\.eq\("idempotency_key", idempotencyKey\)/);
  assert.match(route, /if \(error\?\.code === "23505"\)/);
  assert.match(route, /replay\?\.workflow_id === workflowId && replay\?\.workflow_revision === expectedRevision/);
  assert.match(route, /This idempotency key was already used for a different workflow revision/);
});
