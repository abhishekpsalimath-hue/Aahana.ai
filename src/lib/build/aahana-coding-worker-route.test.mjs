import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const routePath = (part) => new URL("../../app/api/agent/worker/coding/" + part + "/route.js", import.meta.url);
const claim = readFileSync(routePath("claim"), "utf8");
const generate = readFileSync(routePath("generate"), "utf8");
const finalize = readFileSync(routePath("finalize"), "utf8");
const fail = readFileSync(routePath("fail"), "utf8");
const codegen = readFileSync(new URL("./aahana-coding-codegen.mjs", import.meta.url), "utf8");
const runtime = readFileSync(new URL("./aahana-worker-route-runtime.mjs", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../../../.github/workflows/aahana-autonomous-coding-worker.yml", import.meta.url), "utf8");

test("claim and code generation routes require scoped GitHub Actions OIDC", () => {
  for (const route of [claim, generate, finalize, fail]) {
    assert.ok(route.includes("aahanaCodingWorkerEnvironmentReady"));
    assert.ok(route.includes("verifyAahanaGitHubActionsRequest"));
    assert.ok(route.includes('workflowFile: "aahana-autonomous-coding-worker.yml"'));
    assert.ok(route.includes("AAHANA_CODING_WORKER_ENABLED"));
  }
});

test("claim route derives owner and worker identity server-side and excludes Student Mode", () => {
  assert.ok(claim.includes("getAahanaWorkerOwnerId"));
  assert.ok(claim.includes("export const maxDuration = 60;"));
  assert.ok(claim.includes("identity.workerId"));
  assert.ok(claim.includes('entry.id !== "student-mode"'));
  assert.ok(claim.includes("leaseExpiresAt: now + 14 * 60 * 1000"));
  assert.ok(!claim.includes("request.json("));
});

test("generation route uses the server-side Groq code generator", () => {
  assert.ok(generate.includes("generateAahanaCodeEdits"));
  assert.ok(codegen.includes("GROQ_API_KEY"));
  assert.ok(codegen.includes("https://api.groq.com/openai/v1/chat/completions"));
  assert.ok(generate.includes("record.task.lease?.workerId !== identity.workerId"));
  assert.ok(!generate.includes("@vercel/sandbox"));
});

test("finalization verifies successful CI, exact draft PR, and changed-file allowlists", () => {
  assert.ok(finalize.includes('job.name === "coding"'));
  assert.ok(finalize.includes('codingJob.conclusion !== "success"'));
  assert.ok(finalize.includes("pullRequest.draft !== true"));
  assert.ok(finalize.includes("expectedBranch"));
  assert.ok(finalize.includes("branch !== expectedBranch"));
  assert.ok(finalize.includes('request.headers.get("x-aahana-github-token")'));
  assert.ok(finalize.includes('Authorization: "Bearer " + token'));
  assert.ok(workflow.includes("GH_TOKEN: ${{ github.token }}"));
  assert.ok(workflow.includes('-H @"$RUNNER_TEMP/finalize-headers"'));
  assert.ok(workflow.includes("claim-header"));
  assert.ok(workflow.includes("generate-header"));
  assert.ok(workflow.includes("fail-header"));
  assert.ok(!workflow.includes('-H "Authorization: Bearer $OIDC_TOKEN"'));
  assert.ok(finalize.includes("pullRequest.base?.ref !== \"main\""));
  assert.ok(finalize.includes("isAahanaAutonomousCodingPathAllowed"));
  assert.ok(finalize.includes('"request-owner-review"'));
  assert.ok(!finalize.includes('"complete"'));
});

test("failure route releases retryable tasks and never approves or completes them", () => {
  assert.ok(fail.includes('record.task.attempt >= record.task.maxAttempts ? "fail" : "release"'));
  assert.ok(!fail.includes('"approve"'));
  assert.ok(!fail.includes('"complete"'));
});

test("coding worker refuses production and shared Supabase credentials", () => {
  assert.ok(runtime.includes('env.VERCEL_ENV === "preview"'));
  assert.ok(runtime.includes('env.AAHANA_WORKER_ENVIRONMENT === "isolated-preview"'));
  assert.ok(runtime.includes("AAHANA_WORKER_SUPABASE_URL"));
  assert.ok(runtime.includes("workerUrl !== applicationUrl"));
  assert.ok(runtime.includes("AAHANA_WORKER_SUPABASE_SECRET_KEY"));
  assert.ok(runtime.includes("production database credentials are not accepted"));
  assert.ok(!runtime.includes("const secret = env.SUPABASE_SECRET_KEY"));
});
