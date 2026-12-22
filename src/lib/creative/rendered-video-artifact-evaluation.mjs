const FRAME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_FRAME_BYTES = 8 * 1024 * 1024;
const MAX_FRAMES = 120;
const DIMENSIONS = ["subjectIdentity", "wardrobeContinuity", "propContinuity", "actionProgression", "cameraAxis", "screenDirection"];

function hasMatchingImageSignature(bytes, mimeType) {
  if (!(bytes instanceof Uint8Array)) return false;
  if (mimeType === "image/png") {
    return bytes.byteLength >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (mimeType === "image/jpeg") {
    return bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    if (bytes.byteLength < 24 ||
        bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46 ||
        bytes[8] !== 0x57 || bytes[9] !== 0x45 || bytes[10] !== 0x42 || bytes[11] !== 0x50) {
      return false;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const riffSize = view.getUint32(4, true);
    const chunkSize = view.getUint32(16, true);
    const chunkType = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    const supportedChunk = chunkType === "VP8 " || chunkType === "VP8L" || chunkType === "VP8X";
    const paddedChunkSize = chunkSize + (chunkSize % 2);
    return supportedChunk && chunkSize > 0 && riffSize >= 12 &&
      riffSize + 8 === bytes.byteLength && paddedChunkSize <= riffSize - 12;
  }
  return false;
}

function validateFrame(frame, index) {
  if (!frame || typeof frame !== "object" || !(frame.bytes instanceof Uint8Array) ||
      frame.bytes.byteLength < 1 || frame.bytes.byteLength > MAX_FRAME_BYTES ||
      !FRAME_TYPES.has(frame.mimeType) || !hasMatchingImageSignature(frame.bytes, frame.mimeType) || !Number.isFinite(frame.timestampMs) || frame.timestampMs < 0) {
    throw new TypeError(`Rendered frame ${index + 1} must include timestamp, supported image type, and bounded bytes.`);
  }
}

function validateAssessment(value, index) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`Transition ${index + 1} needs a structured visual assessment.`);
  }
  for (const key of DIMENSIONS) {
    if (!Number.isInteger(value[key]) || value[key] < 1 || value[key] > 5) {
      throw new RangeError(`Transition ${index + 1} has invalid ${key} score (expected 1–5).`);
    }
  }
  const tags = value.hardFailureTags ?? [];
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(tag)) ||
      new Set(tags).size !== tags.length) {
    throw new TypeError(`Transition ${index + 1} has invalid hardFailureTags.`);
  }
  return tags;
}

/**
 * Inspect extracted frames from a rendered video, not the planned shot metadata.
 * inspectTransition receives the actual adjacent frame bytes and must assess their visual continuity.
 */
export async function evaluateRenderedVideoArtifact({ frames, inspectTransition } = {}) {
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > MAX_FRAMES) {
    throw new RangeError("Provide 2–120 extracted frames from the rendered video.");
  }
  if (typeof inspectTransition !== "function") throw new TypeError("A rendered-frame visual inspector is required.");
  frames.forEach(validateFrame);
  // Snapshot caller-owned buffers before the first await so later mutation cannot
  // change which bytes are inspected or invalidate the recorded byte evidence.
  const stableFrames = frames.map((frame) => Object.freeze({
    timestampMs: frame.timestampMs,
    mimeType: frame.mimeType,
    bytes: new Uint8Array(frame.bytes),
  }));
  for (let index = 1; index < stableFrames.length; index++) {
    if (stableFrames[index].timestampMs <= stableFrames[index - 1].timestampMs) {
      throw new RangeError("Rendered frame timestamps must be strictly increasing.");
    }
  }

  const transitions = [];
  for (let index = 1; index < stableFrames.length; index++) {
    const previous = stableFrames[index - 1];
    const current = stableFrames[index];
    // Give the inspector isolated copies; a buggy or hostile adapter cannot mutate
    // the canonical snapshot used by later transitions or evidence accounting.
    const assessment = await inspectTransition({
      previous: { ...previous, bytes: previous.bytes.slice() },
      current: { ...current, bytes: current.bytes.slice() },
      transitionIndex: index - 1,
    });
    const hardFailureTags = validateAssessment(assessment, index);
    transitions.push(Object.freeze({
      fromMs: previous.timestampMs,
      toMs: current.timestampMs,
      scores: Object.fromEntries(DIMENSIONS.map((key) => [key, assessment[key]])),
      hardFailureTags: [...hardFailureTags],
    }));
  }

  const hardFailureTags = [...new Set(transitions.flatMap((item) => item.hardFailureTags))].sort();
  const average = Number((transitions.reduce((sum, item) =>
    sum + DIMENSIONS.reduce((total, key) => total + item.scores[key], 0) / DIMENSIONS.length, 0
  ) / transitions.length).toFixed(2));
  const accepted = hardFailureTags.length === 0 && transitions.every((item) =>
    DIMENSIONS.every((key) => item.scores[key] >= 4));
  return Object.freeze({
    accepted,
    verdict: accepted ? "pass" : "revise",
    averageScore: average,
    transitions: Object.freeze(transitions),
    hardFailureTags,
    evidence: Object.freeze({
      inspectedFrameCount: stableFrames.length,
      inspectedTransitionCount: transitions.length,
      inspectedFrameBytes: stableFrames.reduce((sum, frame) => sum + frame.bytes.byteLength, 0),
    }),
    scope: "rendered-frame visual assessment; does not infer continuity from shot metadata",
  });
}
