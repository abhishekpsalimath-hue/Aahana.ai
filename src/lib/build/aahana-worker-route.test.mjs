import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../../app/api/agent/worker/route.js", import.meta.url), "utf8");

test("private worker route requires both feature flags and a dedicated bearer secret", () => {
  assert.ok(route.includes('process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true"'));
  assert.ok(route.includes('process.env.AAHANA_WORKER_ENABLED === "true"'));
  assert.ok(route.includes("process.env.AAHANA_WORKER_SECRET"));
  assert.ok(route.includes("authorizeAahanaWorkerRequest"));
});

test("worker owner and worker identity come only from server configuration", () => {
  assert.ok(route.includes("process.env.AAHANA_WORKER_OWNER_ID"));
  assert.ok(route.includes("process.env.AAHANA_WORKER_ID"));
  assert.ok(!route.includes("request.json("));
  assert.ok(!route.includes("searchParams"));
});

test("worker context cannot approve owner review", () => {
  assert.ok(route.includes("verifyOwnerDecision: async () => false"));
  assert.ok(!route.includes("request.headers.get(\"x-owner"));
});

test("worker uses server-only Supabase credentials and private no-store responses", () => {
  assert.ok(route.includes("process.env.SUPABASE_SECRET_KEY"));
  assert.ok(route.includes('"Cache-Control": "private, no-store"'));
});


test("disabled worker reports service unavailable separately from invalid credentials", () => {
  assert.ok(route.includes('if (!enabled) return unavailable();'));
  assert.ok(route.includes('privateJson({ error: "Worker authentication failed." }, 401)'));
  assert.ok(!route.includes("Worker authentication failed or the worker is disabled."));
  assert.ok(route.includes('"Cache-Control": "private, no-store"'));
});
