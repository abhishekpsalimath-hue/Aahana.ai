import test from "node:test";
import assert from "node:assert/strict";
import { createVideoGenerationHandler } from "./video-generation-handler.mjs";

const VIDEO_URL = "https://vidgen.x.ai/private/generated-video.mp4?token=temporary";
const PLAYBACK_URL = "https://private.example/signed-video";
const ENV = Object.freeze({
  AAHANA_VIDEO_GENERATION_ENABLED: "true",
  AAHANA_VIDEO_PROVIDER: "cloudflare-grok-imagine-video",
  CLOUDFLARE_ACCOUNT_ID: "test-account",
  CLOUDFLARE_API_TOKEN: "test-token",
  AAHANA_VIDEO_PERSISTENCE_ENABLED: "false",
});

function pngHeader(width = 640, height = 480) {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x00, 0x00, 0x00, 0x0d], 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

function makeSupabase({
  user = { id: "owner-123" },
  authError = null,
  uploadError = null,
  signedError = null,
} = {}) {
  const calls = { uploads: [], signedUrls: [], removals: [] };
  const supabase = {
    auth: {
      async getUser() { calls.getUser = true; return { data: { user }, error: authError }; },
    },
    storage: {
      from(bucket) {
        return {
          async upload(path, bytes, options) {
            calls.uploads.push({ bucket, path, bytes: [...bytes], options });
            return { error: uploadError };
          },
          async createSignedUrl(path, expiresIn) {
            calls.signedUrls.push({ bucket, path, expiresIn });
            return {
              data: signedError ? null : { signedUrl: "https://storage.example/signed-reference" },
              error: signedError,
            };
          },
          async remove(paths) {
            calls.removals.push({ bucket, paths });
            return { error: null };
          },
        };
      },
    },
  };
  return { supabase, calls };
}

function makeHarness({
  user,
  authError,
  uploadError,
  signedError,
  quota = { ok: true, requestsUsed: 1, requestsLimit: 10 },
  artifact = { ok: true, persisted: true, videoUrl: PLAYBACK_URL, file: { id: "file-1", mime_type: "video/mp4" } },
  env = ENV,
  fetchImpl = async () => Response.json({ state: "Completed", result: { video: VIDEO_URL } }),
} = {}) {
  const { supabase, calls: storageCalls } = makeSupabase({ user, authError, uploadError, signedError });
  const calls = { ...storageCalls, quota: 0, provider: [], persistence: [], logs: [] };
  const handler = createVideoGenerationHandler({
    createClient: async () => supabase,
    reserveDailyAiRequest: async () => { calls.quota += 1; return quota; },
    persistGeneratedVideoArtifact: async (args) => {
      calls.persistence.push(args);
      return artifact;
    },
    fetchImpl: async (...args) => {
      calls.provider.push(args);
      return fetchImpl(...args);
    },
    getEnv: () => env,
    logger: { error: (...args) => calls.logs.push(args) },
  });
  return { handler, supabase, calls };
}

function makeRequest({ prompt = "A calm ocean at sunrise", image, signal, contentLength } = {}) {
  const form = new FormData();
  form.set("prompt", prompt);
  if (image) form.set("image", new Blob([image], { type: "image/png" }), "reference.png");
  const headers = contentLength ? { "content-length": String(contentLength) } : undefined;
  return new Request("https://aahana.test/api/videos/generate", {
    method: "POST",
    body: form,
    headers,
    signal,
  });
}

async function readJson(response) {
  return response.json();
}

test("requires an authenticated user before checking readiness or reserving quota", async () => {
  const { handler, calls } = makeHarness({ user: null });
  const response = await handler(makeRequest());
  assert.equal(response.status, 401);
  assert.match((await readJson(response)).error, /sign in/);
  assert.equal(calls.quota, 0);
  assert.equal(calls.provider.length, 0);
});

