import test from "node:test";
import assert from "node:assert/strict";
import { buildIntelligenceOverview } from "./intelligence-overview.mjs";

test("summarizes owner-scoped project and task records without exposing task IDs", () => {
  const result = buildIntelligenceOverview({
    now: 1000,
    projects: [{ status: "active" }, { status: "active" }, { status: "paused" }],
    tasks: [
      { task: { taskId: "private-1", title: "Review inventory", state: "completed", workstream: "operations-intelligence", updatedAt: 800 } },
      { task: { taskId: "private-2", title: "Prepare weekly report", state: "queued", workstream: "work-intelligence", updatedAt: 900 } },
      { task: { taskId: "private-3", title: "Untrusted state", state: "unexpected", workstream: "other", updatedAt: 950 } },
    ],
  });

  assert.equal(result.generatedAt, 1000);
  assert.deepEqual(result.business, {
    projects: 3,
    projectsByStatus: { active: 2, paused: 1 },
  });
  assert.equal(result.work.tasks, 2);
  assert.equal(result.work.activeTasks, 1);
  assert.equal(result.work.completedTasks, 1);
  assert.deepEqual(result.work.tasksByWorkstream, {
    "operations-intelligence": 1,
    "work-intelligence": 1,
  });
  assert.equal(result.recentActivity[0].title, "Prepare weekly report");
  assert.equal(JSON.stringify(result).includes("private-1"), false);
  assert.equal(result.coverage.tasks, false);
});

test("returns stable empty summaries and validates inputs", () => {
  const result = buildIntelligenceOverview({ projects: [], tasks: [], now: 0 });
  assert.equal(result.business.projects, 0);
  assert.equal(result.work.tasks, 0);
  assert.deepEqual(result.recentActivity, []);
  assert.throws(() => buildIntelligenceOverview({ projects: {}, tasks: [] }), /arrays/);
  assert.throws(() => buildIntelligenceOverview({ projects: [], tasks: [], now: -1 }), /timestamp/);
});

test("sorts recent activity newest first and caps it at eight records", () => {
  const tasks = Array.from({ length: 10 }, (_, index) => ({
    task: {
      title: `Task ${index}`,
      state: "queued",
      workstream: "autonomous-agent",
      updatedAt: index,
    },
  }));
  const result = buildIntelligenceOverview({ tasks, now: 20 });
  assert.equal(result.recentActivity.length, 8);
  assert.equal(result.recentActivity[0].title, "Task 9");
  assert.equal(result.recentActivity[7].title, "Task 2");
});

test("counts prototype-sensitive grouping keys as ordinary own properties", () => {
  const result = buildIntelligenceOverview({
    now: 1000,
    projects: [
      { status: "__proto__" },
      { status: "constructor" },
      { status: "__proto__" },
    ],
    tasks: [
      { task: { title: "Prototype key", state: "queued", workstream: "__proto__", updatedAt: 900 } },
      { task: { title: "Constructor key", state: "completed", workstream: "constructor", updatedAt: 800 } },
    ],
  });

  assert.equal(Object.hasOwn(result.business.projectsByStatus, "__proto__"), true);
  assert.equal(result.business.projectsByStatus["__proto__"], 2);
  assert.equal(result.business.projectsByStatus.constructor, 1);
  assert.equal(Object.hasOwn(result.work.tasksByWorkstream, "__proto__"), true);
  assert.equal(result.work.tasksByWorkstream["__proto__"], 1);
  assert.equal(result.work.tasksByWorkstream.constructor, 1);
});
