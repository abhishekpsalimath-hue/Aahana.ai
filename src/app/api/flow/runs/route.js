import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const { workflowId, result = {}, status = "succeeded" } = body || {};
  if (typeof workflowId !== "string" || !["succeeded","failed","blocked"].includes(status) ||
      !result || typeof result !== "object" || Array.isArray(result) ||
      Buffer.byteLength(JSON.stringify(result)) > 65536) {
    return NextResponse.json({ error: "Invalid dry-run record." }, { status: 400 });
  }
  const { data: workflow, error: lookupError } = await supabase.from("flow_workflows")
    .select("id,revision,definition").eq("id", workflowId).eq("user_id", user.id).maybeSingle();
  if (lookupError || !workflow) return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("flow_execution_runs").insert({
    workflow_id: workflow.id, user_id: user.id, workflow_revision: workflow.revision,
    execution_mode: "dry_run", status, input_snapshot: workflow.definition,
    result_snapshot: result, started_at: now, finished_at: now
  }).select("id,workflow_id,workflow_revision,execution_mode,status,result_snapshot,created_at").single();
  if (error) return NextResponse.json({ error: "Could not save dry-run history." }, { status: 500 });
  return NextResponse.json({ run: data }, { status: 201 });
}
