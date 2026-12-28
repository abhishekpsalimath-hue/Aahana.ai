import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../../app/api/internal/agent/worker/route.js", import.meta.url), "utf8");

test("private worker route requires both orchestration and worker feature flags", () => {
  assert.ok(route.includes('process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED !== "true"'));
  assert.ok(route.includes('enabled !== "true"'));
});

test("private worker route authenticates a bearer secret before accessing the task service", () => {
  assert.ok(route.includes("authorizeAahanaWorkerRequest("));
  assert.ok(route.includes('request.headers.get("authorization")'));
  assert.ok(route.indexOf("authorizeAahanaWorkerRequest(") < route.indexOf("const repository = serviceRepository(ownerId)"));
});

test("private worker identity is server-configured and cannot be supplied by the caller", () => {
  assert.ok(route.includes("process.env.AAHANA_AGENT_WORKER_OWNER_ID"));
  assert.ok(route.includes("process.env.AAHANA_AGENT_WORKER_ID"));
  assert.ok(route.includes("OWNER_UUID.test(ownerId)"));
  assert.ok(!route.includes("await request.json()"));
  assert.ok(!route.includes("body.ownerId"));
  assert.ok(!route.includes("body.handlerId"));
});

test("private worker runs one existing repository cycle and returns only bounded metadata", () => {
  assert.ok(route.includes("runAahanaWorkerCycle({ repository, ownerId, workerId, now: Date.now() })"));
  assert.ok(route.includes('"Cache-Control": "private, no-store"'));
  assert.ok(route.includes("result.executed"));
  assert.ok(!route.includes("result.output"));
});
