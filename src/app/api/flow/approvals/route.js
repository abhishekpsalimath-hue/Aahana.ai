import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJsonRequest } from "@/lib/http/bounded-json-request.mjs";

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
  const parsedBody = await readBoundedJsonRequest(request, 16 * 1024);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;
  const { workflowId, decision, note = "" } = body || {};
  if (typeof workflowId !== "string" || !["submitted","approved","rejected","revoked"].includes(decision) ||
      typeof note !== "string" || note.length > 2000) {
    return NextResponse.json({ error: "Invalid approval decision." }, { status: 400 });
  }
  const { data, error } = await supabase.rpc("flow_record_approval", {
    p_workflow_id: workflowId, p_decision: decision, p_note: note
  });
  if (error || !data?.approval) {
    const message = error?.code === "P0002" ? "Workflow not found." :
      error?.code === "22023" ? "This approval decision is not valid for the workflow's current state." :
      "Could not record approval decision.";
    const status = error?.code === "P0002" ? 404 : error?.code === "22023" ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
  return NextResponse.json(data, { status: 201 });
}
