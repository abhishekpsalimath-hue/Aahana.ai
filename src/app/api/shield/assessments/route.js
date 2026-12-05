import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidDateOnly } from "@/lib/validation/date-only";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data, error } = await supabase.from("shield_assessments")
    .select("id,title,scope,authorization_note,authorization_expires_at,status,created_at,updated_at")
    .eq("user_id", user.id).order("updated_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Could not load assessment history." }, { status: 500 });
  return NextResponse.json({ assessments: data || [] });
}

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const { title, scope = {}, authorizationNote = "", authorizationExpiresAt = null } = body || {};
  if (typeof title !== "string" || !title.trim() || title.length > 160 ||
      !scope || typeof scope !== "object" || Array.isArray(scope) ||
      typeof authorizationNote !== "string" || authorizationNote.length > 2000 ||
      (authorizationExpiresAt !== null && !/^\d{4}-\d{2}-\d{2}$/.test(authorizationExpiresAt))) {
    return NextResponse.json({ error: "Invalid assessment payload." }, { status: 400 });
  }
  const { data, error } = await supabase.from("shield_assessments").insert({
    user_id: user.id, title: title.trim(), scope, authorization_note: authorizationNote,
    authorization_expires_at: authorizationExpiresAt
  }).select("id,title,scope,authorization_note,authorization_expires_at,status,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: "Could not save assessment." }, { status: 500 });
  return NextResponse.json({ assessment: data }, { status: 201 });
}
