import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { authorizeAahanaWorkerRequest } from "@/lib/build/aahana-worker-engine.mjs";
import { createSupabaseAgentTaskAdapter } from "@/lib/build/supabase-agent-task-adapter.mjs";
import { createOrchestrationTaskRepository } from "@/lib/build/multi-workstream-orchestration-repository.mjs";
import { createAahanaCodingExecutor } from "@/lib/build/aahana-coding-executor.mjs";
import { runAahanaCodingWorkerCycle } from "@/lib/build/aahana-coding-worker-engine.mjs";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const privateJson = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

const REQUIRED_ENV = Object.freeze([
  "AAHANA_WORKER_OWNER_ID",
  "AAHANA_WORKER_ID",
  "AAHANA_WORKER_SECRET",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "AAHANA_GITHUB_APP_ID",
  "AAHANA_GITHUB_PRIVATE_KEY",
  "AAHANA_GITHUB_INSTALLATION_ID",
  "AAHANA_SELF_BUILD_REPOSITORY",
  "GROQ_API_KEY",
  "AAHANA_MODEL",
]);

export async function POST(request) {
  // First rollout is Preview-only. Production remains fail-closed until the
  // owner reviews Preview-generated draft PRs and separately authorizes rollout.
  if (process.env.VERCEL_ENV !== "preview") {
    return privateJson({ error: "The autonomous coding worker is Preview-only during validation." }, 503);
  }

  const enabled =
    process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true" &&
    process.env.AAHANA_WORKER_ENABLED === "true" &&
    process.env.AAHANA_CODING_WORKER_ENABLED === "true";
  if (!authorizeAahanaWorkerRequest({
    authorizationHeader: request.headers.get("authorization"),
    configuredSecret: process.env.AAHANA_WORKER_SECRET,
    enabled: enabled ? "true" : "false",
  })) {
    return privateJson({ error: "Coding worker authentication failed or the worker is disabled." }, 401);
  }

  const missing = REQUIRED_ENV.filter((key) =>
    typeof process.env[key] !== "string" || !process.env[key].trim()
  );
  if (missing.length) {
    return privateJson({
      error: "The isolated coding worker is not fully configured.",
      missing,
    }, 503);
  }

  const repositoryFullName = process.env.AAHANA_SELF_BUILD_REPOSITORY;
  const [owner, repositoryName] = repositoryFullName.split("/");
  if (!owner || !repositoryName || repositoryFullName.split("/").length !== 2) {
    return privateJson({ error: "The self-build repository configuration is invalid." }, 503);
  }

  const serviceClient = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } },
  );
  const adapter = createSupabaseAgentTaskAdapter({
    client: serviceClient,
    // The worker can create draft PRs but can never approve a task.
    verifyOwnerDecision: async () => false,
  });
  const taskRepository = createOrchestrationTaskRepository(adapter);
  const executeTask = createAahanaCodingExecutor({ env: process.env });

  try {
    const result = await runAahanaCodingWorkerCycle({
      repository: taskRepository,
      ownerId: process.env.AAHANA_WORKER_OWNER_ID,
      workerId: process.env.AAHANA_WORKER_ID,
      repositoryFullName,
      executeTask,
      now: Date.now(),
      leaseDurationMs: 240_000,
      signal: request.signal,
    });
    return privateJson(result, result.status === "failed" ? 422 : 200);
  } catch (error) {
    if (request.signal.aborted) return privateJson({ error: "Coding worker request cancelled." }, 499);
    console.error("Aahana coding worker failed:", error?.message || "unknown error");
    return privateJson({ error: "Aahana could not safely execute the coding task." }, 503);
  }
}
