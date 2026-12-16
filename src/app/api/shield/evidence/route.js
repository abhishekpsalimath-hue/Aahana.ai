import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJsonRequest } from "@/lib/http/bounded-json-request.mjs";
import { isValidDateOnly } from "@/lib/validation/date-only";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const assessmentId = new URL(request.url).searchParams.get("assessmentId");
  if (!UUID.test(assessmentId || "")) return NextResponse.json({ error: "A valid assessment ID is required." }, { status: 400 });
  // RLS permits the owner and explicitly authorized reviewers to read evidence.
  // Do not add a client-supplied owner filter here: reviewer accounts differ from owners.
  const { data, error } = await supabase.from("shield_evidence_reviews")
    .select("id,assessment_id,control_id,review_status,evidence_reference,evidence_classification,verification_note,remediation_owner,due_date,created_at,updated_at")
    .eq("assessment_id", assessmentId).order("control_id");
  if (error) return NextResponse.json({ error: "Could not load evidence reviews." }, { status: 500 });
  return NextResponse.json({ reviews: data || [] });
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsedBody = await readBoundedJsonRequest(request, 8192);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value;
  const { assessmentId, controlId, reviewStatus, evidenceReference = "", remediationOwner = "", dueDate = null } = body || {};
  if (!UUID.test(assessmentId || "") || typeof controlId !== "string" || !/^[a-z0-9_-]{1,100}$/i.test(controlId) ||
      !["not_reviewed","evidence_present","gap_found"].includes(reviewStatus) ||
      typeof evidenceReference !== "string" || evidenceReference.length > 2000 ||
      typeof remediationOwner !== "string" || remediationOwner.length > 120 ||
      (dueDate !== null && !isValidDateOnly(dueDate))) {
    return NextResponse.json({ error: "Invalid evidence review." }, { status: 400 });
  }
  const { data: assessment } = await supabase.from("shield_assessments").select("id")
    .eq("id", assessmentId).eq("user_id", user.id).maybeSingle();
  if (!assessment) return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
  // Give the owner a clear conflict response instead of surfacing the RLS
  // protection as a generic upsert failure. RLS remains the race-safe boundary:
  // if a reviewer verifies after this read, the database still rejects the write.
  const { data: existingReview, error: existingReviewError } = await supabase
    .from("shield_evidence_reviews").select("evidence_classification")
    .eq("assessment_id", assessmentId).eq("control_id", controlId).maybeSingle();
  if (existingReviewError) {
    return NextResponse.json({ error: "Could not check the evidence review state." }, { status: 500 });
  }
  if (existingReview?.evidence_classification === "independently_verified") {
    return NextResponse.json({
      error: "This evidence has been independently verified and is locked. Create a new assessment to submit replacement evidence."
    }, { status: 409 });
  }
  const { data, error } = await supabase.from("shield_evidence_reviews").upsert({
    assessment_id: assessmentId, user_id: user.id, control_id: controlId,
    review_status: reviewStatus, evidence_reference: evidenceReference,
    evidence_classification: "self_attested", verifier_id: null, verification_note: "",
    remediation_owner: remediationOwner, due_date: dueDate, updated_at: new Date().toISOString()
  }, { onConflict: "assessment_id,control_id" })
    .select("id,assessment_id,control_id,review_status,evidence_reference,evidence_classification,remediation_owner,due_date,updated_at").single();
  if (error?.code === "42501") {
    return NextResponse.json({
      error: "This evidence became locked while you were saving it. Reload the assessment before making further changes."
    }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: "Could not persist evidence review." }, { status: 500 });
  return NextResponse.json({ review: data }, { status: 200 });
}
