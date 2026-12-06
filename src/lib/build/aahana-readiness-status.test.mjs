import test from "node:test";
import assert from "node:assert/strict";
import { buildAahanaReadinessStatus } from "./aahana-readiness-status.mjs";

test("reports missing production worker configuration without exposing values", () => {
  const status = buildAahanaReadinessStatus({ VERCEL_ENV: "production" });
  assert.equal(status.status, "not-ready");
  assert.equal(status.production, true);
  assert.equal(status.configuration.secretsExposed, false);
  assert.ok(status.configuration.missing.includes("SUPABASE_SECRET_KEY"));
  assert.ok(status.configuration.missing.includes("AAHANA_WORKER_SECRET"));
  assert.equal(JSON.stringify(status).includes("super-secret"), false);
  assert.equal(status.executionEnabled, false);
});

test("reports complete credentials separately from explicit feature enablement", () => {
  const env = Object.fromEntries([
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SECRET_KEY",
    "AAHANA_WORKER_SECRET",
    "AAHANA_WORKER_OWNER_ID",
    "AAHANA_WORKER_ID",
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

test("keeps Student Mode protected and identifies unfinished workstreams", () => {
  const status = buildAahanaReadinessStatus({});
  const student = status.workstreams.find((item) => item.id === "student-mode");
  assert.equal(student.status, "protected-read-only");
  assert.equal(student.studentModeProtected, true);
  assert.equal(status.studentModeModified, false);
  assert.ok(status.workstreams.some((item) => item.id === "universe" && item.registered === false));
  assert.ok(status.blockers.includes("owner-review-ui-not-integrated"));
  assert.ok(status.blockers.includes("scheduled-worker-trigger-not-configured"));
});
