const TASK_STATES = Object.freeze([
  "queued", "claimed", "checkpointed", "awaiting-owner-review",
  "blocked", "failed", "completed", "cancelled",
]);

const ACTIVE_TASK_STATES = new Set(["queued", "claimed", "checkpointed", "awaiting-owner-review"]);
const TERMINAL_TASK_STATES = new Set(["completed", "failed", "cancelled"]);

function countBy(items, keyOf) {
  const counts = {};
  for (const item of items) {
    const key = keyOf(item);
    if (typeof key !== "string" || !key) continue;

    // Define untrusted grouping keys as own data properties. Assignment to
    // "__proto__" on a normal object mutates its prototype instead of counting it.
    if (!Object.hasOwn(counts, key)) {
      Object.defineProperty(counts, key, {
        value: 0,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    counts[key] += 1;
  }
  return counts;
}

function safeTimestamp(value) {
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Build a privacy-minimised, deterministic summary from records already scoped
 * to the authenticated owner by the calling server-side repository.
 *
 * This function performs no I/O and never accepts raw database clients.
 */
export function buildIntelligenceOverview({ projects = [], tasks = [], now = Date.now() } = {}) {
  if (!Array.isArray(projects) || !Array.isArray(tasks)) {
    throw new TypeError("Projects and tasks must be arrays.");
  }
  if (!Number.isFinite(now) || now < 0) throw new RangeError("now must be a non-negative timestamp.");

  const normalizedProjects = projects.filter((item) => item && typeof item === "object");
  const normalizedTasks = tasks.map((record) => record?.task).filter((task) =>
    task && typeof task === "object" && TASK_STATES.includes(task.state)
  );

  const projectStatus = countBy(normalizedProjects, (project) =>
    typeof project.status === "string" ? project.status : "unknown"
  );
  const taskState = countBy(normalizedTasks, (task) => task.state);
  const taskWorkstream = countBy(normalizedTasks, (task) =>
    typeof task.workstream === "string" ? task.workstream : "unassigned"
  );

  const recentActivity = normalizedTasks
    .map((task) => ({
      title: typeof task.title === "string" ? task.title.slice(0, 160) : "Untitled task",
      state: task.state,
      workstream: typeof task.workstream === "string" ? task.workstream : "unassigned",
      updatedAt: safeTimestamp(task.updatedAt),
    }))
    .filter((item) => item.updatedAt !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 8);

  const activeTasks = normalizedTasks.filter((task) => ACTIVE_TASK_STATES.has(task.state)).length;
  const completedTasks = normalizedTasks.filter((task) => task.state === "completed").length;
  const terminalTasks = normalizedTasks.filter((task) => TERMINAL_TASK_STATES.has(task.state)).length;

  return Object.freeze({
    generatedAt: now,
    business: Object.freeze({
      projects: normalizedProjects.length,
      projectsByStatus: Object.freeze(projectStatus),
    }),
    work: Object.freeze({
      tasks: normalizedTasks.length,
      activeTasks,
      completedTasks,
      terminalTasks,
      tasksByState: Object.freeze(taskState),
      tasksByWorkstream: Object.freeze(taskWorkstream),
    }),
    recentActivity: Object.freeze(recentActivity.map(Object.freeze)),
    coverage: Object.freeze({
      projects: true,
      tasks: tasks.length === normalizedTasks.length,
      taskRecordsReceived: tasks.length,
      taskRecordsIncluded: normalizedTasks.length,
    }),
  });
}
