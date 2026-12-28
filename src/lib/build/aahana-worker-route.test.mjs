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

test("worker persists private evidence before allowing a checkpointed completion", () => {
  assert.ok(route.includes("persistAahanaWorkerEvidenceArtifact"));
  assert.ok(route.includes("persistEvidence: (input) => persistAahanaWorkerEvidenceArtifact"));
  assert.ok(route.includes("worker.storage"));
});

test("worker context cannot approve owner review", () => {
  assert.ok(route.includes("verifyOwnerDecision: async () => false"));
  assert.ok(!route.includes("request.headers.get(\"x-owner"));
});

test("worker uses server-only Supabase credentials and private no-store responses", () => {
  assert.ok(route.includes("process.env.SUPABASE_SECRET_KEY"));
  assert.ok(route.includes('"Cache-Control": "private, no-store"'));
});
