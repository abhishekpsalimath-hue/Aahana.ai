import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";

const WRITABLE_WORKSTREAMS = new Set(
  AAHANA_WORKSTREAM_REGISTRY
    .filter((entry) => entry.allowedActionScopes.includes("draft-change"))
    .map((entry) => entry.id),
);
const MAX_RUNTIME_MS = 10 * 60 * 1000;
const MAX_LEASE_MS = 5 * 60 * 1000;

function requiredText(value, name, max = 180) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(`${name} must be a non-empty string of at most ${max} characters.`);
  }
  return value.trim();
}

function validateClaim(claim, ownerId, startedAt, leaseMs) {
  if (!claim || typeof claim !== "object" || Array.isArray(claim) || !claim.task ||
      typeof claim.task !== "object" || Array.isArray(claim.task)) {
    throw new TypeError("The task store returned an invalid claim.");
  }
  const task = claim.task;
  requiredText(task.id, "task.id", 100);
  requiredText(task.idempotencyKey, "task.idempotencyKey", 180);
  requiredText(task.ownerId, "task.ownerId", 160);
  if (task.ownerId !== ownerId) throw new Error("The claimed task is outside the requested owner scope.");
  requiredText(task.title, "task.title", 160);
  requiredText(task.description, "task.description", 3000);
  if (!WRITABLE_WORKSTREAMS.has(task.workstream)) {
    throw new Error("The claimed task is outside the approved writable workstreams.");
  }
  if (!Number.isFinite(task.approvedAt) || task.approvedAt < 0) {
    throw new Error("The worker requires explicit owner approval.");
  }
  const approvedBy = requiredText(task.approvedBy, "task.approvedBy", 160);
  if (approvedBy !== ownerId || task.approvedAt > startedAt) {
    throw new Error("The task approval must be attributable to this owner and predate the worker claim.");
  }
  requiredText(claim.leaseToken, "claim.leaseToken", 500);
  if (!Number.isSafeInteger(claim.version) || claim.version < 0 ||
      !Number.isFinite(claim.leaseExpiresAt) ||
      claim.leaseExpiresAt <= startedAt ||
      claim.leaseExpiresAt > startedAt + leaseMs) {
    throw new Error("The task store returned an invalid or out-of-bounds lease.");
  }
  return claim;
}

function validateOutcome(outcome) {
  if (!outcome || typeof outcome !== "object" || Array.isArray(outcome)) {
    throw new TypeError("The executor must return a structured outcome.");
  }
  if (outcome.status === "proposed") {
    let url;
    try { url = new URL(outcome.url); } catch {}
    if (!url || url.protocol !== "https:" || url.hostname !== "github.com" ||
        !/^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/\d+\/?$/.test(url.pathname)) {
      throw new Error("A proposed outcome must reference an HTTPS GitHub pull request.");
    }
    return Object.freeze({ status: "proposed", url: url.toString() });
  }
  if (outcome.status === "blocked" || outcome.status === "failed") {
    return Object.freeze({
      status: outcome.status,
      reason: requiredText(outcome.reason, "outcome.reason", 500),
    });
  }
  throw new Error("The worker outcome must be proposed, blocked, or failed.");
}

/**
 * Run one already-approved task through a store adapter and an externally
 * isolated executor. This module does not provide a scheduler, database,
 * sandbox, trigger, or production activation mechanism.
 *
 * The adapter MUST implement owner-scoped atomic claims and compare-and-swap
 * lease operations. The executor MUST enforce its own filesystem/network/tool
 * sandbox; this policy wrapper is not a sandbox.
 */
