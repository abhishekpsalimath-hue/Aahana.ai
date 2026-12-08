import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { reserveDailyAiRequest, DAILY_AI_REQUEST_LIMIT } from "./ai-request-quota.mjs";

test("reserves one request through the authenticated fixed-limit RPC", async () => {
  let called = null;
  const result = await reserveDailyAiRequest({
    async rpc(name, args) {
      called = { name, args };
      return { data: [{ allowed: true, requests_used: 3, requests_limit: 10 }], error: null };
    },
  });
  assert.deepEqual(called, {
    name: "reserve_my_ai_request",
    args: { p_daily_limit: 10 },
  });
  assert.equal(DAILY_AI_REQUEST_LIMIT, 10);
  assert.deepEqual(result, { ok: true, requestsUsed: 3, requestsLimit: 10 });
});

test("supports a single-row RPC response", async () => {
  const result = await reserveDailyAiRequest({
    async rpc() { return { data: { allowed: true, requests_used: 1, requests_limit: 10 }, error: null }; },
  });
  assert.equal(result.ok, true);
});

test("returns a 429 with server-calculated usage when the daily limit is reached", async () => {
  const result = await reserveDailyAiRequest({
    async rpc() { return { data: [{ allowed: false, requests_used: 10, requests_limit: 10 }], error: null }; },
  });
  assert.equal(result.status, 429);
  assert.equal(result.code, "DAILY_AI_LIMIT_REACHED");
  assert.equal(result.requestsUsed, 10);
  assert.equal(result.requestsLimit, 10);
});

test("fails closed when quota verification errors, throws or returns malformed data", async () => {
  const cases = [
    { async rpc() { return { data: null, error: new Error("database unavailable") }; } },
    { async rpc() { return { data: [{ requests_used: 2 }], error: null }; } },
    { async rpc() { throw new Error("network unavailable"); } },
    null,
  ];
  for (const supabase of cases) {
    const result = await reserveDailyAiRequest(supabase);
    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.code, "AI_QUOTA_CHECK_UNAVAILABLE");
  }
});

test("image generation reserves quota after input validation and before provider inference", async () => {
  const route = await readFile(new URL("../../app/api/images/generate/route.js", import.meta.url), "utf8");
  const reservation = route.indexOf("reserveDailyAiRequest(supabase)");
  const providerFetch = route.indexOf("await fetch(");
  assert.ok(reservation >= 0);
  assert.ok(providerFetch > reservation);
});

test("video generation validates its reference image and reserves quota before upload or inference", async () => {
  const route = await readFile(new URL("../../app/api/videos/generate/route.js", import.meta.url), "utf8");
  const imageValidation = route.indexOf("validateVideoReferenceImage({ bytes: imageBytes");
  const reservation = route.indexOf("reserveDailyAiRequest(supabase)");
  const temporaryUpload = route.indexOf('.storage.from("aahana-private").upload');
  const providerFetch = route.indexOf("await fetch(");
  assert.ok(imageValidation >= 0);
  assert.ok(reservation > imageValidation);
  assert.ok(temporaryUpload > reservation);
  assert.ok(providerFetch > temporaryUpload);
});

test("Build project reserves quota after acquiring its lock and before execution", async () => {
  const route = await readFile(new URL("../../app/api/build/project/route.js", import.meta.url), "utf8");
  const lock = route.indexOf('supabase.rpc("acquire_aahana_build_lock"');
  const reservation = route.indexOf("reserveDailyAiRequest(supabase)");
  const execution = route.indexOf("executeBuildTask(");
  assert.ok(lock >= 0);
  assert.ok(reservation > lock);
  assert.ok(execution > reservation);
});

test("Build preview reserves quota after project validation and before creating a sandbox", async () => {
  const route = await readFile(new URL("../../app/api/build/preview/route.js", import.meta.url), "utf8");
  const validation = route.indexOf("getPreviewCommand(manifest)");
  const reservation = route.indexOf("reserveDailyAiRequest(supabase)");
  const sandbox = route.indexOf("Sandbox.create(");
  assert.ok(validation >= 0);
  assert.ok(reservation > validation);
  assert.ok(sandbox > reservation);
});

test("image edit reserves quota after validating the edit request and before inference", async () => {
  const route = await readFile(new URL("../../app/api/images/edit/route.js", import.meta.url), "utf8");
  const promptValidation = route.indexOf("if (!prompt)");
  const reservation = route.indexOf("reserveDailyAiRequest(supabase)");
  const providerFetch = route.indexOf("await fetch(");
  assert.ok(promptValidation >= 0);
  assert.ok(reservation > promptValidation);
  assert.ok(providerFetch > reservation);
});

test("image upscale reserves quota after validating the uploaded image and before worker inference", async () => {
  const route = await readFile(new URL("../../app/api/images/upscale/route.js", import.meta.url), "utf8");
  const imageValidation = route.indexOf("validateImageUpscaleInput(imageBytes");
  const reservation = route.indexOf("reserveDailyAiRequest(supabase)");
  const workerFetch = route.indexOf("await fetch(workerUrl");
  assert.ok(imageValidation >= 0);
  assert.ok(reservation > imageValidation);
  assert.ok(workerFetch > reservation);
});
