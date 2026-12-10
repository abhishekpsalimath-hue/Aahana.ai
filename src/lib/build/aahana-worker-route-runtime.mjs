import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAgentTaskAdapter } from "./supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "./multi-workstream-orchestration-repository.mjs";
import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";
import { getDailyAutonomousBacklogSignals } from "./daily-autonomous-backlog.mjs";

export function aahanaCodingWorkerEnvironmentReady(env = process.env) {
  const workerUrl = typeof env.AAHANA_WORKER_SUPABASE_URL === "string"
    ? env.AAHANA_WORKER_SUPABASE_URL.trim().replace(/\/+$/, "")
    : "";
  const applicationUrl = typeof env.NEXT_PUBLIC_SUPABASE_URL === "string"
    ? env.NEXT_PUBLIC_SUPABASE_URL.trim().replace(/\/+$/, "")
    : "";
  return env.VERCEL_ENV === "preview" &&
    env.AAHANA_WORKER_ENVIRONMENT === "isolated-preview" &&
    workerUrl.startsWith("https://") &&
    applicationUrl.startsWith("https://") &&
    workerUrl !== applicationUrl &&
    typeof env.AAHANA_WORKER_SUPABASE_SECRET_KEY === "string" &&
    env.AAHANA_WORKER_SUPABASE_SECRET_KEY.trim().length > 0;
}
export function createAahanaWorkerTaskRepository(env = process.env) {
  if (!aahanaCodingWorkerEnvironmentReady(env)) {
    throw new Error("The coding worker requires a dedicated isolated Preview Supabase project; production database credentials are not accepted.");
  }
  const url = env.AAHANA_WORKER_SUPABASE_URL.trim().replace(/\/+$/, "");
  const secret = env.AAHANA_WORKER_SUPABASE_SECRET_KEY;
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
  if (!/^backlog:v1:[a-z0-9-]+$/.test(task?.idempotencyKey || "") ||
      !Number.isFinite(task?.createdAt) || task.createdAt < 0) return null;
  const date = new Date(task.createdAt).toISOString().slice(0, 10);
  const proposals = getDailyAutonomousBacklogSignals({ date, now });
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
