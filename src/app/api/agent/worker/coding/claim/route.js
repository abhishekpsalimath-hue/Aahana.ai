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
import { AAHANA_WORKSTREAM_REGISTRY } from "@/lib/build/workstream-registry.mjs";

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
      return json({ status: "disabled", claimed: false });
    }

    const ownerId = getAahanaWorkerOwnerId();
    const repository = createAahanaWorkerTaskRepository();
    const now = Date.now();
    const workstreams = AAHANA_WORKSTREAM_REGISTRY.filter((entry) =>
      entry.id !== "student-mode" && entry.allowedActionScopes.includes("draft-change") &&
      entry.writablePathPrefixes.length > 0
    );
    let record = null;
    let selectedWorkstream = null;
    for (const entry of workstreams) {
      record = await repository.claimNextDraftChange({
        ownerId,
        workerId: identity.workerId,
        workstream: entry.id,
        now,
        leaseExpiresAt: now + 14 * 60 * 1000,
      });
      if (record) {
        selectedWorkstream = getAahanaWritableWorkstream(entry.id);
        break;
      }
    }
    if (!record) return json({ status: "idle", claimed: false });

    const proposal = getAahanaDailyProposalForTask(record.task, now);
    if (!proposal || !selectedWorkstream) {
      await repository.transition({
        ownerId,
        taskId: record.task.taskId,
        expectedRevision: record.revision,
        event: "release",
        now: now + 1,
      });
      return json({ status: "idle", claimed: false, reason: "task-not-in-daily-allowlist" });
    }

    const safeTask = {
      ...record.task,
      lease: record.task.lease ? {
        workerId: record.task.lease.workerId,
        expiresAt: record.task.lease.expiresAt,
      } : null,
    };
    return json({
      status: "claimed",
      claimed: true,
      revision: record.revision,
      task: safeTask,
      proposal,
      writablePathPrefixes: selectedWorkstream.writablePathPrefixes,
      maxConcurrentWorkers: 1,
    });
  } catch (error) {
    console.error("Aahana coding claim failed:", error?.message || "unknown error");
    return json({ error: "Aahana could not claim a coding task." }, 503);
  }
}
