import { NextResponse } from "next/server";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";
import { buildOwnerIntelligenceOverview } from "@/lib/intelligence/owner-overview.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROJECT_PAGE_SIZE = 500;

const privateJson = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

function taskRepository(ownerId) {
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

async function listAllOwnedProjects(session, ownerId) {
  const rows = [];
  for (let offset = 0; ; offset += PROJECT_PAGE_SIZE) {
    const { data, error } = await session
      .from("projects")
      .select("id, project_type, status, updated_at")
      .eq("user_id", ownerId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + PROJECT_PAGE_SIZE - 1);
    if (error) return { data: null, error };
    const page = data || [];
    rows.push(...page);
    if (page.length < PROJECT_PAGE_SIZE) break;
  }
  return { data: rows, error: null };
}

export async function GET() {
  const session = await createSessionClient();
  const { data: { user }, error: authError } = await session.auth.getUser();
  if (authError || !user) return privateJson({ error: "Please sign in to view your intelligence overview." }, 401);

  const { data: projects, error: projectError } = await listAllOwnedProjects(session, user.id);
  if (projectError) {
    console.error("Aahana intelligence project query failed:", projectError.message);
    return privateJson({ error: "Could not load project intelligence." }, 503);
  }

  let taskRecords = null;
  if (process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true") {
    const repository = taskRepository(user.id);
    if (!repository) return privateJson({ error: "Secure task analytics are not configured." }, 503);
    try {
      taskRecords = await repository.listOwned(user.id, 100);
    } catch (error) {
      console.error("Aahana intelligence task query failed:", error?.message || "unknown error");
      return privateJson({ error: "Could not load work intelligence." }, 503);
    }
  }

  return privateJson(buildOwnerIntelligenceOverview({
    projects: projects || [],
    taskRecords,
    taskRecordsLimit: taskRecords === null ? null : 100,
    now: Date.now(),
  }));
}
