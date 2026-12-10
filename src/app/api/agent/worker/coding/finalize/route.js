import { NextResponse } from "next/server";
import { verifyAahanaGitHubActionsRequest } from "@/lib/build/github-actions-oidc.mjs";
import {
  aahanaCodingWorkerEnvironmentReady,
  aahanaWorkerFlagsEnabled,
  createAahanaWorkerTaskRepository,
  getAahanaWorkerOwnerId,
  getAahanaWritableWorkstream,
} from "@/lib/build/aahana-worker-route-runtime.mjs";
import { isAahanaAutonomousCodingPathAllowed } from "@/lib/build/workstream-registry.mjs";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const REPOSITORY = "abhishekpsalimath-hue/Aahana.ai";
const json = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

async function githubJson(path, token) {
  const response = await fetch("https://api.github.com" + path, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("GitHub evidence lookup failed with HTTP " + response.status + ".");
  return response.json();
}

export async function POST(request) {
  try {
    const identity = await verifyAahanaGitHubActionsRequest(request, {
      workflowFile: "aahana-autonomous-coding-worker.yml",
    });
    if (!aahanaCodingWorkerEnvironmentReady() || !aahanaWorkerFlagsEnabled() || process.env.AAHANA_CODING_WORKER_ENABLED !== "true") {
      return json({ status: "disabled" });
    }
    const githubToken = request.headers.get("x-aahana-github-token") || "";
    if (githubToken.length < 20 || githubToken.length > 512 || !/^[A-Za-z0-9_]+$/.test(githubToken)) {
      return json({ error: "A short-lived GitHub Actions API token is required for private repository evidence." }, 401);
    }
    const body = await request.json();
    const taskId = body?.taskId;
    const branch = body?.branch;
    const commitSha = body?.commitSha;
    const pullRequestNumber = body?.pullRequestNumber;
    const expectedBranch = typeof taskId === "string"
      ? "aahana/auto/" + taskId.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)
      : "";
    if (typeof taskId !== "string" || taskId.length > 120 ||
        typeof branch !== "string" || branch !== expectedBranch ||
        !/^aahana\\/auto\\/[a-z0-9-]{1,80}$/.test(branch) ||
        typeof commitSha !== "string" || !/^[0-9a-f]{40}$/i.test(commitSha) ||
        !Number.isSafeInteger(pullRequestNumber) || pullRequestNumber < 1) {
      return json({ error: "The coding worker supplied invalid pull-request evidence." }, 400);
    }

    const ownerId = getAahanaWorkerOwnerId();
    const repository = createAahanaWorkerTaskRepository();
    const record = await repository.getOwned(ownerId, taskId);
    if (!record) return json({ error: "The claimed task was not found." }, 404);
    if (record.task.state !== "claimed" || record.task.actionScope !== "draft-change" ||
        record.task.lease?.workerId !== identity.workerId ||
        record.task.lease?.expiresAt <= Date.now()) {
      return json({ error: "The task lease is not owned by this GitHub Actions run." }, 409);
    }
    const workstream = getAahanaWritableWorkstream(record.task.workstream);
    if (!workstream) return json({ error: "The task workstream is not writable." }, 403);

    const run = await githubJson("/repos/" + REPOSITORY + "/actions/runs/" + identity.runId, githubToken);
    if (String(run.id) !== identity.runId || run.head_branch !== "main" || run.event !== identity.eventName) {
      return json({ error: "The GitHub Actions run does not match the verified worker identity." }, 403);
    }
    const jobs = await githubJson("/repos/" + REPOSITORY + "/actions/runs/" + identity.runId + "/jobs?per_page=100", githubToken);
    const codingJob = Array.isArray(jobs.jobs) ? jobs.jobs.find((job) => job.name === "coding") : null;
    if (!codingJob || codingJob.conclusion !== "success") {
      return json({ error: "The coding job has not completed successfully." }, 409);
    }

    const pullRequest = await githubJson("/repos/" + REPOSITORY + "/pulls/" + pullRequestNumber, githubToken);
    const taskMarker = "<!-- aahana-task:" + taskId + " -->";
    if (pullRequest.state !== "open" || pullRequest.draft !== true ||
        pullRequest.base?.ref !== "main" || pullRequest.head?.ref !== branch ||
        pullRequest.head?.sha !== commitSha ||
        pullRequest.head?.repo?.full_name !== REPOSITORY ||
        pullRequest.html_url !== "https://github.com/" + REPOSITORY + "/pull/" + pullRequestNumber ||
        typeof pullRequest.body !== "string" || !pullRequest.body.includes(taskMarker)) {
      return json({ error: "The draft pull request does not match the claimed task and commit." }, 409);
    }

    const files = await githubJson("/repos/" + REPOSITORY + "/pulls/" + pullRequestNumber + "/files?per_page=100", githubToken);
    if (!Array.isArray(files) || files.length < 1 || files.length > 20 ||
        files.some((file) => typeof file.filename !== "string" ||
          !isAahanaAutonomousCodingPathAllowed(record.task.workstream, file.filename))) {
      return json({ error: "The pull request contains a path outside the task's workstream allowlist." }, 403);
    }
    const changedFiles = files.map((file) => file.filename);
    const now = Date.now();
    const checkpoint = await repository.transition({
      ownerId,
      taskId,
      expectedRevision: record.revision,
      event: "checkpoint",
      now,
      checkpoint: {
        checkpointId: ("draft-pr-" + taskId).replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100),
        summary: "Draft PR #" + pullRequestNumber + " passed the GitHub Actions test and production-build job.",
        evidenceRef: pullRequest.html_url,
      },
    });
    if (checkpoint.status !== "updated") return json({ error: "Task checkpoint revision conflict." }, 409);
    const review = await repository.transition({
      ownerId,
      taskId,
      expectedRevision: checkpoint.record.revision,
      event: "request-owner-review",
      now: now + 1,
    });
    if (review.status !== "updated") return json({ error: "Owner-review transition conflict." }, 409);

    return json({
      status: "awaiting-owner-review",
      taskId,
      workstream: record.task.workstream,
      pullRequestNumber,
      pullRequestUrl: pullRequest.html_url,
      branch,
      commitSha,
      changedFiles,
      tests: "passed",
      build: "passed",
      completed: false,
      merged: false,
      deployed: false,
      studentModeModified: false,
    });
  } catch (error) {
    console.error("Aahana coding finalization failed:", error?.message || "unknown error");
    return json({ error: "Aahana could not verify and finalize the draft pull request." }, 503);
  }
}
