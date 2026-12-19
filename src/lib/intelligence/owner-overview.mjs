const TERMINAL_STATES = new Set(["completed", "failed", "cancelled"]);
const VALID_STATES = ["queued", "claimed", "checkpointed", "awaiting-owner-review", "blocked", "failed", "completed", "cancelled"];

function timestamp(value) {
  const parsed = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Produces an owner-scoped, source-transparent overview from existing project
 * and orchestration records. Missing task data stays unavailable, not zero.
 */
export function buildOwnerIntelligenceOverview({
  projects = [],
  taskRecords = null,
  taskRecordsLimit = null,
  now = Date.now(),
} = {}) {
  if (!Array.isArray(projects)) throw new TypeError("Projects must be an array.");
  if (taskRecords !== null && !Array.isArray(taskRecords)) {
    throw new TypeError("Task records must be an array or null.");
  }
  if (!Number.isFinite(now) || now < 0) throw new RangeError("A valid current timestamp is required.");

  const projectRows = projects.filter((item) => item && typeof item === "object");
  const projectFreshnessCutoff = now - 14 * 24 * 60 * 60 * 1000;
  const projectSummary = {
    total: projectRows.length,
    active: projectRows.filter((item) => item.status === "active").length,
    recentlyUpdated: projectRows.filter((item) => {
      const updated = timestamp(item.updated_at);
      return updated !== null && updated >= now - 7 * 24 * 60 * 60 * 1000;
    }).length,
    stale: projectRows.filter((item) => {
      const updated = timestamp(item.updated_at);
      return updated !== null && updated < projectFreshnessCutoff;
    }).length,
    byType: {},
  };
  for (const item of projectRows) {
    const type = typeof item.project_type === "string" && item.project_type
      ? item.project_type : "other";
    projectSummary.byType[type] = (projectSummary.byType[type] || 0) + 1;
  }

  if (taskRecords === null) {
    return Object.freeze({
      generatedAt: now,
      sources: { projects: "available", tasks: "not_configured" },
      projects: projectSummary,
      work: null,
      operations: null,
    });
  }

  const tasks = taskRecords
    .map((record) => record?.task)
    .filter((task) => task && typeof task === "object");
  const states = Object.fromEntries(VALID_STATES.map((state) => [state, 0]));
  const workstreams = {};
  for (const task of tasks) {
    if (Object.hasOwn(states, task.state)) states[task.state] += 1;
    const stream = typeof task.workstream === "string" && task.workstream
      ? task.workstream : "unassigned";
    workstreams[stream] = (workstreams[stream] || 0) + 1;
  }
  const terminalCount = tasks.filter((task) => TERMINAL_STATES.has(task.state)).length;
  const completedCount = states.completed;
  const waitingCount = states.queued + states.checkpointed + states["awaiting-owner-review"];
  const blockedCount = states.blocked + states.failed;
  const activeLeaseCount = tasks.filter((task) => {
    const expiresAt = timestamp(task.lease?.expiresAt);
    return task.state === "claimed" && expiresAt !== null && expiresAt > now;
  }).length;
  const expiredLeaseCount = tasks.filter((task) => {
    const expiresAt = timestamp(task.lease?.expiresAt);
    return task.state === "claimed" && expiresAt !== null && expiresAt <= now;
  }).length;
  const durations = tasks
    .filter((task) => task.state === "completed")
    .map((task) => {
      const start = timestamp(task.startedAt ?? task.createdAt);
      const end = timestamp(task.updatedAt);
      return start !== null && end !== null && end >= start ? end - start : null;
    })
    .filter((value) => value !== null)
    .sort((a, b) => a - b);

  return Object.freeze({
    generatedAt: now,
    sources: { projects: "available", tasks: "available", taskRecords: tasks.length, taskRecordsLimit },
    projects: projectSummary,
    work: {
      total: tasks.length,
      completed: completedCount,
      inProgress: states.claimed,
      waiting: waitingCount,
      blockedOrFailed: blockedCount,
      completionRate: terminalCount ? Math.round((completedCount / terminalCount) * 100) : null,
      states,
      byWorkstream: workstreams,
      medianCompletionMs: durations.length
        ? durations.length % 2
          ? durations[Math.floor(durations.length / 2)]
          : (durations[durations.length / 2 - 1] + durations[durations.length / 2]) / 2
        : null,
    },
    operations: {
      queueDepth: states.queued + states.checkpointed,
      awaitingOwnerReview: states["awaiting-owner-review"],
      activeLeases: activeLeaseCount,
      expiredLeases: expiredLeaseCount,
      blocked: states.blocked,
      failed: states.failed,
      cancelled: states.cancelled,
    },
  });
}
