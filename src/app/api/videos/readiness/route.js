import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getVideoGenerationReadiness,
  toVideoGenerationReadinessResponse,
} from "@/lib/creative/video-generation-readiness.mjs";

export const runtime = "nodejs";

/**
 * Return configuration readiness only. This route never calls the provider,
 * reserves quota, or claims that the account has provider entitlement.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { error: "Please sign in to check video generation readiness." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const readiness = getVideoGenerationReadiness(process.env);
  return NextResponse.json(toVideoGenerationReadinessResponse(readiness), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
