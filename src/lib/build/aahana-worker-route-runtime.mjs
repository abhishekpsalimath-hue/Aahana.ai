import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAgentTaskAdapter } from "./supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "./multi-workstream-orchestration-repository.mjs";
import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";
import { getDailyAutonomousBacklogSignals } from "./daily-autonomous-backlog.mjs";

export function createAahanaWorkerTaskRepository(env = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("The server-side Supabase worker credentials are not configured.");
  const client = createSupabaseClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const adapter = createSupabaseAgentTaskAdapter({
    client,
    verifyOwnerDecision: async () => false,
  });
  return createOrchestrationTaskRepository(adapter);
}

export function getAahanaDailyProposalForTask(task, now = Date.now()) {
  const match = /^daily:(\\d{4}-\\d{2}-\\d{2}):[a-z0-9-]+$/.exec(task?.idempotencyKey || "");
  if (!match) return null;
  const proposals = getDailyAutonomousBacklogSignals({ date: match[1], now });
  return proposals.find((proposal) =>
    proposal.idempotencyKey === task.idempotencyKey &&
    proposal.id === task.taskId &&
    proposal.workstream === task.workstream &&
    proposal.title === task.title &&
    proposal.actionScope === task.actionScope
  ) || null;
}

export function getAahanaWritableWorkstream(workstream) {
  return AAHANA_WORKSTREAM_REGISTRY.find((entry) =>
    entry.id === workstream && entry.id !== "student-mode" &&
    entry.allowedActionScopes.includes("draft-change") && entry.writablePathPrefixes.length > 0
  ) || null;
}

export function getAahanaWorkerOwnerId(env = process.env) {
  const value = env.AAHANA_WORKER_OWNER_ID;
  if (typeof value !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error("AAHANA_WORKER_OWNER_ID must be configured with the owner's Supabase UUID.");
  }
  return value;
}

export function aahanaWorkerFlagsEnabled(env = process.env) {
  return env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true" &&
    env.AAHANA_WORKER_ENABLED === "true";
}
