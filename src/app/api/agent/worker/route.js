import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";
import { persistAahanaWorkerEvidenceArtifact } from "@/lib/build/worker-evidence-persistence.mjs";
import {
  authorizeAahanaWorkerRequest,
  runAahanaWorkerCycle,
} from "@/lib/build/aahana-worker-engine.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unavailable() {
  return NextResponse.json(
    { error: "Aahana's private worker is not enabled or configured in this environment." },
    { status: 503, headers: { "Cache-Control": "private, no-store" } },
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
  return { repository: createOrchestrationTaskRepository(adapter), storage: client.storage };
}

export async function POST(request) {
  const enabled =
    process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true" &&
    process.env.AAHANA_WORKER_ENABLED === "true";
  const secret = process.env.AAHANA_WORKER_SECRET;
  if (!authorizeAahanaWorkerRequest({
    authorizationHeader: request.headers.get("authorization"),
    configuredSecret: secret,
    enabled: enabled ? "true" : "false",
  })) {
    return NextResponse.json(
      { error: "Worker authentication failed or the worker is disabled." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const ownerId = process.env.AAHANA_WORKER_OWNER_ID;
  const workerId = process.env.AAHANA_WORKER_ID;
  if (!ownerId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId) ||
      !workerId || workerId.length > 100) return unavailable();

  const worker = workerRepository();
  if (!worker) return unavailable();

  try {
    const now = Date.now();
    const result = await runAahanaWorkerCycle({
      repository: worker.repository,
      ownerId,
      workerId,
      now,
      persistEvidence: (input) => persistAahanaWorkerEvidenceArtifact({
        storage: worker.storage,
        ...input,
      }),
    });
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Aahana private worker cycle failed:", error?.message || "unknown error");
    return NextResponse.json(
      { error: "Aahana could not safely complete this worker cycle." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
