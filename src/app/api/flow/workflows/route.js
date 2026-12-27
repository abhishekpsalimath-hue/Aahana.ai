import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJsonRequest } from "@/lib/http/bounded-json-request.mjs";
import { validateWorkflow } from "@/lib/flow/workflow-model.mjs";
import { filterValidSavedWorkflows } from "@/lib/flow/saved-workflow-read.mjs";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data, error } = await supabase.from("flow_workflows")
    .select("id, workflow_key, name, definition, status, revision, created_at, updated_at")
    .eq("user_id", user.id).order("updated_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Could not load saved workflows." }, { status: 500 });
  const safeRows = filterValidSavedWorkflows(data || []);
  return NextResponse.json({
    workflows: safeRows.workflows,
    invalidWorkflowCount: safeRows.invalidWorkflowCount,
  });
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsedBody = await readBoundedJsonRequest(request, 73728);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;
  const { workflowKey, name, definition } = body || {};
  if (typeof workflowKey !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(workflowKey) ||
      typeof name !== "string" || !name.trim() || name.length > 120 ||
      !definition || typeof definition !== "object" || Array.isArray(definition) ||
      Buffer.byteLength(JSON.stringify(definition)) > 65536) {
    return NextResponse.json({ error: "Invalid workflow payload." }, { status: 400 });
  }
  const validation = validateWorkflow(definition);
  if (!validation.valid || definition.id !== workflowKey || definition.name !== name.trim()) {
    return NextResponse.json({ error: "Workflow definition failed server-side validation.", details: validation.errors }, { status: 400 });
  }

  const { data: existing, error: lookupError } = await supabase.from("flow_workflows")
    .select("id, revision, status").eq("user_id", user.id)
    .eq("workflow_key", workflowKey).maybeSingle();
  if (lookupError) return NextResponse.json({ error: "Could not check workflow revision." }, { status: 500 });

  const now = new Date().toISOString();
  const values = {
    name: name.trim(), definition,
    revision: (existing?.revision || 0) + 1,
    status: existing?.status === "approved" ? "draft" : (existing?.status || "draft"),
    updated_at: now
  };
  let data, error;
  if (existing) {
    // Compare-and-swap prevents concurrent edits from silently overwriting each other.
    ({ data, error } = await supabase.from("flow_workflows").update(values)
      .eq("id", existing.id).eq("user_id", user.id).eq("revision", existing.revision)
      .select("id, workflow_key, name, definition, status, revision, created_at, updated_at").maybeSingle());
    if (!error && !data) {
      return NextResponse.json({ error: "This workflow changed while you were editing it. Reload the latest revision and try again." }, { status: 409 });
    }
  } else {
    ({ data, error } = await supabase.from("flow_workflows").insert({
      ...values, user_id: user.id, workflow_key: workflowKey
    }).select("id, workflow_key, name, definition, status, revision, created_at, updated_at").single());
    if (error?.code === "23505") {
      return NextResponse.json({ error: "This workflow was created in another session. Reload your workflows and try again." }, { status: 409 });
    }
  }
  if (error || !data) return NextResponse.json({ error: "Could not persist workflow." }, { status: 500 });
  return NextResponse.json({ workflow: data }, { status: existing ? 200 : 201 });
}
