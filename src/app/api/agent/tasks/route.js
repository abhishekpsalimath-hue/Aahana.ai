import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { readBoundedJson } from "@/lib/chat/bounded-json.mjs";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";
import { createOwnerRequestedTask } from "@/lib/build/owner-requested-task.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateJson = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

function serviceRepository(ownerId) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  const serviceClient = createSupabaseClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const adapter = createSupabaseAgentTaskAdapter({
    client: serviceClient,
    verifyOwnerDecision: async ({ ownerId: taskOwnerId, approverId }) =>
      taskOwnerId === ownerId && approverId === ownerId,
  });
  return createOrchestrationTaskRepository(adapter);
}

async function authenticatedOwner() {
  const sessionClient = await createSessionClient();
  const { data: { user }, error } = await sessionClient.auth.getUser();
  return error || !user ? null : user;
}

export async function GET(request) {
  if (process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED !== "true") {
    return NextResponse.json({ error: "Autonomous task queue is not enabled in this environment." }, { status: 503 });
  }
  const user = await authenticatedOwner();
  if (!user) return NextResponse.json({ error: "Please sign in to view your Aahana tasks." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const taskId = params.get("taskId");
  const rawLimit = params.get("limit");
  const limit = rawLimit === null ? 50 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return privateJson({ error: "Task list limit must be between 1 and 100." }, 400);
  }
  if (taskId !== null && (!taskId || taskId.length > 100)) {
    return privateJson({ error: "A valid taskId is required." }, 400);
  }
  const repository = serviceRepository(user.id);
  if (!repository) return privateJson({ error: "The secure task service is not configured." }, 503);
  try {
    if (taskId !== null) {
      const record = await repository.getOwned(user.id, taskId);
      return privateJson({ record });
    }
    const records = await repository.listOwned(user.id, limit);
    return privateJson({ records });
  } catch (error) {
    console.error("Aahana task lookup failed:", error?.message || "unknown error");
    return privateJson({ error: "Aahana could not load your tasks." }, 503);
  }
}

export async function POST(request) {
  if (process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED !== "true") {
    return NextResponse.json({ error: "Autonomous task queue is not enabled in this environment." }, { status: 503 });
  }
  const origin = request.headers.get("origin");
  let sameOrigin = false;
  try { sameOrigin = Boolean(origin) && new URL(origin).origin === new URL(request.url).origin; } catch {}
  if (!sameOrigin) return NextResponse.json({ error: "Cross-origin task requests are not allowed." }, { status: 403 });
  const user = await authenticatedOwner();
  if (!user) return NextResponse.json({ error: "Please sign in to create an Aahana task." }, { status: 401 });
  let body;
  try {
    body = await readBoundedJson(request, 12 * 1024);
  } catch (error) {
    return NextResponse.json(
      { error: error?.status === 413 ? "Task request is too large." : "Invalid task request." },
      { status: error?.status || 400 },
    );
  }
  let task;
  try {
    task = createOwnerRequestedTask({ body, ownerId: user.id, taskId: randomUUID(), now: Date.now() });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Invalid task request." }, { status: 400 });
  }
  const repository = serviceRepository(user.id);
  if (!repository) return NextResponse.json({ error: "The secure task service is not configured." }, { status: 503 });
  try {
    const result = await repository.enqueue(task);
    return NextResponse.json(result, {
      status: result.inserted ? 201 : 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Aahana task enqueue failed:", error?.message || "unknown error");
    return NextResponse.json({ error: "Aahana could not save this task. Verify the v2 database migration and service configuration." }, { status: 503 });
  }
}
