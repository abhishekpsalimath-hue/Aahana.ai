import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";
import { authorizeAahanaWorkerRequest, runAahanaWorkerCycle } from "@/lib/build/aahana-worker-engine.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateJson = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

const OWNER_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const WORKER_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;

function serviceRepository(ownerId) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  const client = createSupabaseClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const adapter = createSupabaseAgentTaskAdapter({
    client,
    verifyOwnerDecision: async ({ ownerId: taskOwnerId, approverId }) =>
      taskOwnerId === ownerId && approverId === ownerId,
  });
  return createOrchestrationTaskRepository(adapter);
}

/**
 * Private one-cycle worker entry point.
 * It accepts no task IDs, handler IDs, prompts or owner IDs from the caller.
 * Only the configured owner and registered read-only handlers can be processed.
 */
export async function POST(request) {
  const enabled = process.env.AAHANA_AGENT_WORKER_ENABLED;
  const configuredSecret = process.env.AAHANA_AGENT_WORKER_SECRET;
  if (process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED !== "true" || enabled !== "true") {
    return privateJson({ error: "The private Aahana worker is not enabled in this environment." }, 503);
  }
  if (!authorizeAahanaWorkerRequest({
    authorizationHeader: request.headers.get("authorization"),
    configuredSecret,
    enabled,
  })) {
    return privateJson({ error: "Worker authentication failed." }, 401);
  }

  const ownerId = process.env.AAHANA_AGENT_WORKER_OWNER_ID;
  const workerId = process.env.AAHANA_AGENT_WORKER_ID;
  if (typeof ownerId !== "string" || !OWNER_UUID.test(ownerId) ||
      typeof workerId !== "string" || !WORKER_ID.test(workerId)) {
    return privateJson({ error: "The private worker identity is not configured." }, 503);
  }

  try {
    const repository = serviceRepository(ownerId);
    if (!repository) return privateJson({ error: "The secure task service is not configured." }, 503);
    const result = await runAahanaWorkerCycle({ repository, ownerId, workerId, now: Date.now() });
    return privateJson({
      status: result.status,
      claimed: result.claimed,
      executed: result.executed,
      ...(result.taskId ? { taskId: result.taskId } : {}),
      ...(result.handlerId ? { handlerId: result.handlerId } : {}),
      ...(result.revision ? { revision: result.revision } : {}),
      ...(result.reason ? { reason: result.reason } : {}),
    });
  } catch {
    // Keep upstream RPC/configuration details out of logs and HTTP responses.
    console.error("Aahana private worker cycle failed.");
    return privateJson({ error: "The worker cycle failed safely. Inspect private server logs." }, 503);
  }
}
