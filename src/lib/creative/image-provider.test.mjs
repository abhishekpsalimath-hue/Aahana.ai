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

function makePngFixture() {
  const chunk = (type, data) => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(data.length, 0);
    header.write(type, 4, "ascii");
    return Buffer.concat([header, data, Buffer.alloc(4)]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", Buffer.from([0x00])),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeJpegFixture() {
  return Buffer.from([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00,
    0xff, 0xda, 0x00, 0x02, 0x00, 0x00, 0xff, 0xd9,
  ]);
}

function makeWebpFixture() {
  const bytes = Buffer.alloc(30);
  bytes.write("RIFF", 0, "ascii");
  bytes.writeUInt32LE(22, 4);
  bytes.write("WEBP", 8, "ascii");
  bytes.write("VP8X", 12, "ascii");
  bytes.writeUInt32LE(10, 16);
  bytes[24] = 0;
  return bytes;
}

test("accepts complete PNG, JPEG, and WebP containers rather than trusting a magic-byte prefix", () => {
  assert.equal(detectImageMimeTypeFromBase64(makePngFixture().toString("base64")), "image/png");
  assert.equal(detectImageMimeTypeFromBase64(makeJpegFixture().toString("base64")), "image/jpeg");
  assert.equal(detectImageMimeTypeFromBase64(makeWebpFixture().toString("base64")), "image/webp");
});

test("rejects truncated image signatures and containers without their required end structure", () => {
  const pngHeaderOnly = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const jpegHeaderOnly = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const webpHeaderOnly = Buffer.from("RIFF0000WEBPVP8 ", "ascii");
  const truncatedPng = makePngFixture().subarray(0, -12);
  const truncatedJpeg = makeJpegFixture().subarray(0, -2);
  const jpegWithoutScan = Buffer.from([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00,
    0xff, 0xd9,
  ]);
  const truncatedWebp = makeWebpFixture().subarray(0, -1);
  for (const bytes of [pngHeaderOnly, jpegHeaderOnly, jpegWithoutScan, webpHeaderOnly, truncatedPng, truncatedJpeg, truncatedWebp]) {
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
