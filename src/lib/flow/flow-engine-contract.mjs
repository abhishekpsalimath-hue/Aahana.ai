const STATES = Object.freeze(["queued", "running", "waiting-approval", "succeeded", "failed", "cancelled"]);
const TERMINAL = new Set(["succeeded", "failed", "cancelled"]);
const TRANSITIONS = Object.freeze({
  queued: new Set(["running", "cancelled"]),
  running: new Set(["waiting-approval", "succeeded", "failed", "cancelled"]),
  "waiting-approval": new Set(["running", "cancelled"]),
  succeeded: new Set(),
  failed: new Set(["queued"]),
  cancelled: new Set(),
});
const MAX_ATTEMPTS = 3;
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function createFlowRun({ runId, workflowId, tenantId, now = new Date().toISOString() } = {}) {
  if (![runId, workflowId, tenantId].every((value) => typeof value === "string" && SAFE_ID.test(value))) {
    return { ok: false, error: "Run, workflow and tenant identifiers must be valid bounded IDs." };
  }
  if (typeof now !== "string" || !Number.isFinite(Date.parse(now))) {
    return { ok: false, error: "A valid run timestamp is required." };
  }
  return {
    ok: true,
    run: Object.freeze({
      runId, workflowId, tenantId, state: "queued", attempt: 0,
      createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(),
      externalSideEffectsStarted: false, approvalRequired: false,
    }),
  };
}

export function transitionFlowRun(run, nextState, { now = new Date().toISOString(), approvalGranted = false } = {}) {
  if (!run || typeof run !== "object" || !STATES.includes(run.state) || !STATES.includes(nextState)) {
    return { ok: false, error: "Run record or requested state is invalid.", run: null };
  }
  if (!TRANSITIONS[run.state].has(nextState)) {
    return { ok: false, error: "That run-state transition is not permitted.", run: null };
  }
  if (typeof now !== "string" || !Number.isFinite(Date.parse(now))) {
    return { ok: false, error: "A valid transition timestamp is required.", run: null };
  }
  if (run.state === "waiting-approval" && nextState === "running" && approvalGranted !== true) {
    return { ok: false, error: "A verified human approval is required to resume this run.", run: null };
  }
  const attempt = nextState === "running" ? run.attempt + 1 : run.attempt;
  if (attempt > MAX_ATTEMPTS) {
    return { ok: false, error: "Retry limit reached; manual review is required.", run: null };
  }
  const updated = Object.freeze({ ...run, state: nextState, attempt, updatedAt: new Date(now).toISOString() });
  return { ok: true, run: updated };
}

export function canRetryFlowStep({ idempotent, idempotencyKey, attempt = 0 } = {}) {
  if (!Number.isInteger(attempt) || attempt < 0 || attempt >= MAX_ATTEMPTS) {
    return { allowed: false, reason: "Retry limit reached." };
  }
  if (idempotent !== true && (typeof idempotencyKey !== "string" || idempotencyKey.length < 8 || idempotencyKey.length > 128 || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/u.test(idempotencyKey))) {
    return { allowed: false, reason: "Non-idempotent actions require a valid durable idempotency key before retry." };
  }
  return { allowed: true, reason: "Retry is eligible subject to the workflow's approval and authorization policies." };
}

export const FLOW_RUN_STATES = STATES;
export const FLOW_ENGINE_LIMITS = Object.freeze({ maxAttempts: MAX_ATTEMPTS, terminalStates: Object.freeze([...TERMINAL]) });
