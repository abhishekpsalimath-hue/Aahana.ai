import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_IMAGE_MODEL,
  FAST_IMAGE_MODEL,
  ENHANCED_IMAGE_MODEL,
  ACCURACY_IMAGE_MODEL,
  MAX_IMAGE_PROVIDER_OUTPUT_BYTES,
  getImageOutputMimeType,
  detectImageMimeTypeFromBase64,
  resolveImageModel,
  supportsImageAspectRatio,
  buildImageProviderRequest,
} from "./image-provider.mjs";

test("defaults to FLUX.2 Dev for instruction fidelity and keeps faster models explicitly selectable", () => {
  assert.equal(DEFAULT_IMAGE_MODEL, ACCURACY_IMAGE_MODEL);
  assert.equal(resolveImageModel(undefined), ACCURACY_IMAGE_MODEL);
  assert.equal(resolveImageModel(null), ACCURACY_IMAGE_MODEL);
  assert.equal(resolveImageModel(""), ACCURACY_IMAGE_MODEL);
  assert.equal(resolveImageModel("flux-1-schnell"), FAST_IMAGE_MODEL);
  assert.throws(() => resolveImageModel("unknown-model"), /Unsupported Aahana image model selection/);
  assert.throws(() => resolveImageModel("flux-2-klein-4b-typo"), /Unsupported Aahana image model selection/);
  assert.throws(() => resolveImageModel(" "), /Unsupported Aahana image model selection/);
  assert.equal(resolveImageModel("flux-2-klein-4b"), ENHANCED_IMAGE_MODEL);
  assert.equal(resolveImageModel("flux-2-dev"), ACCURACY_IMAGE_MODEL);
});

test("accepts all supported framing on the default FLUX.2 Dev model and square-only framing on Schnell", () => {
  assert.equal(supportsImageAspectRatio(DEFAULT_IMAGE_MODEL, "1:1"), true);
  assert.equal(supportsImageAspectRatio(DEFAULT_IMAGE_MODEL, "3:4"), true);
  assert.equal(supportsImageAspectRatio(DEFAULT_IMAGE_MODEL, "16:9"), true);
  assert.equal(supportsImageAspectRatio(FAST_IMAGE_MODEL, "1:1"), true);
  assert.equal(supportsImageAspectRatio(FAST_IMAGE_MODEL, "3:4"), false);
  assert.equal(supportsImageAspectRatio(FAST_IMAGE_MODEL, "16:9"), false);
  assert.equal(supportsImageAspectRatio(ENHANCED_IMAGE_MODEL, "3:4"), true);
  assert.equal(supportsImageAspectRatio(ACCURACY_IMAGE_MODEL, "16:9"), true);
});

test("builds an opt-in FLUX.2 Dev accuracy request with explicit quality controls", () => {
  const request = buildImageProviderRequest({
    model: ACCURACY_IMAGE_MODEL,
    prompt: "A detailed devotional painting of Lord Shiva",
    steps: 8,
    seed: 42,
  });
  assert.equal(request.method, "POST");
  assert.equal(request.cache, "no-store");
  assert.equal(request.headers, undefined);
  assert.ok(request.body instanceof FormData);
  assert.equal(request.body.get("prompt"), "A detailed devotional painting of Lord Shiva");
  assert.equal(request.body.get("width"), "1024");
  assert.equal(request.body.get("height"), "1024");
  assert.equal(request.body.get("steps"), "25");
  assert.equal(request.body.get("guidance"), "4");
  assert.equal(request.body.get("seed"), "42");
});

test("builds the required multipart request for FLUX.2 Klein 4B without unsupported step settings", async () => {
  const request = buildImageProviderRequest({
    model: ENHANCED_IMAGE_MODEL,
    prompt: "A detailed devotional painting of Lord Shiva",
    steps: 8,
  });
  assert.equal(request.method, "POST");
  assert.equal(request.cache, "no-store");
  assert.equal(request.headers, undefined);
  assert.ok(request.body instanceof FormData);
  assert.equal(request.body.get("prompt"), "A detailed devotional painting of Lord Shiva");
  assert.equal(request.body.get("width"), "1024");
  assert.equal(request.body.get("height"), "1024");
  assert.equal(request.body.get("steps"), null);
});

