import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";
import { authorizeAahanaWorkerRequest } from "@/lib/build/aahana-worker-engine.mjs";
import { persistDailyAutonomousQueue } from "@/lib/build/daily-autonomous-queue.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function localDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}

function unavailable() {
  return NextResponse.json(
    { error: "Aahana's daily queue service is not enabled or configured." },
    { status: 503, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request) {
  const enabled =
    process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true" &&
    process.env.AAHANA_DAILY_QUEUE_ENABLED === "true";
  const secret = process.env.AAHANA_WORKER_SECRET;
  if (!authorizeAahanaWorkerRequest({
    authorizationHeader: request.headers.get("authorization"),
    configuredSecret: secret,
    enabled: enabled ? "true" : "false",
  })) {
    return NextResponse.json(
      { error: "Daily queue authentication failed or the service is disabled." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const ownerId = process.env.AAHANA_WORKER_OWNER_ID;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceSecret = process.env.SUPABASE_SECRET_KEY;
  if (!ownerId || !url || !serviceSecret) return unavailable();

  const client = createSupabaseClient(url, serviceSecret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const adapter = createSupabaseAgentTaskAdapter({
    client,
    verifyOwnerDecision: async () => false,
  });
  const repository = createOrchestrationTaskRepository(adapter);

  try {
    const result = await persistDailyAutonomousQueue({
      repository,
      ownerId,
      date: localDate(),
      now: Date.now(),
    });
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Aahana daily queue persistence failed:", error?.message || "unknown error");
    return NextResponse.json(
      { error: "Aahana could not safely persist the daily task batch." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
