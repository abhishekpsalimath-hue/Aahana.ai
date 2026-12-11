import test from "node:test";
import assert from "node:assert/strict";
import {
  generateAahanaCodeEdits,
  validateAahanaGeneratedFiles,
} from "./aahana-coding-codegen.mjs";

const task = {
  taskId: "2026-12-10:agent-worker-auth",
  idempotencyKey: "daily:2026-12-10:agent-worker-auth",
  workstream: "autonomous-agent",
};
const proposal = {
  id: task.taskId,
  idempotencyKey: task.idempotencyKey,
  workstream: task.workstream,
  title: "Implement worker auth",
  description: "Harden the worker route and tests.",
};
const prefixes = ["src/lib/build/", "src/app/api/agent/worker/coding/route.js"];

test("validates generated files against exact workstream paths and size limits", () => {
  const files = validateAahanaGeneratedFiles([
    { path: "src/lib/build/worker.mjs", content: "export const worker = true;" },
    { path: "src/lib/build/worker.test.mjs", content: "import test from 'node:test';" },
  ], "autonomous-agent");
  assert.equal(files.length, 2);
  assert.throws(() => validateAahanaGeneratedFiles([
    { path: "src/app/api/chat/route.js", content: "x" },
  ], "autonomous-agent"), /outside the workstream/);
  assert.throws(() => validateAahanaGeneratedFiles([
    { path: "src/lib/build/one.mjs", content: "x".repeat(750 * 1024) },
    { path: "src/lib/build/two.mjs", content: "y".repeat(750 * 1024) },
    { path: "src/lib/build/three.mjs", content: "z".repeat(750 * 1024) },
  ], "autonomous-agent"), /exceeds the 2 MB/);
});

test("uses only Groq and returns validated JSON file edits", async () => {
  let request;
  const generated = { files: [{ path: "src/lib/build/worker.mjs", content: "export const ready = true;" }] };
  const result = await generateAahanaCodeEdits({
    env: { AAHANA_AI_PROVIDER: "groq", AAHANA_GROQ_SPEND_AUTHORIZED: "true", GROQ_API_KEY: "test-key", AAHANA_MODEL: "openai/gpt-oss-120b" },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(generated) } }] }), { status: 200 });
    },
    task, proposal, writablePathPrefixes: prefixes,
    contextFiles: [
      { path: "package.json", content: JSON.stringify({ scripts: { test: "node --test" } }) },
      { path: "src/lib/build/worker.mjs", content: "export const old = true;" },
    ],
  });
  assert.equal(result.provider, "groq");
  assert.equal(result.files.length, 1);
  assert.equal(request.url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(request.options.headers.Authorization, "Bearer test-key");
});


test("fails closed before any paid provider request without explicit spend authorization", async () => {
  let fetchCalled = false;
  await assert.rejects(() => generateAahanaCodeEdits({
    env: { AAHANA_AI_PROVIDER: "groq", GROQ_API_KEY: "test-key", AAHANA_MODEL: "openai/gpt-oss-120b" },
    fetchImpl: async () => { fetchCalled = true; throw new Error("must not call provider"); },
    task, proposal, writablePathPrefixes: prefixes,
    contextFiles: [
      { path: "package.json", content: "{}" },
      { path: "src/lib/build/worker.mjs", content: "export const old = true;" },
    ],
  }), /Groq inference is disabled/);
  assert.equal(fetchCalled, false, "provider must not be contacted when spend authorization is absent");
});

test("rejects non-Groq providers and secret-bearing or cross-workstream context", async () => {
  const base = {
    task, proposal, writablePathPrefixes: prefixes,
    contextFiles: [
      { path: "package.json", content: "{}" },
      { path: "src/lib/build/worker.mjs", content: "x" },
    ],
  };
  await assert.rejects(() => generateAahanaCodeEdits({
    ...base, env: { AAHANA_AI_PROVIDER: "vercel-ai-gateway", GROQ_API_KEY: "x", AAHANA_MODEL: "x" },
  }), /restricted to Aahana's configured Groq/);
  await assert.rejects(() => generateAahanaCodeEdits({
    ...base, env: { AAHANA_AI_PROVIDER: "groq", AAHANA_GROQ_SPEND_AUTHORIZED: "true", GROQ_API_KEY: "x", AAHANA_MODEL: "x" },
    contextFiles: [{ path: "package.json", content: "{}" }, { path: ".env.production", content: "secret" }],
  }), /not permitted|Secret-bearing/);
});

test("rejects autonomous edits to OIDC, queue, registry and policy enforcement", () => {
  for (const path of [
    "src/lib/build/github-actions-oidc.mjs",
    "src/lib/build/sandbox-policy.mjs",
    "src/lib/build/workstream-registry.mjs",
    "src/app/api/agent/worker/coding/claim/route.js",
  ]) {
    assert.throws(() => validateAahanaGeneratedFiles([
      { path, content: "export const unsafe = true;" },
    ], "autonomous-agent"), /outside the workstream/);
  }
});
