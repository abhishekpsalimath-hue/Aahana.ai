import test from "node:test";
import assert from "node:assert/strict";
import { scoreImageArtifact } from "./image-artifact-benchmark.mjs";

const valid = {
  model: "provider/model-v1",
  prompt: "A quiet mountain lake at sunrise",
  bytes: new Uint8Array([137, 80, 78, 71]),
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
  assert.equal(result.checks.dimensions, false);
  assert.equal(result.score, 100 * 4 / 6);
});

test("does not score an empty artifact as a valid output", () => {
  const result = scoreImageArtifact({ ...valid, bytes: new Uint8Array() });
  assert.equal(result.checks.artifact, false);
  assert.equal(result.artifactHash, null);
  assert.equal(result.artifactBytes, 0);
});
