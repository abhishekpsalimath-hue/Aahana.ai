const WORKSTREAMS = new Set(["core", "aahana", "image", "flow", "shield", "universe"]);
const MAX_RUNTIME_MS = 10 * 60 * 1000;
const MAX_LEASE_MS = 5 * 60 * 1000;
const SHA_PATTERN = /^[a-f0-9]{40}$/i;

function requiredText(value, name, max = 160) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(`${name} must be a non-empty string of at most ${max} characters.`);
  }
  return value.trim();
}

function abortable(promise, signal) {
  if (signal.aborted) return Promise.reject(signal.reason || new Error("Worker cycle cancelled."));
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(signal.reason || new Error("Worker cycle cancelled."));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    Promise.resolve(promise).then(
      (value) => { signal.removeEventListener("abort", onAbort); resolve(value); },
      (error) => { signal.removeEventListener("abort", onAbort); reject(error); },
    );
  });
}

function validateClaim(claim) {
  if (!claim || typeof claim !== "object" || Array.isArray(claim)) {
    throw new TypeError("The task store returned an invalid claim.");
  }
  const task = claim.task;
  if (!task || typeof task !== "object" || Array.isArray(task)) {
    throw new TypeError("The task claim is missing its task.");
  }
  requiredText(task.id, "task.id", 100);
  requiredText(task.idempotencyKey, "task.idempotencyKey", 180);
  requiredText(task.title, "task.title", 160);
  requiredText(task.description, "task.description", 3000);
  if (!WORKSTREAMS.has(task.workstream) || !SHA_PATTERN.test(task.baseSha || "")) {
    throw new Error("The claimed task is outside the approved workstream or commit scope.");
  }
  if (!Number.isFinite(task.approvedAt) || typeof task.approvedBy !== "string" || !task.approvedBy.trim()) {
    throw new Error("The worker will only execute tasks with explicit owner approval.");
  }
  requiredText(claim.leaseToken, "claim.leaseToken", 500);
  if (!Number.isSafeInteger(claim.version) || claim.version < 0) {
    throw new TypeError("The task claim must include a non-negative integer version.");
  }
  if (!Number.isFinite(claim.leaseExpiresAt)) {
    throw new TypeError("The task claim must include a lease expiry timestamp.");
  }
  return claim;
}

