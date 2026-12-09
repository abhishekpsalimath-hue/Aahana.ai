import { createHash } from "node:crypto";

const SUPPORTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Produces a deterministic, offline integrity/readiness score for an image artifact.
 * This is not a perceptual image-quality score and never calls an image provider.
 */
export function scoreImageArtifact({
  model,
  prompt,
  bytes,
  mimeType,
  width,
  height,
  provenance,
}) {
  const checks = {
    model: typeof model === "string" && model.trim().length > 0,
    prompt: typeof prompt === "string" && prompt.trim().length > 0,
    artifact: bytes instanceof Uint8Array && bytes.byteLength > 0,
    dimensions: Number.isSafeInteger(width) && width > 0
      && Number.isSafeInteger(height) && height > 0,
    mimeType: SUPPORTED_IMAGE_TYPES.has(mimeType),
    provenance: typeof provenance === "string" && provenance.trim().length > 0,
  };

  const score = Object.values(checks).filter(Boolean).length * (100 / Object.keys(checks).length);
  const validBytes = checks.artifact ? Buffer.from(bytes) : null;

  return {
    score,
    passed: score === 100,
    checks,
    model: checks.model ? model.trim() : null,
    dimensions: checks.dimensions ? { width, height } : null,
    mimeType: checks.mimeType ? mimeType : null,
    promptHash: checks.prompt ? sha256(prompt) : null,
    artifactHash: validBytes ? sha256(validBytes) : null,
    artifactBytes: validBytes?.byteLength ?? 0,
    scoringMode: "offline-integrity-only",
    perceptualQualityEvaluated: false,
  };
}
