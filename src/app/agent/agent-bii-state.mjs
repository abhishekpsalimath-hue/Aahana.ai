const ACTIVE_PRIORITY = Object.freeze([
  ["claimed", "executing", "Working on a task"],
  ["awaiting-owner-review", "recovery", "Needs your review"],
  ["failed", "recovery", "A task failed"],
  ["blocked", "recovery", "A task is blocked"],
  ["queued", "idle", "A task is queued"],
  ["checkpointed", "idle", "Checkpoint saved"],
  ["cancelled", "idle", "Task cancelled"],
  ["completed", "success", "Latest task completed"],
]);

function ownDataValue(record, key) {
  try {
    if (record === null || typeof record !== "object") return undefined;
    const prototype = Object.getPrototypeOf(record);
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
  } catch {
    return undefined;
  }
}

function collectTaskStates(records) {
  try {
    if (!Array.isArray(records)) return new Set();
    const length = Object.getOwnPropertyDescriptor(records, "length")?.value;
    if (!Number.isSafeInteger(length) || length < 0 || length > 10000) return new Set();
    const states = new Set();
    for (let index = 0; index < length; index += 1) {
      const entry = Object.getOwnPropertyDescriptor(records, String(index));
      if (!entry || !Object.hasOwn(entry, "value")) continue;
      const task = ownDataValue(entry.value, "task");
      const state = ownDataValue(task, "state");
      if (typeof state === "string") states.add(state);
    }
    return states;
  } catch {
    return new Set();
  }
}

/**
 * Translate persisted queue facts into Bii's visible companion state.
 * This is presentation only: it never starts, approves, or executes a task.
 * Only own data properties on plain records are trusted; malformed inputs fail closed.
 */
export function resolveAgentBiiPresentation(records, options = {}) {
  const serviceUnavailable = ownDataValue(options, "serviceUnavailable") === true;
  const busy = ownDataValue(options, "busy") === true;
  if (serviceUnavailable) return Object.freeze({ state: "recovery", label: "Agent service unavailable" });
  if (busy) return Object.freeze({ state: "thinking", label: "Updating task queue" });

  const states = collectTaskStates(records);
  for (const [taskState, biiState, label] of ACTIVE_PRIORITY) {
    if (states.has(taskState)) return Object.freeze({ state: biiState, label });
  }
  return Object.freeze({ state: "idle", label: "Agent standing by" });
}
