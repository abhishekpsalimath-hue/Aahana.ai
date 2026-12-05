import { NextResponse } from "next/server";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { buildAahanaReadinessStatus } from "@/lib/build/aahana-readiness-status.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionClient = await createSessionClient();
  const { data: { user }, error } = await sessionClient.auth.getUser();
  if (error || !user) {
    return NextResponse.json(
      { error: "Please sign in to view Aahana's readiness status." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  return NextResponse.json(buildAahanaReadinessStatus(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
