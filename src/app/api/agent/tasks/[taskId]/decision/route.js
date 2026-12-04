import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { readBoundedJson } from "@/lib/chat/bounded-json.mjs";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateJson = (body, status) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

async function authenticatedOwner() {
  const sessionClient = await createSessionClient();
  const { data: { user }, error } = await sessionClient.auth.getUser();
  return error || !user ? null : user;
}

function isBoundedEvidenceRef(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 300) return false;
  const separator = value.indexOf("://");
  if (separator < 1) return false;
  const scheme = value.slice(0, separator);
  const resource = value.slice(separator + 3);
  return ["ci", "pr", "commit", "artifact", "test", "report", "approval", "run"].includes(scheme) &&
    /^[A-Za-z0-9._~:/-]{1,280}$/.test(resource);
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
    return privateJson({ error: "Autonomous task decisions are not enabled in this environment." }, 503);
  }

  let sameOrigin = false;
  try {
    const origin = request.headers.get("origin");
    sameOrigin = Boolean(origin) && new URL(origin).origin === new URL(request.url).origin;
  } catch {}
  if (!sameOrigin) return privateJson({ error: "Cross-origin task decisions are not allowed." }, 403);

  const user = await authenticatedOwner();
  if (!user) return privateJson({ error: "Please sign in to review this Aahana task." }, 401);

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
    body = await readBoundedJson(request, 4 * 1024);
  } catch (error) {
    return privateJson(
      { error: error?.status === 413 ? "Decision request is too large." : "Invalid decision request." },
      error?.status || 400,
    );
  }

  const allowedKeys = new Set(["decision", "expectedRevision", "evidenceRef"]);
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !allowedKeys.has(key)) ||
      !["approve", "reject"].includes(body.decision) ||
      !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1 ||
      !isBoundedEvidenceRef(body.evidenceRef)) {
    return privateJson({ error: "Provide an approve/reject decision, expected revision and evidence reference." }, 400);
  }

  const repository = serviceRepository(user.id);
  if (!repository) return privateJson({ error: "The secure task service is not configured." }, 503);

  try {
    const current = await repository.getOwned(user.id, taskId);
    if (!current) return privateJson({ error: "Task not found." }, 404);
    if (current.task.actionScope !== "draft-change" || current.task.state !== "awaiting-owner-review") {
      return privateJson({ error: "Only draft changes awaiting owner review can be approved or rejected." }, 409);
    }
    const result = await repository.transition({
      ownerId: user.id,
      taskId,
      expectedRevision: body.expectedRevision,
      event: body.decision,
      now: Date.now(),
      ownerDecision: { approverId: user.id, evidenceRef: body.evidenceRef },
    });
    if (result.status === "not_found") return privateJson({ error: "Task not found." }, 404);
    if (result.status === "conflict") return privateJson({ error: "Task changed; reload it before deciding." }, 409);
    return privateJson({ result }, 200);
  } catch (error) {
    console.error("Aahana owner decision failed:", error?.message || "unknown error");
    return privateJson({ error: "Aahana could not apply this owner decision. Check task state and evidence." }, 409);
  }
}
