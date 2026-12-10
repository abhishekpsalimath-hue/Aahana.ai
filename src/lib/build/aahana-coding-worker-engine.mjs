import { AAHANA_WORKSTREAM_REGISTRY, isAahanaAutonomousCodingPathAllowed } from "./workstream-registry.mjs";
import { getDailyAutonomousBacklogSignals } from "./daily-autonomous-backlog.mjs";

const DEFAULT_LEASE_MS = 5 * 60 * 1000;
const MAX_LEASE_MS = 15 * 60 * 1000;

function requireOwner(value) {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new TypeError("A valid configured owner UUID is required.");
  }
  return value;
}

function requireWorkerId(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9._-]{1,100}$/.test(value)) {
    throw new TypeError("A valid configured worker id is required.");
  }
  return value;
}

function proposalForTask(task, now) {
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
function validateEvidence(evidence, task, repositoryFullName) {
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) {
    throw new TypeError("The coding executor did not return reviewable evidence.");
  }
  const expectedPrefix = "https://github.com/" + repositoryFullName + "/pull/";
  const prNumber = evidence.pullRequestNumber;
  if (evidence.status !== "draft-pr-created" ||
      typeof evidence.branch !== "string" || !/^aahana\/auto\/[a-z0-9-]{1,80}$/.test(evidence.branch) ||
      typeof evidence.commitSha !== "string" || !/^[0-9a-f]{40}$/i.test(evidence.commitSha) ||
      !Number.isSafeInteger(prNumber) || prNumber < 1 ||
      evidence.pullRequestUrl !== expectedPrefix + prNumber ||
      evidence.tests?.status !== "passed" || evidence.tests?.exitCode !== 0 ||
      evidence.build?.status !== "passed" || evidence.build?.exitCode !== 0 ||
      !Array.isArray(evidence.changedFiles) || evidence.changedFiles.length < 1 ||
      evidence.changedFiles.length > 20) {
    throw new Error("Coding evidence is incomplete or failed the draft-PR contract.");
  }
  for (const path of evidence.changedFiles) {
    if (!isAahanaAutonomousCodingPathAllowed(task.workstream, path)) {
      throw new Error("The coding executor changed a path outside the task workstream allowlist.");
    }
  }
  return Object.freeze({
    branch: evidence.branch,
    commitSha: evidence.commitSha,
    pullRequestNumber: prNumber,
    pullRequestUrl: evidence.pullRequestUrl,
    changedFiles: Object.freeze([...evidence.changedFiles]),
    tests: Object.freeze({ status: "passed", exitCode: 0 }),
    build: Object.freeze({ status: "passed", exitCode: 0 }),
  });
}

/**
 * Claims and processes exactly one daily draft-change task.
 * Code is never merged or deployed: successful work ends in owner review.
 */
