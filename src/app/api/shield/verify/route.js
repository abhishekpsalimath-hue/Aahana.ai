import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJsonRequest } from "@/lib/http/bounded-json-request.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsedBody = await readBoundedJsonRequest(request, 16 * 1024);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;
  const { evidenceReviewId, verificationNote } = body || {};
  if (!UUID.test(evidenceReviewId || "") || typeof verificationNote !== "string" ||
      !verificationNote.trim() || verificationNote.length > 2000) {
    return NextResponse.json({ error: "A valid evidence review and verification note are required." }, { status: 400 });
  }
  const { data, error } = await supabase.rpc("record_shield_independent_verification", {
    p_evidence_review_id: evidenceReviewId, p_verification_note: verificationNote.trim(),
  });
  if (error) {
    const denied = error.code === "42501";
    return NextResponse.json({ error: denied ? "An active independent reviewer authorization is required." : "Could not record independent verification." }, { status: denied ? 403 : 500 });
  }
  return NextResponse.json({ verificationEventId: data }, { status: 201 });
}
