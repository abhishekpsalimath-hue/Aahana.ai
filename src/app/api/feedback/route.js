import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJson } from "@/lib/chat/bounded-json.mjs";
import { privateNoStoreHeaders } from "@/lib/http/private-response-headers.mjs";

const CATEGORIES = new Set(["bug", "suggestion", "design", "performance", "other"]);
const AREAS = new Set(["assistant", "creative-tools", "projects", "files", "voice", "mobile-ui", "other"]);

function json(payload, init = {}) {
  return NextResponse.json(payload, { ...init, headers: privateNoStoreHeaders(init.headers) });
}

async function getUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user ? null : user;
}

export async function GET() {
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) return json({ error: "Please sign in." }, { status: 401 });
  const { data, error } = await supabase.from("user_feedback")
    .select("id, category, area, message, status, created_at")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(30);
  if (error) {
    console.error("Aahana feedback load failed:", error.message);
    return json({ error: "Could not load feedback history." }, { status: 500 });
  }
  return json({ feedback: data || [] });
}

export async function POST(request) {
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) return json({ error: "Please sign in." }, { status: 401 });

  let body;
  try {
    body = await readBoundedJson(request, 8 * 1024);
  } catch (error) {
    return json({ error: error?.status === 413 ? "Feedback is too large." : "Invalid request." }, { status: error?.status || 400 });
  }
  const category = CATEGORIES.has(body?.category) ? body.category : null;
  const area = AREAS.has(body?.area) ? body.area : "other";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!category) return json({ error: "Choose a feedback category." }, { status: 400 });
  if (message.length < 10 || message.length > 3000) {
    return json({ error: "Feedback must contain between 10 and 3,000 characters." }, { status: 400 });
  }

  const { data, error } = await supabase.from("user_feedback")
    .insert({ user_id: user.id, category, area, message })
    .select("id, category, area, message, status, created_at").single();
  if (error || !data) {
    console.error("Aahana feedback submit failed:", error?.message);
    return json({ error: "Could not submit feedback. Please try again." }, { status: 500 });
  }
  return json({ feedback: data }, { status: 201 });
}
