import { scoreReferenceImageEdit } from "./reference-image-evaluation.mjs";
import { inspectImageContainer } from "./image-container-integrity.mjs";

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_REFERENCE_BYTES = 2 * 1024 * 1024;
const MAX_GENERATED_BYTES = 12 * 1024 * 1024;
const HARD_FAILURE_TAG = /^[a-z0-9][a-z0-9-]{0,79}$/;

function validBytes(value, maximum) {
  return value instanceof Uint8Array && value.byteLength > 0 && value.byteLength <= maximum;
}

function normalizeHardFailures(tags) {
  if (tags === undefined) return [];
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string" || !HARD_FAILURE_TAG.test(tag))) {
    throw new TypeError("hardFailureTags must contain unique lowercase kebab-case tags.");
  }
  if (new Set(tags).size !== tags.length) throw new TypeError("hardFailureTags must not contain duplicates.");
  return [...tags].sort();
}

/**
 * Evaluate the actual reference and generated image byte arrays.
 * Container checks validate MIME/signature and basic truncation markers before assessment.
 * This is not a full image decoder; no provider call, upload, or persistence occurs here.
 */
export async function evaluateGeneratedImageArtifact({
  referenceBytes,
  referenceMimeType,
  generatedBytes,
  generatedMimeType,
  assessArtifact,
} = {}) {
  if (!validBytes(referenceBytes, MAX_REFERENCE_BYTES) || !validBytes(generatedBytes, MAX_GENERATED_BYTES)) {
    throw new TypeError("Valid reference and generated image byte arrays are required within size limits.");
  }
  if (!IMAGE_TYPES.has(referenceMimeType) || !IMAGE_TYPES.has(generatedMimeType)) {
    throw new TypeError("Reference and generated artifacts must be PNG, JPEG, or WebP.");
  }
  const referenceContainer = inspectImageContainer(referenceBytes, referenceMimeType);
  const generatedContainer = inspectImageContainer(generatedBytes, generatedMimeType);
  if (!referenceContainer.valid || !generatedContainer.valid) {
    throw new TypeError("Reference and generated image bytes must have valid, non-truncated matching containers.");
  }
  if (typeof assessArtifact !== "function") {
    throw new TypeError("An artifact assessor that inspects the image bytes is required.");
  }

  const assessment = await assessArtifact({
    reference: { bytes: referenceBytes, mimeType: referenceMimeType },
    generated: { bytes: generatedBytes, mimeType: generatedMimeType },
  });
  if (!assessment || typeof assessment !== "object" || Array.isArray(assessment)) {
    throw new TypeError("The artifact assessor must return a structured assessment.");
  }

  const quality = scoreReferenceImageEdit(assessment.scores);
  if (!quality) throw new TypeError("The artifact assessor returned invalid reference-image scores.");
  const hardFailureTags = normalizeHardFailures(assessment.hardFailureTags);
  const accepted = quality.complete && quality.verdict === "pass" && hardFailureTags.length === 0;

  return Object.freeze({
    accepted,
    verdict: !quality.complete ? "incomplete" : accepted ? "pass" : "revise",
    quality,
    hardFailureTags,
    evidence: Object.freeze({
      referenceBytes: referenceBytes.byteLength,
      generatedBytes: generatedBytes.byteLength,
      referenceMimeType,
      generatedMimeType,
      referenceContainer: referenceContainer.format,
      generatedContainer: generatedContainer.format,
      containerIntegrityValidated: true,
      inspectedArtifactBytes: true,
    }),
    scope: "byte-backed assessment with MIME/container integrity checks; assessor quality depends on its implementation",
  });
}
