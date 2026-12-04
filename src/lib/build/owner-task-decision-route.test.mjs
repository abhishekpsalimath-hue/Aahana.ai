import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../../app/api/agent/tasks/[taskId]/decision/route.js", import.meta.url), "utf8");

test("owner decision route is disabled unless orchestration is enabled", () => {
  assert.ok(route.includes('process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED !== "true"'));
});

test("owner identity is taken from the authenticated server session, never the request body", () => {
  assert.ok(route.includes("sessionClient.auth.getUser()"));
  assert.ok(route.includes("approverId: user.id"));
  assert.ok(route.includes('current.task.actionScope !== "draft-change" || current.task.state !== "awaiting-owner-review"'));
  assert.ok(!route.includes("approverId: body."));
  assert.ok(route.includes("taskOwnerId === ownerId && approverId === ownerId"));
});

test("decision payload is bounded and restricted to approve or reject", () => {
  assert.ok(route.includes("readBoundedJson(request, 4 * 1024)"));
  assert.ok(route.includes('new Set(["decision", "expectedRevision", "evidenceRef"])'));
  assert.ok(route.includes('["approve", "reject"].includes(body.decision)'));
  assert.ok(route.includes("Number.isSafeInteger(body.expectedRevision)"));
});

test("owner decisions require same-origin requests and private no-store responses", () => {
  assert.ok(route.includes("new URL(origin).origin === new URL(request.url).origin"));
  assert.ok(route.includes('"Cache-Control": "private, no-store"'));
});

test("decision evidence references are opaque, bounded and scheme-allowlisted at the API boundary", () => {
  assert.ok(route.includes("function isBoundedEvidenceRef(value)"));
  assert.ok(route.includes('["ci", "pr", "commit", "artifact", "test", "report", "approval", "run"].includes(scheme)'));
  assert.ok(route.includes("!isBoundedEvidenceRef(body.evidenceRef)"));
  assert.ok(route.includes("resource"));
  assert.ok(!route.includes("body.evidenceRef.startsWith(\"https://\")"));
});
