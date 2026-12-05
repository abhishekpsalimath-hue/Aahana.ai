import { NextResponse } from "next/server";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { buildAahanaReadinessStatus } from "@/lib/build/aahana-readiness-status.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateJson = (body, status) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

export async function GET() {
  const sessionClient = await createSessionClient();
  const { data: { user }, error } = await sessionClient.auth.getUser();
  if (error || !user) {
    return privateJson({ error: "Please sign in to view Aahana's readiness status." }, 401);
  }

  // The readiness endpoint exposes operational configuration metadata.
  // Restrict it to the explicitly configured founder/owner account.
  const ownerId = process.env.AAHANA_WORKER_OWNER_ID;
  if (!ownerId || user.id !== ownerId) {
    return privateJson({ error: "This readiness report is restricted to the configured Aahana owner." }, 403);
  }

  return privateJson(buildAahanaReadinessStatus(), 200);
}
