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

/**
 * Translate persisted queue facts into Bii's visible companion state.
 * This is presentation only: it never starts, approves, or executes a task.
 */
export function resolveAgentBiiPresentation(records, { busy = false, serviceUnavailable = false } = {}) {
  if (serviceUnavailable) return Object.freeze({ state: "recovery", label: "Agent service unavailable" });
  if (busy) return Object.freeze({ state: "thinking", label: "Updating task queue" });

  const states = new Set(
    (Array.isArray(records) ? records : [])
      .map((record) => record?.task?.state)
      .filter((value) => typeof value === "string"),
  );

  for (const [taskState, biiState, label] of ACTIVE_PRIORITY) {
    if (states.has(taskState)) return Object.freeze({ state: biiState, label });
  }
  return Object.freeze({ state: "idle", label: "Agent standing by" });
}
