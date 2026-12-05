import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data, error } = await supabase.from("flow_approval_events")
    .select("id, workflow_id, decision, note, definition_revision, created_at")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Could not load approval history." }, { status: 500 });
  return NextResponse.json({ approvals: data || [] });
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const { workflowId, decision, note = "" } = body || {};
  if (typeof workflowId !== "string" || decision !== "submitted" ||
      typeof note !== "string" || note.length > 2000) {
    return NextResponse.json({ error: "Only an approval submission can be recorded from this endpoint." }, { status: 400 });
  }
  const { data: workflow, error: lookupError } = await supabase.from("flow_workflows")
    .select("id,revision").eq("id", workflowId).eq("user_id", user.id).maybeSingle();
  if (lookupError || !workflow) return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
  const { data, error } = await supabase.from("flow_approval_events").insert({
    workflow_id: workflow.id, user_id: user.id, decision: "submitted",
    note, definition_revision: workflow.revision
  }).select("id,workflow_id,decision,note,definition_revision,created_at").single();
  if (error) return NextResponse.json({ error: "Could not record approval request." }, { status: 500 });
  return NextResponse.json({ approval: data }, { status: 201 });
}
