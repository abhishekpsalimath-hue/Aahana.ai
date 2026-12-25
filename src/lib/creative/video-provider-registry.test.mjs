import test from "node:test";
import assert from "node:assert/strict";
import { listVideoProviders, resolveVideoProvider, validateVideoProviderRequest, VIDEO_PROVIDER_IDS } from "./video-provider-registry.mjs";

test("exposes only the implemented provider and its verified capability limits", () => {
  const providers = listVideoProviders();
  assert.equal(providers.length, 1);
  assert.equal(providers[0].id, VIDEO_PROVIDER_IDS.CLOUDFLARE_GROK_IMAGINE);
  assert.equal(providers[0].model, "xai/grok-imagine-video");
  assert.equal(providers[0].capabilities.maxDurationSeconds, 15);
  assert.deepEqual(providers[0].capabilities.resolutions, ["480p", "720p"]);
  assert.equal(providers[0].capabilities.audioGeneration, true);
  assert.equal(providers[0].capabilities.voiceover, true);
  assert.equal(providers[0].capabilities.multiShotNative, false);
});

test("returns defensive capability copies to callers", () => {
  const providers = listVideoProviders();
  providers[0].capabilities.resolutions.push("8k");
  assert.deepEqual(listVideoProviders()[0].capabilities.resolutions, ["480p", "720p"]);
});

test("defaults to the existing provider without changing the current model", () => {
  const result = resolveVideoProvider();
  assert.equal(result.ok, true);
  assert.equal(result.provider.model, "xai/grok-imagine-video");
});

test("fails closed for unknown providers and malformed ids", () => {
  assert.equal(resolveVideoProvider("unverified-provider").ok, false);
  assert.equal(resolveVideoProvider({}).ok, false);
});

test("validates duration, aspect ratio, resolution and image-to-video support", () => {
  const provider = resolveVideoProvider().provider;
  const valid = { prompt: "A cinematic city", duration: 5, aspectRatio: "16:9", resolution: "480p" };
  assert.deepEqual(validateVideoProviderRequest(provider, valid), { ok: true });
  assert.equal(validateVideoProviderRequest(provider, { ...valid, duration: 16 }).ok, false);
  assert.equal(validateVideoProviderRequest(provider, { ...valid, aspectRatio: "21:9" }).ok, false);
  assert.equal(validateVideoProviderRequest(provider, { ...valid, resolution: "1080p" }).ok, false);
  assert.equal(validateVideoProviderRequest(provider, { ...valid, hasReferenceImage: true }).ok, true);
  assert.equal(validateVideoProviderRequest(null, valid).ok, false);
});


test("fails closed for empty, whitespace, malformed and unknown provider identifiers", () => {
  for (const providerId of ["", " ", " cloudflare-grok-imagine-video", "cloudflare-grok-imagine-video ", "unknown-provider", null, 0, {}, []]) {
    assert.equal(resolveVideoProvider(providerId).ok, false, String(providerId));
  }
  assert.equal(resolveVideoProvider(undefined).ok, true);
});

test("rejects unregistered provider objects and unsupported model identifiers", () => {
  const provider = resolveVideoProvider().provider;
  const valid = { prompt: "A cinematic city", duration: 5, aspectRatio: "16:9", resolution: "480p" };
  assert.equal(validateVideoProviderRequest(provider, { ...valid, model: provider.model }).ok, true);
  assert.equal(validateVideoProviderRequest(provider, { ...valid, model: "unverified/model" }).ok, false);
  assert.equal(validateVideoProviderRequest({ ...provider }, valid).ok, false);
  assert.equal(validateVideoProviderRequest({ ...provider, model: "unverified/model" }, valid).ok, false);
  assert.equal(validateVideoProviderRequest(provider, { ...valid, hasReferenceImage: "false" }).ok, false);
});

test("validates every declared duration, ratio and resolution and rejects unsupported parameters", () => {
  const provider = resolveVideoProvider().provider;
  for (let duration = 1; duration <= provider.capabilities.maxDurationSeconds; duration += 1) {
    for (const aspectRatio of provider.capabilities.aspectRatios) {
      for (const resolution of provider.capabilities.resolutions) {
        assert.deepEqual(validateVideoProviderRequest(provider, {
          prompt: "A cinematic scene", duration, aspectRatio, resolution,
        }), { ok: true });
      }
    }
  }
  for (const duration of [0, 16, 1.5, NaN, Infinity, "5", null]) {
    assert.equal(validateVideoProviderRequest(provider, {
      prompt: "A cinematic scene", duration, aspectRatio: "16:9", resolution: "480p",
    }).ok, false, String(duration));
  }
  for (const aspectRatio of ["21:9", "", null, 16]) {
    assert.equal(validateVideoProviderRequest(provider, {
      prompt: "A cinematic scene", duration: 5, aspectRatio, resolution: "480p",
    }).ok, false, String(aspectRatio));
  }
  for (const resolution of ["1080p", "", null, 720]) {
    assert.equal(validateVideoProviderRequest(provider, {
      prompt: "A cinematic scene", duration: 5, aspectRatio: "16:9", resolution,
    }).ok, false, String(resolution));
  }
});
