import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../../app/api/agent/tasks/daily-enqueue/route.js", import.meta.url), "utf8");

test("daily 50-task enqueue is authenticated by its dedicated GitHub Actions OIDC workflow", () => {
  assert.ok(route.includes("verifyAahanaGitHubActionsRequest"));
  assert.ok(route.includes("aahanaCodingWorkerEnvironmentReady"));
  assert.ok(route.includes('workflowFile: "aahana-daily-50-queue.yml"'));
  assert.ok(route.includes('process.env.AAHANA_DAILY_QUEUE_ENABLED !== "true"'));
  assert.ok(route.includes("Asia/Kolkata"));
});

test("daily enqueue uses server-only Supabase credentials and no user-supplied owner", () => {
  assert.ok(route.includes("createAahanaWorkerTaskRepository"));
  assert.ok(route.includes("getAahanaWorkerOwnerId"));
  assert.ok(!route.includes("request.json("));
  assert.ok(!route.includes("AAHANA_WORKER_SECRET"));
});
