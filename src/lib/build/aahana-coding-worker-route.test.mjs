import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const routePath = (part) => new URL("../../app/api/agent/worker/coding/" + part + "/route.js", import.meta.url);
const claim = readFileSync(routePath("claim"), "utf8");
const generate = readFileSync(routePath("generate"), "utf8");
const finalize = readFileSync(routePath("finalize"), "utf8");
const fail = readFileSync(routePath("fail"), "utf8");
const codegen = readFileSync(new URL("./aahana-coding-codegen.mjs", import.meta.url), "utf8");

test("claim and code generation routes require scoped GitHub Actions OIDC", () => {
  for (const route of [claim, generate, finalize, fail]) {
    assert.ok(route.includes("verifyAahanaGitHubActionsRequest"));
    assert.ok(route.includes('workflowFile: "aahana-autonomous-coding-worker.yml"'));
    assert.ok(route.includes("AAHANA_CODING_WORKER_ENABLED"));
  }
});

test("claim route derives owner and worker identity server-side and excludes Student Mode", () => {
  assert.ok(claim.includes("getAahanaWorkerOwnerId"));
  assert.ok(claim.includes("identity.workerId"));
  assert.ok(claim.includes('entry.id !== "student-mode"'));
  assert.ok(claim.includes("leaseExpiresAt: now + 15 * 60 * 1000"));
  assert.ok(!claim.includes("leaseExpiresAt: now + 30 * 60 * 1000"), "claim lease must not exceed the 15-minute SQL and engine limit");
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
  assert.ok(finalize.includes("pullRequest.base?.ref !== \"main\""));
  assert.ok(finalize.includes("isAahanaAutonomousCodingPathAllowed"));
  assert.ok(finalize.includes("x-github-token"));
  assert.ok(finalize.includes('"request-owner-review"'));
  assert.ok(!finalize.includes('"complete"'));
});

test("failure route releases retryable tasks and never approves or completes them", () => {
  assert.ok(fail.includes('record.task.attempt >= record.task.maxAttempts ? "fail" : "release"'));
  assert.ok(!fail.includes('"approve"'));
  assert.ok(!fail.includes('"complete"'));
});
