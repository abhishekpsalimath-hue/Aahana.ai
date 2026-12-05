import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const assessmentId = new URL(request.url).searchParams.get("assessmentId");
  if (!assessmentId || !UUID.test(assessmentId)) return NextResponse.json({ error: "A valid assessment ID is required." }, { status: 400 });
  const { data, error } = await supabase.from("shield_verification_events")
    .select("id,assessment_id,evidence_review_id,owner_id,verifier_id,action,evidence_snapshot,verification_note,created_at")
    .eq("assessment_id", assessmentId).order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Could not load verification history." }, { status: 500 });
  return NextResponse.json({ events: data || [] });
}
