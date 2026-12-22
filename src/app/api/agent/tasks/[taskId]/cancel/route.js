import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { readBoundedJson } from "@/lib/chat/bounded-json.mjs";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateJson = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

async function authenticatedOwner() {
  const sessionClient = await createSessionClient();
  const { data: { user }, error } = await sessionClient.auth.getUser();
  return error || !user ? null : user;
}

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

export async function POST(request, context) {
  if (process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED !== "true") {
    return privateJson({ error: "Autonomous task cancellation is not enabled in this environment." }, 503);
  }

  let sameOrigin = false;
  try {
    const origin = request.headers.get("origin");
    sameOrigin = Boolean(origin) && new URL(origin).origin === new URL(request.url).origin;
  } catch {}
  if (!sameOrigin) return privateJson({ error: "Cross-origin task cancellations are not allowed." }, 403);

  const user = await authenticatedOwner();
  if (!user) return privateJson({ error: "Please sign in to cancel this Aahana task." }, 401);

  let taskId;
  try {
    const params = await context.params;
    taskId = params?.taskId;
  } catch {}
  if (typeof taskId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(taskId)) {
    return privateJson({ error: "A valid taskId is required." }, 400);
  }

  let body;
  try {
    body = await readBoundedJson(request, 2 * 1024);
  } catch (error) {
    return privateJson(
      { error: error?.status === 413 ? "Cancellation request is too large." : "Invalid cancellation request." },
      error?.status || 400,
    );
  }
  const allowedKeys = new Set(["expectedRevision"]);
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !allowedKeys.has(key)) ||
      !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1) {
    return privateJson({ error: "A positive expectedRevision is required." }, 400);
  }

  const repository = serviceRepository(user.id);
  if (!repository) return privateJson({ error: "The secure task service is not configured." }, 503);

  try {
    const current = await repository.getOwned(user.id, taskId);
    if (!current) return privateJson({ error: "Task not found." }, 404);
    if (["completed", "cancelled"].includes(current.task.state)) {
      return privateJson({ error: "This task is already in a terminal state." }, 409);
    }
    const result = await repository.transition({
      ownerId: user.id,
      taskId,
      expectedRevision: body.expectedRevision,
      event: "cancel",
      now: Date.now(),
    });
    if (result.status === "not_found") return privateJson({ error: "Task not found." }, 404);
    if (result.status === "conflict") return privateJson({ error: "Task changed; reload it before cancelling." }, 409);
    return privateJson({ result }, 200);
  } catch (error) {
    console.error("Aahana task cancellation failed:", error?.message || "unknown error");
    return privateJson({ error: "Aahana could not safely cancel this task. Reload it and try again." }, 409);
  }
}