export async function runAahanaCodingWorkerCycle({
  repository,
  ownerId: ownerInput,
  workerId: workerInput,
  executeTask,
  repositoryFullName = "abhishekpsalimath-hue/Aahana.ai",
  now = Date.now(),
  leaseDurationMs = DEFAULT_LEASE_MS,
  signal,
} = {}) {
  const ownerId = requireOwner(ownerInput);
  const workerId = requireWorkerId(workerInput);
  if (!repository || typeof repository.claimNextDraftChange !== "function" ||
      typeof repository.transition !== "function") {
    throw new TypeError("The owner-scoped draft-change repository is required.");
  }
  if (typeof executeTask !== "function") throw new TypeError("A trusted coding executor is required.");
  if (!Number.isSafeInteger(now) || now < 0 ||
      !Number.isSafeInteger(leaseDurationMs) ||
      leaseDurationMs < 5_000 || leaseDurationMs > MAX_LEASE_MS) {
    throw new RangeError("Worker time or lease duration is outside its safe bounds.");
  }
  if (typeof repositoryFullName !== "string" ||
      !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repositoryFullName)) {
    throw new TypeError("A canonical repository owner/name is required.");
  }

  const workstreams = AAHANA_WORKSTREAM_REGISTRY.filter((entry) =>
    entry.id !== "student-mode" && entry.allowedActionScopes.includes("draft-change") &&
    entry.writablePathPrefixes.length > 0
  );
  let claimed = null;
  for (const workstream of workstreams) {
    claimed = await repository.claimNextDraftChange({
      ownerId,
      workerId,
      workstream: workstream.id,
      now,
      leaseExpiresAt: now + leaseDurationMs,
    });
    if (claimed) break;
  }
  if (!claimed) {
    return Object.freeze({
      status: "idle",
      claimed: false,
      executed: false,
      maxConcurrentWorkers: 1,
      studentModeModified: false,
    });
  }

  if (signal?.aborted) {
    await repository.transition({ ownerId, taskId: claimed.task.taskId, expectedRevision: claimed.revision, event: "release", now: now + 1 });
    return Object.freeze({ status: "cancelled", claimed: true, executed: false, taskId: claimed.task.taskId });
  }
  const task = claimed.task;
  const proposal = proposalForTask(task, now);
  if (!proposal) {
    const released = await repository.transition({
      ownerId, taskId: task.taskId, expectedRevision: claimed.revision,
      event: "release", now: now + 1,
    });
    return Object.freeze({
      status: "not-executable",
      claimed: true,
      executed: false,
      reason: "task-is-not-in-the-canonical-daily-backlog",
      transition: released.status,
      taskId: task.taskId,
    });
  }

  const registryEntry = workstreams.find((entry) => entry.id === task.workstream);
  let revision = claimed.revision;
  try {
    const rawEvidence = await executeTask({
      task: Object.freeze({ ...task }),
      proposal,
      writablePathPrefixes: registryEntry.writablePathPrefixes,
      repositoryFullName,
      signal,
    });
    const evidence = validateEvidence(rawEvidence, task, repositoryFullName);
    const checkpoint = await repository.transition({
      ownerId,
      taskId: task.taskId,
      expectedRevision: revision,
      event: "checkpoint",
      now: now + 1,
      checkpoint: {
        checkpointId: ("draft-pr-" + task.taskId).replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100),
        summary: "Created draft PR #" + evidence.pullRequestNumber + "; unit tests and production build passed.",
        evidenceRef: evidence.pullRequestUrl,
      },
    });
    if (checkpoint.status !== "updated") {
      return Object.freeze({
        status: "conflict",
        claimed: true,
        executed: true,
        reason: "checkpoint-revision-conflict",
        taskId: task.taskId,
        pullRequestUrl: evidence.pullRequestUrl,
      });
    }
    revision = checkpoint.record.revision;
    const review = await repository.transition({
      ownerId,
      taskId: task.taskId,
      expectedRevision: revision,
      event: "request-owner-review",
      now: now + 2,
    });
    if (review.status !== "updated") {
      return Object.freeze({
        status: "conflict",
        claimed: true,
        executed: true,
        reason: "owner-review-revision-conflict",
        taskId: task.taskId,
        pullRequestUrl: evidence.pullRequestUrl,
      });
    }
    return Object.freeze({
      status: "awaiting-owner-review",
      claimed: true,
      executed: true,
      taskId: task.taskId,
      workstream: task.workstream,
      pullRequestNumber: evidence.pullRequestNumber,
      pullRequestUrl: evidence.pullRequestUrl,
      branch: evidence.branch,
      commitSha: evidence.commitSha,
      changedFiles: evidence.changedFiles,
      tests: evidence.tests,
      build: evidence.build,
      completed: false,
      merged: false,
      deployed: false,
      maxConcurrentWorkers: 1,
      studentModeModified: false,
    });
  } catch (error) {
    const event = task.attempt >= task.maxAttempts ? "fail" : "release";
    const failed = await repository.transition({
      ownerId,
      taskId: task.taskId,
      expectedRevision: revision,
      event,
      now: now + 3,
    }).catch(() => null);
    return Object.freeze({
      status: "failed",
      claimed: true,
      executed: false,
      reason: error?.message || "coding-executor-failed",
      retryScheduled: event === "release" && failed?.status === "updated",
      transition: failed?.status || "unavailable",
      taskId: task.taskId,
    });
  }
}
