import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJsonRequest } from "@/lib/http/bounded-json-request.mjs";
import { isValidDateOnly } from "@/lib/validation/date-only";
import { validateAssessmentScope } from "@/lib/shield/assessment-scope.mjs";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const fields = "id,title,scope,authorization_note,authorization_expires_at,status,created_at,updated_at,user_id";
  const { data: owned, error: ownedError } = await supabase.from("shield_assessments")
    .select(fields).eq("user_id", user.id).order("updated_at", { ascending: false }).limit(100);
  if (ownedError) return NextResponse.json({ error: "Could not load assessment history." }, { status: 500 });
  const { data: grants, error: grantError } = await supabase.from("shield_reviewer_authorizations")
    .select("assessment_id,owner_id,authorization_note,authorized_at,revoked_at")
    .eq("reviewer_id", user.id).is("revoked_at", null).order("authorized_at", { ascending: false }).limit(100);
  if (grantError) return NextResponse.json({ error: "Could not load reviewer assignments." }, { status: 500 });
  const assignedIds = [...new Set((grants || []).map((grant) => grant.assessment_id))];
  let assigned = [];
  if (assignedIds.length) {
    const { data, error } = await supabase.from("shield_assessments").select(fields).in("id", assignedIds);
    if (error) return NextResponse.json({ error: "Could not load assigned assessments." }, { status: 500 });
    assigned = data || [];
  }
  return NextResponse.json({ assessments: owned || [], reviewerAssignments: assigned });
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsedBody = await readBoundedJsonRequest(request, 40960);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;

  const { title, scope, authorizationNote, authorizationExpiresAt } = body || {};
  if (typeof title !== "string" || !title.trim() || title.length > 160 ||
      !scope || typeof scope !== "object" || Array.isArray(scope) ||
      Buffer.byteLength(JSON.stringify(scope)) > 32768 ||
      typeof authorizationNote !== "string" || authorizationNote.length > 1000 ||
      !isValidDateOnly(authorizationExpiresAt)) {
    return NextResponse.json({ error: "Invalid assessment payload." }, { status: 400 });
  }

  // Revalidate authorization on the server. Client-side validation is only UX,
  // never the security boundary for recording an assessment scope.
  const scopeResult = validateAssessmentScope(scope);
  if (!scopeResult.valid ||
      scopeResult.normalized.authorizationNote !== authorizationNote.trim() ||
      scopeResult.normalized.expiresAt.slice(0, 10) !== authorizationExpiresAt) {
    return NextResponse.json({
      error: "Assessment authorization scope is invalid.",
      details: scopeResult.errors.length ? scopeResult.errors : ["Authorization note and expiry must match the validated scope."],
    }, { status: 400 });
  }

  const { data, error } = await supabase.from("shield_assessments").insert({
    user_id: user.id,
    title: title.trim(),
    scope: scopeResult.normalized,
    authorization_note: scopeResult.normalized.authorizationNote,
    authorization_expires_at: authorizationExpiresAt,
  }).select("id,title,scope,authorization_note,authorization_expires_at,status,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: "Could not save assessment." }, { status: 500 });
  return NextResponse.json({ assessment: data }, { status: 201 });
}
