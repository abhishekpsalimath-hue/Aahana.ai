import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../../app/api/agent/worker/coding/route.js", import.meta.url), "utf8");

test("coding worker is Preview-only and requires independent explicit flags", () => {
  assert.ok(route.includes('process.env.VERCEL_ENV !== "preview"'));
  assert.ok(route.includes('process.env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true"'));
  assert.ok(route.includes('process.env.AAHANA_WORKER_ENABLED === "true"'));
  assert.ok(route.includes('process.env.AAHANA_CODING_WORKER_ENABLED === "true"'));
});

test("coding worker requires server-side credentials and no task body", () => {
  assert.ok(route.includes("AAHANA_GITHUB_PRIVATE_KEY"));
  assert.ok(route.includes("GROQ_API_KEY"));
  assert.ok(route.includes("SUPABASE_SECRET_KEY"));
  assert.ok(!route.includes("request.json("));
  assert.ok(!route.includes("searchParams"));
});

test("worker cannot approve its own generated task", () => {
  assert.ok(route.includes("verifyOwnerDecision: async () => false"));
  assert.ok(route.includes("leaseDurationMs: 240_000"));
});
