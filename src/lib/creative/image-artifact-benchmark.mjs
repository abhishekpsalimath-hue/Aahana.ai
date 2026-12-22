import { createHash } from "node:crypto";

const IMAGE_SIGNATURES = {
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/webp": [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50],
};

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function hasImageSignature(bytes, mimeType) {
  if (typeof mimeType !== "string") return false;
  const signature = IMAGE_SIGNATURES[mimeType];
  if (!signature || !bytes || bytes.byteLength < signature.length) return false;
  return signature.every((expected, index) => expected === null || bytes[index] === expected);
}

/**
 * Produces a deterministic, offline integrity/readiness score for an image artifact.
 * This checks container signatures and supplied metadata, not full decoding or
 * perceptual image quality. It never calls an image provider.
 */
export function scoreImageArtifact({
  model,
  prompt,
  bytes,
  mimeType,
  width,
  height,
  provenance,
} = {}) {
  let validBytes = null;
  try {
    if (bytes instanceof Uint8Array && bytes.byteLength > 0) validBytes = Buffer.from(bytes);
  } catch {
    // Untrusted byte-like inputs fail closed and are not hashed.
  }

  const checks = {
    model: typeof model === "string" && model.trim().length > 0,
    prompt: typeof prompt === "string" && prompt.trim().length > 0,
    artifact: validBytes !== null,
    artifactSignature: validBytes !== null && hasImageSignature(validBytes, mimeType),
    dimensions: Number.isSafeInteger(width) && width > 0
      && Number.isSafeInteger(height) && height > 0,
    mimeType: typeof mimeType === "string" && Object.hasOwn(IMAGE_SIGNATURES, mimeType),
    provenance: typeof provenance === "string" && provenance.trim().length > 0,
  };

  const score = Object.values(checks).filter(Boolean).length * (100 / Object.keys(checks).length);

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
    fullDecodeEvaluated: false,
  };
}