test("preserves the JSON request contract for explicitly selected FLUX.1 Schnell without unsupported dimensions", async () => {
  const request = buildImageProviderRequest({
    model: FAST_IMAGE_MODEL,
    prompt: "A moonlit forest",
    steps: 8,
    width: 768,
    height: 1024,
  });
  assert.equal(request.method, "POST");
  assert.equal(request.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(request.body), { prompt: "A moonlit forest", steps: 8 });
});

test("uses the correct output media type for each Cloudflare image model", () => {
  assert.equal(getImageOutputMimeType(DEFAULT_IMAGE_MODEL), "image/png");
  assert.equal(getImageOutputMimeType(ENHANCED_IMAGE_MODEL), "image/png");
  assert.equal(getImageOutputMimeType(ACCURACY_IMAGE_MODEL), "image/png");
  assert.equal(getImageOutputMimeType("unknown-model"), "image/jpeg");
});

test("detects actual PNG, JPEG, and WebP bytes instead of trusting a model label", () => {
  const png = Buffer.from([
    0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,
    0,0,0,13,0x49,0x48,0x44,0x52, 0,0,0,1, 0,0,0,1, 8,2,0,0,0, 0,0,0,0,
    0,0,0,1,0x49,0x44,0x41,0x54,0, 0,0,0,0,
    0,0,0,0,0x49,0x45,0x4e,0x44, 0,0,0,0,
  ]);
  const jpeg = Buffer.from([0xff,0xd8,0xff,0xc0,0,11,8,0,1,0,1,1,1,0x11,0,0xff,0xd9]);
  const webp = Buffer.from([0x52,0x49,0x46,0x46,18,0,0,0,0x57,0x45,0x42,0x50,0x56,0x50,0x38,0x4c,5,0,0,0,0x2f,0,0,0,0,0]);
  assert.equal(detectImageMimeTypeFromBase64(png.toString("base64")), "image/png");
  assert.equal(detectImageMimeTypeFromBase64(jpeg.toString("base64")), "image/jpeg");
  assert.equal(detectImageMimeTypeFromBase64(webp.toString("base64")), "image/webp");
});

test("rejects truncated image containers even when their leading signatures look valid", () => {
  for (const bytes of [
    Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,13]),
    Buffer.from([0xff,0xd8,0xff,0xe0]),
    Buffer.from("RIFF0000WEBPVP8 ", "ascii"),
  ]) {
    assert.equal(detectImageMimeTypeFromBase64(bytes.toString("base64")), null);
  }
});

test("rejects malformed, unsupported, and oversized provider image payloads", () => {
  assert.equal(detectImageMimeTypeFromBase64("not-an-image"), null);
  assert.equal(detectImageMimeTypeFromBase64("!!!!"), null);
  assert.equal(detectImageMimeTypeFromBase64(Buffer.from("GIF89a000000", "ascii").toString("base64")), null);
  assert.equal(detectImageMimeTypeFromBase64("A".repeat(24 * 1024 * 1024 + 4)), null);
  assert.equal(detectImageMimeTypeFromBase64(null), null);
});

test("rejects a valid image signature when decoded provider output exceeds the 12 MiB save limit", () => {
  const oversizedPng = Buffer.alloc(MAX_IMAGE_PROVIDER_OUTPUT_BYTES + 1);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(oversizedPng);
  assert.equal(detectImageMimeTypeFromBase64(oversizedPng.toString("base64")), null);
});

test("passes portrait and widescreen dimensions to FLUX.2 Dev requests", () => {
  const widescreen = buildImageProviderRequest({
    model: ACCURACY_IMAGE_MODEL, prompt: "A film still", width: 1024, height: 576,
  });
  assert.equal(widescreen.body.get("width"), "1024");
  assert.equal(widescreen.body.get("height"), "576");
});
