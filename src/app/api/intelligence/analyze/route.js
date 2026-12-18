import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJson } from "@/lib/chat/bounded-json.mjs";
import { analyzeIntelligenceDataset } from "@/lib/intelligence/intelligence-ingestion.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateJson = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

export async function POST(request) {
  const origin = request.headers.get("origin");
  let sameOrigin = false;
  try { sameOrigin = Boolean(origin) && new URL(origin).origin === new URL(request.url).origin; } catch {}
  if (!sameOrigin) return privateJson({ error: "Cross-origin intelligence requests are not allowed." }, 403);

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return privateJson({ error: "Please sign in to analyze your data." }, 401);

  let body;
  try {
    body = await readBoundedJson(request, 256 * 1024);
  } catch (problem) {
    return privateJson({ error: problem?.status === 413 ? "Dataset payload is too large." : "Invalid JSON dataset." }, problem?.status || 400);
  }
  const result = analyzeIntelligenceDataset(body);
  if (!result.ok) return privateJson({ error: result.error }, 400);
  return privateJson(result);
}