test("keeps paid provider inference fail-closed when the feature flag is disabled", async () => {
  const { handler, calls } = makeHarness({
    env: { ...ENV, AAHANA_VIDEO_GENERATION_ENABLED: "false" },
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 503);
  assert.equal((await readJson(response)).code, "video_feature_disabled");
  assert.equal(calls.quota, 0);
  assert.equal(calls.provider.length, 0);
});

test("rejects oversized multipart requests before parsing, quota or provider access", async () => {
  const { handler, calls } = makeHarness();
  const response = await handler(makeRequest({ contentLength: 3 * 1024 * 1024 }));
  assert.equal(response.status, 413);
  assert.equal(calls.quota, 0);
  assert.equal(calls.provider.length, 0);
});

test("rejects malformed prompts before reserving quota", async () => {
  const { handler, calls } = makeHarness();
  const response = await handler(makeRequest({ prompt: " " }));
  assert.equal(response.status, 400);
  assert.equal(calls.quota, 0);
  assert.equal(calls.provider.length, 0);
});

test("returns quota failures without calling the provider", async () => {
  const { handler, calls } = makeHarness({
    quota: { ok: false, status: 429, code: "DAILY_AI_LIMIT_REACHED", error: "Daily limit reached", requestsUsed: 10, requestsLimit: 10 },
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 429);
  assert.deepEqual(await readJson(response), {
    error: "Daily limit reached",
    code: "DAILY_AI_LIMIT_REACHED",
    requestsUsed: 10,
    requestsLimit: 10,
  });
  assert.equal(calls.provider.length, 0);
});

test("runs a text-to-video request and returns a private no-store response", async () => {
  const { handler, calls } = makeHarness();
  const response = await handler(makeRequest());
  const body = await readJson(response);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(body.videoUrl, VIDEO_URL);
  assert.equal(body.persisted, false);
  assert.equal(body.mode, "text-to-video");
  assert.equal(body.model, "xai/grok-imagine-video");
  assert.equal(calls.quota, 1);
  assert.equal(calls.provider.length, 1);
  const sent = JSON.parse(calls.provider[0][1].body);
  assert.equal(sent.model, "xai/grok-imagine-video");
  assert.equal(sent.input.duration, 5);
  assert.equal(calls.persistence.length, 0);
});

test("uploads a reference image privately, passes a short-lived signed URL and cleans it up", async () => {
  const { handler, calls } = makeHarness({
    env: { ...ENV, AAHANA_VIDEO_PERSISTENCE_ENABLED: "true" },
  });
  const response = await handler(makeRequest({ image: pngHeader() }));
  const body = await readJson(response);
  assert.equal(response.status, 200);
  assert.equal(body.mode, "image-to-video");
  assert.equal(body.videoUrl, PLAYBACK_URL);
  assert.equal(body.persisted, true);
  assert.equal(body.file.id, "file-1");
  assert.equal(calls.uploads.length, 1);
  assert.equal(calls.uploads[0].bucket, "aahana-private");
  assert.match(calls.uploads[0].path, /^owner-123\/personal\/video-input-[0-9a-f-]+\.png$/i);
  assert.equal(calls.signedUrls[0].expiresIn, 300);
  const providerInput = JSON.parse(calls.provider[0][1].body).input;
  assert.equal(providerInput.image.url, "https://storage.example/signed-reference");
  assert.equal(calls.persistence.length, 1);
  assert.equal(calls.persistence[0].userId, "owner-123");
  assert.equal(calls.persistence[0].providerUrl, VIDEO_URL);
  assert.equal(calls.removals.length, 1);
});

test("fails closed when reference-image upload fails and still attempts temporary cleanup", async () => {
  const { handler, calls } = makeHarness({
    uploadError: { message: "sensitive storage detail" },
  });
  const response = await handler(makeRequest({ image: pngHeader() }));
  assert.equal(response.status, 400);
  assert.match((await readJson(response)).error, /securely prepare/);
  assert.equal(calls.provider.length, 0);
  assert.equal(calls.removals.length, 1);
  assert.doesNotMatch(JSON.stringify(calls.logs), /sensitive storage detail/);
});

test("does not call the provider when reference-image signing fails", async () => {
  const { handler, calls } = makeHarness({
    signedError: { message: "private signing failure" },
  });
  const response = await handler(makeRequest({ image: pngHeader() }));
  assert.equal(response.status, 500);
  assert.equal(calls.provider.length, 0);
  assert.equal(calls.removals.length, 1);
});

test("maps provider rate limits to 429 and logs only bounded diagnostic fields", async () => {
  const { handler, calls } = makeHarness({
    fetchImpl: async () => Response.json({
      state: "Failed",
      errors: [{ code: "quota_exceeded", message: "Bearer provider-secret signed URL https://private.invalid/a.mp4" }],
    }, { status: 429 }),
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 429);
  assert.match((await readJson(response)).error, /usage limit/);
  assert.deepEqual(calls.logs[0][1], {
    httpStatus: 429,
    providerState: "Failed",
    providerErrorCode: "quota_exceeded",
  });
  assert.doesNotMatch(JSON.stringify(calls.logs), /provider-secret|private\.invalid|Bearer/);
});

test("maps provider server failures to 503 without exposing provider response text", async () => {
  const { handler, calls } = makeHarness({
    fetchImpl: async () => new Response("provider secret detail", { status: 500 }),
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 503);
  assert.doesNotMatch(JSON.stringify(await readJson(response)), /provider secret detail/);
  assert.equal(calls.persistence.length, 0);
});

test("rejects an untrusted provider artifact URL", async () => {
  const { handler, calls } = makeHarness({
    fetchImpl: async () => Response.json({
      state: "Completed",
      result: { video: "https://attacker.example/private.mp4" },
    }),
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 502);
  assert.match((await readJson(response)).error, /unsupported video address/);
  assert.equal(calls.persistence.length, 0);
});

test("returns a private-library persistence failure instead of an unsaved success", async () => {
  const { handler, calls } = makeHarness({
    env: { ...ENV, AAHANA_VIDEO_PERSISTENCE_ENABLED: "true" },
    artifact: { ok: false, status: 503, code: "private-storage-upload-failed" },
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 503);
  assert.equal((await readJson(response)).code, "private-storage-upload-failed");
  assert.equal(calls.persistence.length, 1);
});

test("returns cancellation when the request aborts during provider work and cleans the reference upload", async () => {
  const controller = new AbortController();
  const { handler, calls } = makeHarness({
    fetchImpl: async (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      }, { once: true });
      controller.abort();
    }),
  });
  const response = await handler(makeRequest({ image: pngHeader(), signal: controller.signal }));
  assert.equal(response.status, 499);
  assert.match((await readJson(response)).error, /cancelled/);
  assert.equal(calls.removals.length, 1);
});

test("rejects incomplete handler dependency wiring", () => {
  assert.throws(() => createVideoGenerationHandler({}), /dependencies are incomplete/);
});


test("returns a safe unavailable response when Supabase authentication throws", async () => {
  const calls = { quota: 0, provider: 0 };
  const handler = createVideoGenerationHandler({
    createClient: async () => ({ auth: { getUser: async () => { throw new Error("private auth detail"); } } }),
    reserveDailyAiRequest: async () => { calls.quota += 1; return { ok: true }; },
    persistGeneratedVideoArtifact: async () => ({ ok: true }),
    fetchImpl: async () => { calls.provider += 1; throw new Error("must not run"); },
    getEnv: () => ENV,
    logger: { error: () => {} },
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 503);
  assert.match((await readJson(response)).error, /Authentication could not be verified/);
  assert.equal(calls.quota, 0);
  assert.equal(calls.provider, 0);
});

test("fails closed when quota reservation unexpectedly throws", async () => {
  const { supabase } = makeSupabase();
  const calls = { provider: 0 };
  const handler = createVideoGenerationHandler({
    createClient: async () => supabase,
    reserveDailyAiRequest: async () => { throw new Error("private quota detail"); },
    persistGeneratedVideoArtifact: async () => ({ ok: true }),
    fetchImpl: async () => { calls.provider += 1; throw new Error("must not run"); },
    getEnv: () => ENV,
    logger: { error: () => {} },
  });
  const response = await handler(makeRequest());
  assert.equal(response.status, 503);
  assert.equal((await readJson(response)).code, "AI_QUOTA_CHECK_UNAVAILABLE");
  assert.equal(calls.provider, 0);
});

test("rejects non-multipart requests before quota reservation", async () => {
  const { handler, calls } = makeHarness();
  const response = await handler(new Request("https://aahana.test/api/videos/generate", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "not a video form",
  }));
  assert.equal(response.status, 400);
  assert.equal(calls.quota, 0);
  assert.equal(calls.provider.length, 0);
});

test("rejects malformed reference-image bytes before upload or provider access", async () => {
  const { handler, calls } = makeHarness();
  const response = await handler(makeRequest({ image: new Uint8Array(33) }));
  assert.equal(response.status, 400);
  assert.equal(calls.uploads.length, 0);
  assert.equal(calls.provider.length, 0);
  assert.equal(calls.quota, 0);
});
