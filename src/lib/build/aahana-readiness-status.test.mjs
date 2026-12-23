import test from "node:test";
import assert from "node:assert/strict";
import { buildAahanaReadinessStatus } from "./aahana-readiness-status.mjs";
import { AAHANA_WORKSTREAM_IDS } from "./workstream-registry.mjs";

test("reports missing worker configuration without exposing secret values", () => {
  const status = buildAahanaReadinessStatus({ VERCEL_ENV: "production" });
  assert.equal(status.status, "not-ready");
  assert.equal(status.production, true);
  assert.equal(status.configuration.secretsExposed, false);
  assert.ok(status.configuration.missing.includes("SUPABASE_SECRET_KEY"));
  assert.ok(status.configuration.missing.includes("AAHANA_WORKER_SECRET"));
  assert.equal(JSON.stringify(status).includes("super-secret"), false);
  assert.equal(status.executionEnabled, false);
});

test("separates credential presence from feature flags and execution readiness", () => {
  const env = Object.fromEntries([
    "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "AAHANA_WORKER_SECRET",
    "AAHANA_WORKER_OWNER_ID", "AAHANA_WORKER_ID",
  ].map((key) => [key, "configured-value-not-returned"]));
  env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED = "false";
  env.AAHANA_WORKER_ENABLED = "false";
  env.VERCEL_ENV = "production";
  const status = buildAahanaReadinessStatus(env);
  assert.equal(status.configuration.missing.length, 0);
  assert.equal(status.featureFlags.orchestrationEnabled, false);
  assert.equal(status.featureFlags.workerEnabled, false);
  assert.equal(status.executionEnabled, false);
  assert.equal(JSON.stringify(status).includes("configured-value-not-returned"), false);
});

test("keeps Student Mode read-only and reports unfinished workstreams", () => {
  const status = buildAahanaReadinessStatus({});
  const student = status.workstreams.find((item) => item.id === "student-mode");
  assert.equal(student.status, "protected-read-only");
  assert.equal(student.studentModeProtected, true);
  assert.equal(status.studentModeModified, false);
  const workstreamIds = status.workstreams.map((item) => item.id);
  assert.deepEqual(workstreamIds, AAHANA_WORKSTREAM_IDS);
  assert.equal(new Set(workstreamIds).size, workstreamIds.length);
  assert.ok(status.workstreams.some((item) => item.id === "universe" && item.registered === true));
  assert.equal(status.ownerReviewUiIntegrated, true);
  assert.ok(status.blockers.includes("scheduled-worker-trigger-not-configured"));
});


test("reports owner decision verification as a hard blocker until a trusted verifier is wired", () => {
  const status = buildAahanaReadinessStatus({});
  assert.equal(status.ownerReviewUiIntegrated, true);
  assert.equal(status.ownerDecisionVerifierConfigured, false);
  assert.ok(status.blockers.includes("owner-decision-verifier-not-configured"));
  assert.equal(status.executionEnabled, false);
});
