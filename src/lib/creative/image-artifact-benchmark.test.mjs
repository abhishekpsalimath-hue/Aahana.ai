import test from "node:test";
import assert from "node:assert/strict";
import { scoreImageArtifact } from "./image-artifact-benchmark.mjs";

const valid = {
  model: "provider/model-v1",
  prompt: "A quiet mountain lake at sunrise",
  bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  mimeType: "image/png",
  width: 1024,
  height: 1024,
  provenance: "fixture:mountain-lake-001",
};

test("scores a complete local image artifact deterministically", () => {
  const first = scoreImageArtifact(valid);
  const second = scoreImageArtifact(valid);
  assert.equal(first.score, 100);
  assert.equal(first.passed, true);
  assert.equal(first.promptHash, second.promptHash);
  assert.equal(first.artifactHash, second.artifactHash);
  assert.equal(first.perceptualQualityEvaluated, false);
  assert.equal(first.fullDecodeEvaluated, false);
  assert.equal(first.scoringMode, "offline-integrity-only");
});

test("reports missing metadata without throwing or inventing hashes", () => {
  const result = scoreImageArtifact({ ...valid, model: "", prompt: "", provenance: "" });
  assert.equal(result.passed, false);
  assert.equal(result.checks.model, false);
  assert.equal(result.checks.prompt, false);
  assert.equal(result.checks.provenance, false);
  assert.equal(result.promptHash, null);
});

test("rejects unsupported MIME types and invalid dimensions", () => {
  const result = scoreImageArtifact({ ...valid, mimeType: "image/svg+xml", width: 0, height: -1 });
  assert.equal(result.checks.mimeType, false);
  assert.equal(result.checks.artifactSignature, false);
  assert.equal(result.checks.dimensions, false);
  assert.equal(result.score, 100 * 4 / 7);
});

test("does not score an empty artifact as a valid output", () => {
  const result = scoreImageArtifact({ ...valid, bytes: new Uint8Array() });
  assert.equal(result.checks.artifact, false);
  assert.equal(result.checks.artifactSignature, false);
  assert.equal(result.artifactHash, null);
  assert.equal(result.artifactBytes, 0);
});

test("rejects non-image bytes even when metadata claims a valid PNG", () => {
  const result = scoreImageArtifact({ ...valid, bytes: new Uint8Array([1, 2, 3, 4]) });
  assert.equal(result.checks.artifact, true);
  assert.equal(result.checks.artifactSignature, false);
  assert.equal(result.passed, false);
  assert.equal(result.artifactHash, "03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4");
});

test("rejects MIME/signature mismatches", () => {
  const result = scoreImageArtifact({ ...valid, mimeType: "image/jpeg" });
  assert.equal(result.checks.mimeType, true);
  assert.equal(result.checks.artifactSignature, false);
  assert.equal(result.passed, false);
});

test("recognizes supported JPEG and WebP container signatures", () => {
  const jpeg = scoreImageArtifact({ ...valid, mimeType: "image/jpeg", bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) });
  const webp = scoreImageArtifact({ ...valid, mimeType: "image/webp", bytes: new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]) });
  assert.equal(jpeg.checks.artifactSignature, true);
  assert.equal(webp.checks.artifactSignature, true);
});

test("fails closed for missing or hostile byte-like inputs", () => {
  const hostile = new Proxy(new Uint8Array([1]), {
    get(target, property) {
      if (property === "length") throw new Error("untrusted byte proxy");
      return Reflect.get(target, property, target);
    },
  });
  const result = scoreImageArtifact({ ...valid, bytes: hostile });
  assert.equal(result.checks.artifact, false);
  assert.equal(result.artifactHash, null);
});

test("fails closed for non-string MIME metadata", () => {
  const mimeType = { toString() { throw new Error("untrusted MIME metadata"); } };
  const result = scoreImageArtifact({ ...valid, mimeType });
  assert.equal(result.checks.mimeType, false);
  assert.equal(result.checks.artifactSignature, false);
  assert.equal(result.mimeType, null);
  assert.equal(result.passed, false);
});
