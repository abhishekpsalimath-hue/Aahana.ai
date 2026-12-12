import { NextResponse } from "next/server";
import { verifyAahanaGitHubActionsRequest } from "@/lib/build/github-actions-oidc.mjs";
import {
  aahanaCodingWorkerEnvironmentReady,
  aahanaWorkerFlagsEnabled,
  createAahanaWorkerTaskRepository,
  getAahanaDailyProposalForTask,
  getAahanaWorkerOwnerId,
  getAahanaWritableWorkstream,
} from "@/lib/build/aahana-worker-route-runtime.mjs";
import { generateAahanaCodeEdits } from "@/lib/build/aahana-coding-codegen.mjs";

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
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 120_000) return json({ error: "Coding context exceeds the request limit." }, 413);
    const body = await request.json();
    if (!body || typeof body.taskId !== "string" || body.taskId.length > 120 ||
        !Array.isArray(body.contextFiles)) {
      return json({ error: "A task id and bounded repository context are required." }, 400);
    }

    const ownerId = getAahanaWorkerOwnerId();
    const repository = createAahanaWorkerTaskRepository();
    const record = await repository.getOwned(ownerId, body.taskId);
    if (!record) return json({ error: "The claimed task was not found." }, 404);
    if (record.task.state !== "claimed" || record.task.actionScope !== "draft-change" ||
        record.task.lease?.workerId !== identity.workerId ||
        record.task.lease?.expiresAt <= Date.now()) {
      return json({ error: "The task lease is not owned by this GitHub Actions run." }, 409);
    }
    const proposal = getAahanaDailyProposalForTask(record.task);
    const workstream = getAahanaWritableWorkstream(record.task.workstream);
    if (!proposal || !workstream) return json({ error: "The task is outside the daily coding allowlist." }, 403);

    const generated = await generateAahanaCodeEdits({
      env: process.env,
      task: record.task,
      proposal,
      writablePathPrefixes: workstream.writablePathPrefixes,
      contextFiles: body.contextFiles,
      signal: request.signal,
    });
    return json({
      status: "generated",
      taskId: record.task.taskId,
      workstream: record.task.workstream,
      files: generated.files,
      provider: generated.provider,
      model: generated.model,
    });
  } catch (error) {
    console.error("Aahana code generation failed:", error?.message || "unknown error");
    return json({ error: "Aahana could not generate a safe code change." }, 422);
  }
}