function validateOutcome(outcome) {
  if (!outcome || typeof outcome !== "object" || Array.isArray(outcome)) {
    throw new TypeError("The worker executor must return a structured outcome.");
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
 * Execute at most one already-approved task.
 *
 * The store is an adapter contract, not an implementation: claimNextTask must
 * atomically claim one approved queued task and return a versioned lease.
 * renewLease and finishTask must compare the lease token, owner and version
 * atomically. No database, scheduler, timer or provider is activated here.
 */
export async function runSelfBuildWorkerCycle({
  store,
  workerId,
  execute,
  signal,
  now = () => Date.now(),
  maxRuntimeMs = 5 * 60 * 1000,
  leaseMs = 60 * 1000,
} = {}) {
  const owner = requiredText(workerId, "workerId", 120);
  if (!store || typeof store.claimNextTask !== "function" ||
      typeof store.renewLease !== "function" ||
      typeof store.finishTask !== "function" ||
      typeof store.releaseClaim !== "function") {
    throw new TypeError("The task store must implement atomic claim, renew, finish and release operations.");
  }
  if (typeof execute !== "function") throw new TypeError("An isolated task executor is required.");
  if (!Number.isInteger(maxRuntimeMs) || maxRuntimeMs < 1000 || maxRuntimeMs > MAX_RUNTIME_MS ||
      !Number.isInteger(leaseMs) || leaseMs < 1000 || leaseMs > MAX_LEASE_MS) {
    throw new RangeError("Worker runtime and lease must stay within their configured bounds.");
  }
  const startedAt = now();
  if (!Number.isFinite(startedAt) || startedAt < 0) throw new TypeError("The worker clock is invalid.");
  const deadlineAt = startedAt + maxRuntimeMs;
  const abortController = new AbortController();
  const runtimeSignal = AbortSignal.timeout(maxRuntimeMs);
  const workerSignal = AbortSignal.any([abortController.signal, runtimeSignal]);
  const forwardAbort = () => abortController.abort(signal?.reason || new Error("Worker cycle cancelled."));
  if (signal?.aborted) forwardAbort();
  else signal?.addEventListener("abort", forwardAbort, { once: true });

  let claim = null;
  let claimVersion = null;
  let executionStarted = false;
  try {
    if (workerSignal.aborted) return Object.freeze({ status: "cancelled", reason: "cancelled-before-claim" });
    claim = await abortable(store.claimNextTask({
      workerId: owner, now: startedAt, leaseMs,
      allowedWorkstreams: [...WORKSTREAMS], approvedOnly: true,
    }), workerSignal);
    if (!claim) return Object.freeze({ status: "idle", reason: "no-approved-task" });
    validateClaim(claim);
    if (claim.leaseExpiresAt <= startedAt) throw new Error("The task store returned an already-expired lease.");

    claimVersion = claim.version;
    let lastHeartbeatAt = startedAt;
    const heartbeat = async () => {
      if (workerSignal.aborted) throw workerSignal.reason || new Error("Worker cycle cancelled.");
      const at = now();
      if (!Number.isFinite(at) || at >= deadlineAt) {
        abortController.abort(new Error("Worker runtime budget exhausted."));
        throw workerSignal.reason;
      }
      if (at - lastHeartbeatAt < Math.min(1000, Math.floor(leaseMs / 4))) {
        throw new Error("Worker heartbeat was requested too frequently.");
      }
      const renewed = await abortable(store.renewLease({
        taskId: claim.task.id, workerId: owner, leaseToken: claim.leaseToken,
        expectedVersion: claimVersion, now: at, leaseMs,
      }), workerSignal);
      if (!renewed || renewed.committed !== true || !Number.isSafeInteger(renewed.version) ||
          renewed.version <= claimVersion || !Number.isFinite(renewed.leaseExpiresAt) ||
          renewed.leaseExpiresAt <= at || renewed.leaseExpiresAt > at + leaseMs) {
        abortController.abort(new Error("Task lease was lost, expired, or returned an invalid renewal."));
        throw workerSignal.reason;
      }
      claimVersion = renewed.version;
      lastHeartbeatAt = at;
      return Object.freeze({ version: claimVersion, leaseExpiresAt: renewed.leaseExpiresAt });
    };

    let rejectOnAbort;
    const abortPromise = new Promise((_, reject) => { rejectOnAbort = reject; });
    const onWorkerAbort = () => rejectOnAbort(workerSignal.reason || new Error("Worker cycle cancelled."));
    workerSignal.addEventListener("abort", onWorkerAbort, { once: true });
    let rawOutcome;
    try {
      executionStarted = true;
      rawOutcome = await Promise.race([
        Promise.resolve().then(() => execute(Object.freeze({
          task: claim.task, workerId: owner, signal: workerSignal, deadlineAt, heartbeat,
        }))),
        abortPromise,
      ]);
    } finally {
      workerSignal.removeEventListener("abort", onWorkerAbort);
    }
    if (workerSignal.aborted) throw workerSignal.reason || new Error("Worker cycle cancelled.");
    const finishedAt = now();
    if (!Number.isFinite(finishedAt) || finishedAt >= deadlineAt) {
      abortController.abort(new Error("Worker runtime budget exhausted."));
      throw workerSignal.reason;
    }
    const outcome = validateOutcome(rawOutcome);
    const committed = await abortable(store.finishTask({
      taskId: claim.task.id, workerId: owner, leaseToken: claim.leaseToken,
      expectedVersion: claimVersion, now: finishedAt, outcome,
    }), workerSignal);
    if (!committed || committed.committed !== true) {
      throw new Error("Task completion was rejected because the lease or version is no longer current.");
    }
    const taskId = claim.task.id;
    claim = null;
    return Object.freeze({ status: outcome.status, taskId, outcome });
  } catch (error) {
    if (claim && !(executionStarted && workerSignal.aborted)) {
      const at = now();
      const reason = String(error?.message || "Worker execution failed.").slice(0, 500);
      try {
        await store.releaseClaim({
          taskId: claim.task?.id, workerId: owner, leaseToken: claim.leaseToken,
          expectedVersion: claimVersion ?? claim.version, now: Number.isFinite(at) ? at : startedAt,
          reason,
        });
      } catch {
        // The lease expiry/recovery path remains the store's final safety net.
      }
    } else if (claim) {
      // The executor may still be unwinding after cancellation/deadline. Keep its
      // lease fenced until expiry/recovery rather than making the task runnable
      // while stale work may still be mutating its isolated workspace.
    }
    throw error;
  } finally {
    signal?.removeEventListener("abort", forwardAbort);
  }
}