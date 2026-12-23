import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";
import {
  authorizeAahanaWorkerRequest,
  runAahanaWorkerCycle,
} from "@/lib/build/aahana-worker-engine.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateJson(body, status) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function unavailable() {
  return privateJson(
    { error: "Aahana's private worker is not enabled or configured in this environment." },
    503,
  );
}

function workerRepository() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  const client = createSupabaseClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const adapter = createSupabaseAgentTaskAdapter({
    client,
    verifyOwnerDecision: async () => false,
  });
  return createOrchestrationTaskRepository(adapter);
}

export async function POST(request) {
  const enabled =
    process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true" &&
    process.env.AAHANA_WORKER_ENABLED === "true";
  if (!enabled) return unavailable();

  const secret = process.env.AAHANA_WORKER_SECRET;
  if (!authorizeAahanaWorkerRequest({
    authorizationHeader: request.headers.get("authorization"),
    configuredSecret: secret,
    enabled: "true",
  })) {
    return privateJson({ error: "Worker authentication failed." }, 401);
  }

  const ownerId = process.env.AAHANA_WORKER_OWNER_ID;
  const workerId = process.env.AAHANA_WORKER_ID;
  if (!ownerId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId) ||
      !workerId || workerId.length > 100) return unavailable();

  const repository = workerRepository();
  if (!repository) return unavailable();

  try {
    const result = await runAahanaWorkerCycle({ repository, ownerId, workerId, now: Date.now() });
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Aahana private worker cycle failed:", error?.message || "unknown error");
    return privateJson({ error: "Aahana could not safely complete this worker cycle." }, 503);
  }
}
