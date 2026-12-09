const STEP_STATES = Object.freeze(["queued", "running", "waiting-approval", "succeeded", "failed", "cancelled"]);
const STEP_TRANSITIONS = Object.freeze({
  queued: new Set(["running", "cancelled"]),
  running: new Set(["waiting-approval", "succeeded", "failed", "cancelled"]),
  "waiting-approval": new Set(["queued", "cancelled"]),
  failed: new Set(["queued", "cancelled"]),
  succeeded: new Set(),
  cancelled: new Set(),
});
const MAX_ATTEMPTS = 3;
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u;
const SAFE_REF = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/u;
const SAFE_ERROR = /^[A-Z][A-Z0-9_]{1,63}$/u;
const INPUT_KEYS = new Set(["stepId", "runId", "tenantId", "idempotent", "approvalRequired"]);
const STEP_KEYS = new Set(["stepId", "runId", "tenantId", "state", "idempotent", "approvalRequired", "approvalGranted", "attempt", "maxAttempts", "outputRef", "errorCode", "lastIdempotencyKey"]);

function isPlainDataRecord(value, allowedKeys = null, exactKeys = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    const keys = Reflect.ownKeys(value);
    if (allowedKeys && keys.some((key) => typeof key !== "string" || !allowedKeys.has(key))) return false;
    if (exactKeys && allowedKeys && keys.length !== allowedKeys.size) return false;
    return keys.every((key) => {
      if (typeof key !== "string") return false;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return Boolean(descriptor && Object.hasOwn(descriptor, "value"));
    });
  } catch {
    return false;
  }
}

export function createFlowStepRun(input) {
  if (!isPlainDataRecord(input, INPUT_KEYS)) {
    return { ok: false, error: "Step definition must contain only supported own data fields.", step: null };
  }
  if (![input.stepId, input.runId, input.tenantId].every((value) => typeof value === "string" && SAFE_ID.test(value))) {
    return { ok: false, error: "Step, run and tenant identifiers must be valid bounded IDs.", step: null };
  }
  if (typeof input.idempotent !== "boolean" || typeof input.approvalRequired !== "boolean") {
    return { ok: false, error: "Step retry and approval policies must be explicit booleans.", step: null };
  }
  return {
    ok: true,
    step: Object.freeze({
      stepId: input.stepId,
      runId: input.runId,
      tenantId: input.tenantId,
      state: "queued",
      idempotent: input.idempotent,
      approvalRequired: input.approvalRequired,
      approvalGranted: false,
      attempt: 0,
      maxAttempts: MAX_ATTEMPTS,
      outputRef: null,
      errorCode: null,
      lastIdempotencyKey: null,
    }),
  };
}

/**
 * Advances one isolated workflow step. Only opaque references and stable error
 * codes are recorded; callers must keep raw provider payloads and secrets out
 * of this execution record. This is a deterministic state contract, not an
 * external action runner or durable database.
 */
export function transitionFlowStepRun(step, nextState, {
  approvalGranted = false,
  idempotencyKey = "",
  outputRef = null,
  errorCode = null,
} = {}) {
  if (!isPlainDataRecord(step, STEP_KEYS, true) ||
      ![step.stepId, step.runId, step.tenantId].every((value) => typeof value === "string" && SAFE_ID.test(value)) ||
      typeof step.idempotent !== "boolean" || typeof step.approvalRequired !== "boolean" ||
      typeof step.approvalGranted !== "boolean" || !Number.isInteger(step.attempt) || step.attempt < 0 ||
      step.maxAttempts !== MAX_ATTEMPTS ||
      (step.outputRef !== null && (typeof step.outputRef !== "string" || !SAFE_REF.test(step.outputRef))) ||
      (step.errorCode !== null && (typeof step.errorCode !== "string" || !SAFE_ERROR.test(step.errorCode))) ||
      (step.lastIdempotencyKey !== null && (typeof step.lastIdempotencyKey !== "string" || !SAFE_REF.test(step.lastIdempotencyKey))) ||
      !STEP_STATES.includes(step.state) || !STEP_STATES.includes(nextState)) {
    return { ok: false, error: "Step record or requested state is invalid.", step: null };
  }
  if (!STEP_TRANSITIONS[step.state].has(nextState)) {
    return { ok: false, error: "That step-state transition is not permitted.", step: null };
  }
  if (step.state === "waiting-approval" && nextState === "queued" && approvalGranted !== true) {
    return { ok: false, error: "Explicit approval is required before this step can resume.", step: null };
  }
  if (step.state === "failed" && nextState === "queued") {
    if (!Number.isInteger(step.attempt) || step.attempt >= step.maxAttempts) {
      return { ok: false, error: "Step retry limit reached; manual review is required.", step: null };
    }
    if (!step.idempotent && (typeof idempotencyKey !== "string" || !SAFE_REF.test(idempotencyKey))) {
      return { ok: false, error: "A valid idempotency key is required before retrying this non-idempotent step.", step: null };
    }
    if (!step.idempotent && step.lastIdempotencyKey === idempotencyKey) {
      return { ok: false, error: "This step retry idempotency key has already been used.", step: null };
    }
  }
  if (nextState === "succeeded" && step.approvalRequired && !step.approvalGranted) {
    return { ok: false, error: "This step requires explicit approval before completion.", step: null };
  }
  if (nextState === "succeeded" && outputRef !== null &&
      (typeof outputRef !== "string" || !SAFE_REF.test(outputRef))) {
    return { ok: false, error: "Step output must be represented by a bounded opaque reference.", step: null };
  }
  if (nextState === "failed" && errorCode !== null &&
      (typeof errorCode !== "string" || !SAFE_ERROR.test(errorCode))) {
    return { ok: false, error: "Step failure must use a stable error code, not a raw message or payload.", step: null };
  }
  const attempt = nextState === "running" ? step.attempt + 1 : step.attempt;
  if (!Number.isInteger(attempt) || attempt > step.maxAttempts) {
    return { ok: false, error: "Step attempt limit reached.", step: null };
  }
  return {
    ok: true,
    step: Object.freeze({
      ...step,
      state: nextState,
      approvalGranted: step.approvalGranted || (step.state === "waiting-approval" && nextState === "queued" && approvalGranted === true),
      attempt,
      outputRef: nextState === "succeeded" ? outputRef : step.outputRef,
      errorCode: nextState === "failed" ? errorCode : null,
      ...(step.state === "failed" && nextState === "queued" && !step.idempotent
        ? { lastIdempotencyKey: idempotencyKey }
        : {}),
    }),
  };
}

export const FLOW_STEP_STATES = STEP_STATES;
export const FLOW_STEP_LIMITS = Object.freeze({ maxAttempts: MAX_ATTEMPTS });
