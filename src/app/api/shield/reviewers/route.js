import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJsonRequest } from "@/lib/http/bounded-json-request.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const assessmentId = new URL(request.url).searchParams.get("assessmentId");
  if (assessmentId && !UUID.test(assessmentId)) return NextResponse.json({ error: "A valid assessment ID is required." }, { status: 400 });
  let query = supabase.from("shield_reviewer_authorizations")
    .select("id,assessment_id,owner_id,reviewer_id,authorization_note,authorized_at,revoked_at")
    .or(`owner_id.eq.${user.id},reviewer_id.eq.${user.id}`)
    .order("authorized_at", { ascending: false }).limit(200);
  if (assessmentId) query = query.eq("assessment_id", assessmentId);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Could not load reviewer authorizations." }, { status: 500 });
  return NextResponse.json({ viewerId: user.id, authorizations: data || [] });
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsedBody = await readBoundedJsonRequest(request, 16 * 1024);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;
  const { assessmentId, reviewerId, authorizationNote } = body || {};
  if (!UUID.test(assessmentId || "") || !UUID.test(reviewerId || "") ||
      typeof authorizationNote !== "string" || !authorizationNote.trim() || authorizationNote.length > 1000 ||
      reviewerId === user.id) {
    return NextResponse.json({ error: "A valid assessment, different reviewer account, and authorization note are required." }, { status: 400 });
  }
  const { data, error } = await supabase.rpc("authorize_shield_reviewer", {
    p_assessment_id: assessmentId, p_reviewer_id: reviewerId, p_authorization_note: authorizationNote.trim(),
  });
  if (error) {
    const denied = error.code === "42501";
    return NextResponse.json({ error: denied ? "Assessment ownership or current authorization could not be verified." : "Could not authorize this reviewer." }, { status: denied ? 403 : 500 });
  }
  return NextResponse.json({ authorizationId: data }, { status: 201 });
}

export async function DELETE(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsedBody = await readBoundedJsonRequest(request, 16 * 1024);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;
  const { assessmentId, reviewerId } = body || {};
  if (!UUID.test(assessmentId || "") || !UUID.test(reviewerId || "") || reviewerId === user.id) {
    return NextResponse.json({ error: "A valid assessment and reviewer are required." }, { status: 400 });
  }
  const { data, error } = await supabase.rpc("revoke_shield_reviewer", {
    p_assessment_id: assessmentId, p_reviewer_id: reviewerId,
  });
  if (error) return NextResponse.json({ error: "Could not revoke reviewer authorization." }, { status: 500 });
  return NextResponse.json({ revoked: data === true });
}
