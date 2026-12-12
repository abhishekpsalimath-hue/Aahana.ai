import { NextResponse } from "next/server";
import { verifyAahanaGitHubActionsRequest } from "@/lib/build/github-actions-oidc.mjs";
import {
  aahanaCodingWorkerEnvironmentReady,
  aahanaWorkerFlagsEnabled,
  createAahanaWorkerTaskRepository,
  getAahanaWorkerOwnerId,
} from "@/lib/build/aahana-worker-route-runtime.mjs";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const json = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

export async function POST(request) {
  try {
    const identity = await verifyAahanaGitHubActionsRequest(request, {
      workflowFile: "aahana-autonomous-coding-worker.yml",
    });
    if (!aahanaCodingWorkerEnvironmentReady() || !aahanaWorkerFlagsEnabled() || process.env.AAHANA_CODING_WORKER_ENABLED !== "true") {
      return json({ status: "disabled" });
    }
    const body = await request.json();
    if (typeof body?.taskId !== "string" || body.taskId.length > 120) {
      return json({ error: "A valid task id is required." }, 400);
    }
    const ownerId = getAahanaWorkerOwnerId();
    const repository = createAahanaWorkerTaskRepository();
    const record = await repository.getOwned(ownerId, body.taskId);
    if (!record) return json({ error: "The claimed task was not found." }, 404);
    if (record.task.state !== "claimed" || record.task.lease?.workerId !== identity.workerId) {
      return json({ error: "The task lease is not owned by this GitHub Actions run." }, 409);
    }
    const event = record.task.attempt >= record.task.maxAttempts ? "fail" : "release";
    const result = await repository.transition({
      ownerId,
      taskId: body.taskId,
      expectedRevision: record.revision,
      event,
      now: Math.max(Date.now(), record.task.updatedAt),
    });
    return json({
      status: result.status === "updated" ? event === "release" ? "retry-queued" : "failed" : result.status,
      taskId: body.taskId,
    }, result.status === "updated" ? 200 : 409);
  } catch (error) {
    console.error("Aahana coding failure transition failed:", error?.message || "unknown error");
    return json({ error: "Aahana could not safely release the failed coding task." }, 503);
  }
}
