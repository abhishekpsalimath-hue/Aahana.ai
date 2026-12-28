import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../../app/api/agent/tasks/[taskId]/cancel/route.js", import.meta.url), "utf8");

test("task cancellation is disabled unless orchestration is enabled", () => {
  assert.ok(route.includes('process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED !== "true"'));
});

test("cancellation owner identity comes from the authenticated server session", () => {
  assert.ok(route.includes("sessionClient.auth.getUser()"));
  assert.ok(route.includes("repository.getOwned(user.id, taskId)"));
  assert.ok(route.includes("ownerId: user.id"));
  assert.ok(!route.includes("ownerId: body."));
});

test("cancellation is same-origin, bounded, revision-checked and private", () => {
  assert.ok(route.includes("new URL(origin).origin === new URL(request.url).origin"));
  assert.ok(route.includes("readBoundedJson(request, 2 * 1024)"));
  assert.ok(route.includes('new Set(["expectedRevision"])'));
  assert.ok(route.includes("Number.isSafeInteger(body.expectedRevision)"));
  assert.ok(route.includes('"Cache-Control": "private, no-store"'));
});

test("cancellation uses the repository lifecycle transition and refuses terminal tasks", () => {
  assert.ok(route.includes('["completed", "cancelled"].includes(current.task.state)'));
  assert.ok(route.includes('event: "cancel"'));
  assert.ok(route.includes("expectedRevision: body.expectedRevision"));
});
