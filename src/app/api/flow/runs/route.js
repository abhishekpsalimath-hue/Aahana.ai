import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJsonRequest } from "@/lib/http/bounded-json-request.mjs";
import { createPersistedWorkflowDryRun } from "@/lib/flow/workflow-run-eligibility.mjs";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data, error } = await supabase.from("flow_execution_runs")
    .select("id,workflow_id,workflow_revision,execution_mode,status,input_snapshot,result_snapshot,error_summary,started_at,finished_at,created_at")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Could not load execution history." }, { status: 500 });
  return NextResponse.json({ runs: data || [] });
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsedBody = await readBoundedJsonRequest(request, 16 * 1024);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;
  const { workflowId, expectedRevision, idempotencyKey } = body || {};
  if (typeof workflowId !== "string" || workflowId.length > 64 ||
      !Number.isSafeInteger(expectedRevision) || expectedRevision < 1 ||
      typeof idempotencyKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    return NextResponse.json({ error: "Invalid workflow identifier." }, { status: 400 });
  }
  const { data: workflow, error: lookupError } = await supabase.from("flow_workflows")
    .select("id,workflow_key,name,revision,definition").eq("id", workflowId).eq("user_id", user.id).maybeSingle();
  if (lookupError || !workflow) return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
  if (workflow.revision !== expectedRevision) {
    return NextResponse.json({ error: "The saved workflow revision changed. Reload and save the current revision before running it." }, { status: 409 });
  }

  const { data: existingRun, error: idempotencyLookupError } = await supabase.from("flow_execution_runs")
    .select("id,workflow_id,workflow_revision,execution_mode,status,result_snapshot,created_at")
    .eq("user_id", user.id).eq("idempotency_key", idempotencyKey).maybeSingle();
  if (idempotencyLookupError) return NextResponse.json({ error: "Could not check dry-run request identity." }, { status: 500 });
  if (existingRun) {
    if (existingRun.workflow_id !== workflowId || existingRun.workflow_revision !== expectedRevision) {
      return NextResponse.json({ error: "This idempotency key was already used for a different workflow revision." }, { status: 409 });
    }
    return NextResponse.json({ run: existingRun, replayed: true }, { status: 200 });
  }
  // Never trust a browser-supplied status or result snapshot. Recompute the
  // dry-run from the exact persisted workflow revision on the server.
  const eligibility = createPersistedWorkflowDryRun(workflow);
  if (!eligibility.ok) {
    return NextResponse.json({ error: "The saved workflow failed server-side identity validation. Reload and save a valid revision before running it." }, { status: 409 });
  }
  const plan = eligibility.plan;
  const status = plan.ok ? "succeeded" : "blocked";
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("flow_execution_runs").insert({
    workflow_id: workflow.id, user_id: user.id, workflow_revision: workflow.revision,
    idempotency_key: idempotencyKey, execution_mode: "dry_run", status, input_snapshot: workflow.definition,
    result_snapshot: plan, error_summary: plan.ok ? null : (plan.errors || []).join(" ").slice(0, 2000),
    started_at: now, finished_at: now
  }).select("id,workflow_id,workflow_revision,execution_mode,status,result_snapshot,created_at").single();
  if (error?.code === "23505") {
    const { data: replay } = await supabase.from("flow_execution_runs")
      .select("id,workflow_id,workflow_revision,execution_mode,status,result_snapshot,created_at")
      .eq("user_id", user.id).eq("idempotency_key", idempotencyKey).maybeSingle();
    if (replay?.workflow_id === workflowId && replay?.workflow_revision === expectedRevision) return NextResponse.json({ run: replay, replayed: true }, { status: 200 });
    return NextResponse.json({ error: "This dry-run request was already recorded." }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: "Could not save dry-run history." }, { status: 500 });
  return NextResponse.json({ run: data, replayed: false }, { status: 201 });
}
