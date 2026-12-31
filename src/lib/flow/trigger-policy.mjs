const TRIGGER_TYPES = new Set(["manual", "event", "schedule"]);
const EVENT_TYPES = new Set(["record.created", "record.updated", "review.requested"]);
const SCHEDULES = new Set(["weekday-daily", "daily", "weekly"]);
const MAX_RETRIES = 3;
const MAX_BACKOFF_SECONDS = 3600;
const KEYS = new Set(["type", "event", "schedule", "timeZone", "approvalRequired", "retry"]);

function readRecord(value) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const result = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !KEYS.has(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function readRetry(value) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const allowed = new Set(["maxAttempts", "backoffSeconds"]);
    const result = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowed.has(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function validTimeZone(value) {
  if (typeof value !== "string" || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate a declarative trigger policy only. This module does not register
 * schedules, subscribe to events, execute workflows, or perform external I/O.
 */
export function validateFlowTriggerPolicy(input) {
  const values = readRecord(input);
  if (!values || !TRIGGER_TYPES.has(values.type)) {
    return { valid: false, errors: ["Trigger policy must be a plain object with a supported trigger type."], policy: null };
  }
  const errors = [];
  if (values.approvalRequired !== true) {
    errors.push("Human approval is mandatory for every Flow trigger policy.");
  }
  const retry = readRetry(values.retry);
  if (!retry || !Number.isInteger(retry.maxAttempts) || retry.maxAttempts < 1 || retry.maxAttempts > MAX_RETRIES ||
      !Number.isInteger(retry.backoffSeconds) || retry.backoffSeconds < 1 || retry.backoffSeconds > MAX_BACKOFF_SECONDS) {
    errors.push("Retry policy must use 1–3 total attempts and a 1–3600 second backoff.");
  }
  if (values.type === "event") {
    if (!EVENT_TYPES.has(values.event)) errors.push("Event trigger is not in the approved event catalogue.");
    if (Object.hasOwn(values, "schedule") || Object.hasOwn(values, "timeZone")) {
      errors.push("Event triggers cannot include schedule settings.");
    }
  }
  if (values.type === "schedule") {
    if (!SCHEDULES.has(values.schedule)) errors.push("Schedule is not in the approved schedule catalogue.");
    if (!validTimeZone(values.timeZone)) errors.push("A valid IANA time zone is required for scheduled triggers.");
    if (Object.hasOwn(values, "event")) errors.push("Scheduled triggers cannot include event settings.");
  }
  if (values.type === "manual" &&
      (Object.hasOwn(values, "event") || Object.hasOwn(values, "schedule") || Object.hasOwn(values, "timeZone"))) {
    errors.push("Manual triggers cannot include event or schedule settings.");
  }
  if (errors.length) return { valid: false, errors, policy: null };
  const policy = {
    type: values.type,
    approvalRequired: true,
    retry: Object.freeze({ maxAttempts: retry.maxAttempts, backoffSeconds: retry.backoffSeconds }),
    externalActionsEnabled: false,
    ...(values.type === "event" ? { event: values.event } : {}),
    ...(values.type === "schedule" ? { schedule: values.schedule, timeZone: values.timeZone } : {}),
  };
  return { valid: true, errors: [], policy: Object.freeze(policy) };
}

export const FLOW_TRIGGER_LIMITS = Object.freeze({
  triggerTypes: Object.freeze([...TRIGGER_TYPES]),
  events: Object.freeze([...EVENT_TYPES]),
  schedules: Object.freeze([...SCHEDULES]),
  maxAttempts: MAX_RETRIES,
  maxBackoffSeconds: MAX_BACKOFF_SECONDS,
});