export async function runOwnerFencedWorkerCycle({
  store,
  ownerId,
  workerId,
  execute,
  signal,
  now = () => Date.now(),
  maxRuntimeMs = 5 * 60 * 1000,
  leaseMs = 60 * 1000,
} = {}) {
  const owner = requiredText(ownerId, "ownerId", 160);
  const worker = requiredText(workerId, "workerId", 120);
  if (!store || typeof store.claimNextTask !== "function" ||
      typeof store.renewLease !== "function" ||
      typeof store.finishTask !== "function" ||
      typeof store.releaseClaim !== "function") {
    throw new TypeError("The store must implement atomic claim, renew, finish and release operations.");
  }
  if (typeof execute !== "function") throw new TypeError("An isolated executor is required.");
  if (!Number.isInteger(maxRuntimeMs) || maxRuntimeMs < 1000 || maxRuntimeMs > MAX_RUNTIME_MS ||
      !Number.isInteger(leaseMs) || leaseMs < 1000 || leaseMs > MAX_LEASE_MS) {
    throw new RangeError("Worker runtime and lease must remain within configured bounds.");
  }
  if (signal && (typeof signal.addEventListener !== "function" || typeof signal.removeEventListener !== "function")) {
    throw new TypeError("signal must be an AbortSignal when provided.");
  }

  const startedAt = now();
  if (!Number.isFinite(startedAt) || startedAt < 0) throw new TypeError("The worker clock is invalid.");
  const controller = new AbortController();
  const forwardAbort = () => controller.abort(signal?.reason || new Error("Worker cycle cancelled."));
  if (signal?.aborted) forwardAbort();
  else signal?.addEventListener("abort", forwardAbort, { once: true });

  let claim = null;
  let version = null;
  let executionStarted = false;
  let runtimeTimer;
  let abortListener;
  try {
    if (controller.signal.aborted) return Object.freeze({ status: "cancelled", reason: "cancelled-before-claim" });
    claim = await store.claimNextTask({
      ownerId: owner, workerId: worker, now: startedAt, leaseMs,
      allowedWorkstreams: [...WRITABLE_WORKSTREAMS], approvedOnly: true,
    });
    if (!claim) return Object.freeze({ status: "idle", reason: "no-approved-task" });
    validateClaim(claim, owner, startedAt, leaseMs);
    version = claim.version;
    if (controller.signal.aborted) {
      throw controller.signal.reason || new Error("Worker cycle cancelled after claim.");
    }

    const deadlineAt = startedAt + maxRuntimeMs;
    let lastHeartbeatAt = startedAt;
    let leaseExpiresAt = claim.leaseExpiresAt;
    const heartbeat = async () => {
      if (controller.signal.aborted) throw controller.signal.reason || new Error("Worker cycle cancelled.");
      const at = now();
      if (!Number.isFinite(at) || at >= deadlineAt || at >= leaseExpiresAt) {
        controller.abort(new Error("Worker runtime or lease expired."));
        throw controller.signal.reason;
      }
      if (at - lastHeartbeatAt < Math.min(1000, Math.floor(leaseMs / 4))) {
        throw new Error("Worker heartbeat was requested too frequently.");
      }
      const renewed = await store.renewLease({
        ownerId: owner, taskId: claim.task.id, workerId: worker,
        leaseToken: claim.leaseToken, expectedVersion: version, now: at, leaseMs,
      });
      if (!renewed || renewed.committed !== true || !Number.isSafeInteger(renewed.version) ||
          renewed.version <= version || !Number.isFinite(renewed.leaseExpiresAt) ||
          renewed.leaseExpiresAt <= at || renewed.leaseExpiresAt > at + leaseMs) {
        controller.abort(new Error("The task lease was lost or renewal was invalid."));
        throw controller.signal.reason;
      }
      version = renewed.version;
      leaseExpiresAt = renewed.leaseExpiresAt;
      lastHeartbeatAt = at;
      return Object.freeze({ version, leaseExpiresAt });
    };

    const abortPromise = new Promise((_, reject) => {
      abortListener = () => reject(controller.signal.reason || new Error("Worker cycle cancelled."));
      controller.signal.addEventListener("abort", abortListener, { once: true });
    });
    runtimeTimer = setTimeout(() => controller.abort(new Error("Worker runtime budget exhausted.")), maxRuntimeMs);
    executionStarted = true;
    const rawOutcome = await Promise.race([
      Promise.resolve().then(() => execute(Object.freeze({
        task: claim.task, ownerId: owner, workerId: worker,
        signal: controller.signal, deadlineAt, heartbeat,
      }))),
      abortPromise,
    ]);
    if (controller.signal.aborted) throw controller.signal.reason || new Error("Worker cycle cancelled.");

    const finishedAt = now();
    if (!Number.isFinite(finishedAt) || finishedAt >= deadlineAt || finishedAt >= leaseExpiresAt) {
      controller.abort(new Error("Worker deadline or lease expired before completion."));
      throw controller.signal.reason;
    }
    const outcome = validateOutcome(rawOutcome);
    const committed = await store.finishTask({
      ownerId: owner, taskId: claim.task.id, workerId: worker,
      leaseToken: claim.leaseToken, expectedVersion: version, now: finishedAt, outcome,
    });
    if (!committed || committed.committed !== true) {
      throw new Error("Task completion was rejected because the lease or version is no longer current.");
    }
    const taskId = claim.task.id;
    claim = null;
    return Object.freeze({ status: outcome.status, taskId, outcome });
  } catch (error) {
    if (claim && !executionStarted) {
      const at = now();
      try {
        await store.releaseClaim({
          ownerId: owner, taskId: claim.task.id, workerId: worker,
          leaseToken: claim.leaseToken, expectedVersion: version ?? claim.version,
          now: Number.isFinite(at) ? at : startedAt,
          reason: String(error?.message || "Worker claim rejected.").slice(0, 500),
        });
      } catch {
        // Store-side lease expiry/recovery remains the final safety net.
      }
    }
    // Once execution starts, retain the fenced lease on cancellation/failure:
    // stale executor work may still be unwinding in its isolated environment.
    throw error;
  } finally {
    if (runtimeTimer) clearTimeout(runtimeTimer);
    if (abortListener) controller.signal.removeEventListener("abort", abortListener);
    signal?.removeEventListener("abort", forwardAbort);
  }
}
