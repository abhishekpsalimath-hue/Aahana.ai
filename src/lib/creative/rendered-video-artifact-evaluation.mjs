const FRAME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_FRAME_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_FRAME_BYTES = 32 * 1024 * 1024;
const MAX_FRAMES = 120;
import { types as utilTypes } from "node:util";

const DIMENSIONS = ["subjectIdentity", "wardrobeContinuity", "propContinuity", "actionProgression", "cameraAxis", "screenDirection"];
const ASSESSMENT_KEYS = new Set([...DIMENSIONS, "hardFailureTags"]);
const MAX_HARD_FAILURE_TAGS = 32;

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
  const invalid = () => new TypeError(`Rendered frame ${index + 1} must include timestamp, supported image type, and bounded bytes.`);
  if (!frame || typeof frame !== "object" || utilTypes.isProxy(frame)) throw invalid();
  const prototype = Object.getPrototypeOf(frame);
  if (prototype !== Object.prototype && prototype !== null) throw invalid();
  const descriptors = Object.getOwnPropertyDescriptors(frame);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.length !== 3 || keys.some((key) =>
    typeof key !== "string" || !["timestampMs", "mimeType", "bytes"].includes(key) ||
    !descriptors[key].enumerable || !Object.hasOwn(descriptors[key], "value"))) throw invalid();

  const timestampMs = descriptors.timestampMs.value;
  const mimeType = descriptors.mimeType.value;
  const bytes = descriptors.bytes.value;
  if (!(bytes instanceof Uint8Array) || utilTypes.isProxy(bytes) ||
      (typeof SharedArrayBuffer !== "undefined" && bytes.buffer instanceof SharedArrayBuffer) ||
      bytes.byteLength < 1 || bytes.byteLength > MAX_FRAME_BYTES ||
      !FRAME_TYPES.has(mimeType) || !hasMatchingImageSignature(bytes, mimeType) ||
      !Number.isFinite(timestampMs) || timestampMs < 0) throw invalid();
  return { timestampMs, mimeType, bytes };
}

function validateFrameCollection(frames) {
  const fail = () => new TypeError("Rendered frames must be a dense plain array of frame records.");
  if (!Array.isArray(frames) || utilTypes.isProxy(frames) || Object.getPrototypeOf(frames) !== Array.prototype) {
    throw fail();
  }
  const descriptors = Object.getOwnPropertyDescriptors(frames);
  const length = descriptors.length?.value;
  if (!Number.isInteger(length) || length < 2 || length > MAX_FRAMES ||
      Reflect.ownKeys(descriptors).length !== length + 1 ||
      !descriptors.length || descriptors.length.enumerable || !Object.hasOwn(descriptors.length, "value")) {
    throw fail();
  }
  const validated = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) throw fail();
    validated.push(validateFrame(descriptor.value, index));
  }
  return validated;
}

function validateAssessment(value, index) {
  const fail = () => new TypeError(`Transition ${index + 1} needs a plain, structured visual assessment.`);
  if (!value || typeof value !== "object" || utilTypes.isProxy(value) || Array.isArray(value)) throw fail();
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw fail();
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string" || !ASSESSMENT_KEYS.has(key) ||
        !descriptors[key].enumerable || !Object.hasOwn(descriptors[key], "value")) throw fail();
  }
  const scores = Object.create(null);
  for (const key of DIMENSIONS) {
    const descriptor = descriptors[key];
    if (!descriptor || !Number.isInteger(descriptor.value) || descriptor.value < 1 || descriptor.value > 5) {
      throw new RangeError(`Transition ${index + 1} has invalid ${key} score (expected 1–5).`);
    }
    scores[key] = descriptor.value;
  }
  const tagDescriptor = descriptors.hardFailureTags;
  const tags = tagDescriptor ? tagDescriptor.value : [];
  if (!Array.isArray(tags) || utilTypes.isProxy(tags) || Object.getPrototypeOf(tags) !== Array.prototype ||
      tags.length > MAX_HARD_FAILURE_TAGS || Reflect.ownKeys(tags).length !== tags.length + 1) throw fail();
  const safeTags = [];
  for (let index = 0; index < tags.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(tags, String(index));
    const tag = descriptor?.value;
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value") ||
        typeof tag !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(tag)) throw fail();
    safeTags.push(tag);
  }
  if (new Set(safeTags).size !== safeTags.length) throw fail();
  return { scores, hardFailureTags: safeTags };
}

/**
 * Inspect extracted frames from a rendered video, not the planned shot metadata.
 * inspectTransition receives the actual adjacent frame bytes and must assess their visual continuity.
 */
export async function evaluateRenderedVideoArtifact({ frames, inspectTransition } = {}) {
  if (!Array.isArray(frames) || utilTypes.isProxy(frames)) {
    throw new RangeError("Provide 2–120 extracted frames from the rendered video.");
  }
  const validatedFrames = validateFrameCollection(frames);
  if (typeof inspectTransition !== "function") throw new TypeError("A rendered-frame visual inspector is required.");
  const totalFrameBytes = validatedFrames.reduce((total, frame) => total + frame.bytes.byteLength, 0);
  if (totalFrameBytes > MAX_TOTAL_FRAME_BYTES) {
    throw new RangeError("Rendered frames exceed the 32 MiB aggregate inspection budget.");
  }
  // Snapshot caller-owned buffers before the first await so later mutation cannot
  // change which bytes are inspected or invalidate the recorded byte evidence.
  const stableFrames = validatedFrames.map((frame) => Object.freeze({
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
    const { scores, hardFailureTags } = validateAssessment(assessment, index);
    transitions.push(Object.freeze({
      fromMs: previous.timestampMs,
      toMs: current.timestampMs,
      scores,
      hardFailureTags,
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
