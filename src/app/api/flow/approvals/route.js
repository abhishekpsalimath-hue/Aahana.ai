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
  if (typeof workflowId !== "string" || !["submitted","approved","rejected","revoked"].includes(decision) ||
      typeof note !== "string" || note.length > 2000) {
    return NextResponse.json({ error: "Invalid approval decision." }, { status: 400 });
  }
  const { data: workflow, error: lookupError } = await supabase.from("flow_workflows")
    .select("id,revision,status").eq("id", workflowId).eq("user_id", user.id).maybeSingle();
  if (lookupError || !workflow) return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
  if (decision === "approved" && !["draft","pending_approval","rejected"].includes(workflow.status)) {
    return NextResponse.json({ error: "This workflow cannot be approved from its current state." }, { status: 409 });
  }
  if (decision === "rejected" && !["draft","pending_approval"].includes(workflow.status)) {
    return NextResponse.json({ error: "This workflow cannot be rejected from its current state." }, { status: 409 });
  }
  if (decision === "revoked" && workflow.status !== "approved") {
    return NextResponse.json({ error: "Only an approved workflow can have approval revoked." }, { status: 409 });
  }
  const nextStatus = decision === "submitted" ? "pending_approval" :
    decision === "approved" ? "approved" :
    decision === "rejected" || decision === "revoked" ? "rejected" : workflow.status;
  if (decision !== "submitted") {
    const { error: updateError } = await supabase.from("flow_workflows")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", workflow.id).eq("user_id", user.id);
    if (updateError) return NextResponse.json({ error: "Could not update workflow approval state." }, { status: 500 });
  } else {
    const { error: updateError } = await supabase.from("flow_workflows")
      .update({ status: "pending_approval", updated_at: new Date().toISOString() })
      .eq("id", workflow.id).eq("user_id", user.id);
    if (updateError) return NextResponse.json({ error: "Could not submit workflow for approval." }, { status: 500 });
  }
  const { data, error } = await supabase.from("flow_approval_events").insert({
    workflow_id: workflow.id, user_id: user.id, decision, note,
    definition_revision: workflow.revision
  }).select("id,workflow_id,decision,note,definition_revision,created_at").single();
  if (error) return NextResponse.json({ error: "Could not record approval decision." }, { status: 500 });
  return NextResponse.json({ approval: data, workflowStatus: nextStatus }, { status: 201 });
}
