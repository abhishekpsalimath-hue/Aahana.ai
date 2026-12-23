import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRenderedVideoArtifact } from "./rendered-video-artifact-evaluation.mjs";

const frame = (timestampMs, marker, mimeType = "image/png") => ({
  timestampMs,
  mimeType,
  bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, marker, marker + 1]),
});
const good = {
  subjectIdentity: 5, wardrobeContinuity: 5, propContinuity: 4,
  actionProgression: 4, cameraAxis: 5, screenDirection: 4,
};

test("inspects adjacent extracted frame bytes from the rendered artifact", async () => {
  const frames = [frame(0, 1), frame(500, 3), frame(1000, 5)];
  const inspected = [];
  const result = await evaluateRenderedVideoArtifact({
    frames,
    inspectTransition: async ({ previous, current }) => {
      inspected.push([previous.bytes[8], current.bytes[8]]);
      return good;
    },
  });
  assert.deepEqual(inspected, [[1, 3], [3, 5]]);
  assert.equal(result.accepted, true);
  assert.equal(result.evidence.inspectedTransitionCount, 2);
  assert.equal(result.evidence.inspectedFrameBytes, 30);
});

test("hard failures block rendered-video acceptance", async () => {
  const result = await evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(250, 2)],
    inspectTransition: async () => ({ ...good, hardFailureTags: ["identity-jump"] }),
  });
  assert.equal(result.accepted, false);
  assert.deepEqual(result.hardFailureTags, ["identity-jump"]);
});

test("low transition scores require revision even without hard-failure tags", async () => {
  const result = await evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(250, 2)],
    inspectTransition: async () => ({ ...good, propContinuity: 2 }),
  });
  assert.equal(result.accepted, false);
  assert.equal(result.verdict, "revise");
});

test("rejects metadata-only plans, malformed frames and unordered timestamps", async () => {
  const inspectTransition = async () => good;
  await assert.rejects(evaluateRenderedVideoArtifact({ shots: [], inspectTransition }), /extracted frames/);
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [{ timestampMs: 0, mimeType: "image/png" }, frame(100, 2)], inspectTransition,
  }), /Rendered frame/);
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(100, 1), frame(100, 2)], inspectTransition,
  }), /strictly increasing/);
});

test("rejects frame bytes whose signature does not match the declared image MIME type", async () => {
  const inspectTransition = async () => good;
  const mismatches = [
    { mimeType: "image/png", bytes: new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0]) },
    { mimeType: "image/jpeg", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
    { mimeType: "image/webp", bytes: new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]) },
  ];
  for (const mismatch of mismatches) {
    await assert.rejects(evaluateRenderedVideoArtifact({
      frames: [
        { timestampMs: 0, ...mismatch },
        frame(100, 2),
      ],
      inspectTransition,
    }), /Rendered frame/);
  }
});

test("accepts correctly signed JPEG and WebP extracted frames", async () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0x01]);
  const webp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 16, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x20, 4, 0, 0, 0, 1, 2, 3, 4,
  ]);
  const result = await evaluateRenderedVideoArtifact({
    frames: [
      { timestampMs: 0, mimeType: "image/jpeg", bytes: jpeg },
      { timestampMs: 100, mimeType: "image/webp", bytes: webp },
    ],
    inspectTransition: async () => good,
  });
  assert.equal(result.accepted, true);
});

test("rejects truncated, out-of-bounds, and unsupported WebP RIFF chunks", async () => {
  const inspectTransition = async () => good;
  const invalidWebp = [
    new Uint8Array([0x52, 0x49, 0x46, 0x46, 16, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
    new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 40, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
      0x56, 0x50, 0x38, 0x20, 4, 0, 0, 0, 1, 2, 3, 4,
    ]),
    new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 16, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
      0x57, 0x41, 0x56, 0x45, 4, 0, 0, 0, 1, 2, 3, 4,
    ]),
  ];
  for (const bytes of invalidWebp) {
    await assert.rejects(evaluateRenderedVideoArtifact({
      frames: [
        { timestampMs: 0, mimeType: "image/webp", bytes },
        frame(100, 2),
      ],
      inspectTransition,
    }), /Rendered frame/);
  }
});

test("accepts signatures from bounded Uint8Array views with non-zero byte offsets", async () => {
  const pngBacking = new Uint8Array([0xaa, 0xbb, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 0xcc]);
  const webpBacking = new Uint8Array([
    0xaa, 0xbb,
    0x52, 0x49, 0x46, 0x46, 16, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x20, 4, 0, 0, 0, 1, 2, 3, 4,
    0xcc,
  ]);
  const result = await evaluateRenderedVideoArtifact({
    frames: [
      { timestampMs: 0, mimeType: "image/png", bytes: pngBacking.subarray(2, 12) },
      { timestampMs: 100, mimeType: "image/webp", bytes: webpBacking.subarray(2, 26) },
    ],
    inspectTransition: async () => good,
  });
  assert.equal(result.accepted, true);
});
test("rejects missing visual inspector and malformed assessments", async () => {
  await assert.rejects(evaluateRenderedVideoArtifact({ frames: [frame(0, 1), frame(100, 2)] }), /inspector/);
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)], inspectTransition: async () => ({ ...good, cameraAxis: 8 }),
  }), /cameraAxis/);
});


test("snapshots caller-owned frame buffers and isolates each async inspector call", async () => {
  const frames = [frame(0, 1), frame(100, 2), frame(200, 3)];
  const seen = [];
  let releaseFirst;
  const firstInspection = new Promise((resolve) => { releaseFirst = resolve; });
  const pending = evaluateRenderedVideoArtifact({
    frames,
    inspectTransition: async ({ previous, current, transitionIndex }) => {
      seen.push([previous.bytes[8], current.bytes[8]]);
      if (transitionIndex === 0) {
        // Mutate the inspector's private copies and pause while the caller mutates
        // its original frame buffers. Neither mutation may affect transition two.
        previous.bytes.fill(0);
        current.bytes.fill(0);
        await firstInspection;
      }
      return good;
    },
  });
  frames[1].bytes.fill(0);
  frames[2].bytes.fill(0);
  releaseFirst();
  const result = await pending;
  assert.deepEqual(seen, [[1, 2], [2, 3]]);
  assert.equal(result.evidence.inspectedFrameBytes, 30);
  assert.equal(result.accepted, true);
});

test("rejects WebP bytes appended beyond the declared RIFF container", async () => {
  const inspectTransition = async () => good;
  const webpWithTrailingBytes = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 16, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x20, 4, 0, 0, 0, 1, 2, 3, 4, 0xaa, 0xbb,
  ]);
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [
      { timestampMs: 0, mimeType: "image/webp", bytes: webpWithTrailingBytes },
      frame(100, 2),
    ],
    inspectTransition,
  }), /Rendered frame/);
});

test("inspector mutation cannot alter the next transition's canonical frame bytes", async () => {
  const frames = [frame(0, 1), frame(100, 2), frame(200, 3)];
  const observed = [];
  const result = await evaluateRenderedVideoArtifact({
    frames,
    inspectTransition: async ({ previous, current }) => {
      observed.push([previous.bytes[8], current.bytes[8]]);
      current.bytes[8] = 99;
      previous.bytes[8] = 98;
      return good;
    },
  });
  assert.deepEqual(observed, [[1, 2], [2, 3]]);
  assert.equal(result.evidence.inspectedFrameBytes, 30);
});


test("rejects accessor-backed visual assessments without invoking getters", async () => {
  let getterCalls = 0;
  const assessment = { ...good };
  Object.defineProperty(assessment, "cameraAxis", {
    enumerable: true,
    get() { getterCalls += 1; return 5; },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => assessment,
  }), /plain, structured visual assessment/);
  assert.equal(getterCalls, 0);

  const tags = [];
  Object.defineProperty(tags, "0", {
    enumerable: true,
    configurable: true,
    get() { getterCalls += 1; return "identity-jump"; },
  });
  tags.length = 1;
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => ({ ...good, hardFailureTags: tags }),
  }), /plain, structured visual assessment/);
  assert.equal(getterCalls, 0);
});

test("rejects proxy-backed visual assessments without invoking proxy traps", async () => {
  let trapCalls = 0;
  const proxy = new Proxy({ ...good }, {
    getPrototypeOf() { trapCalls += 1; return Object.prototype; },
    ownKeys(target) { trapCalls += 1; return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) {
      trapCalls += 1;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => proxy,
  }), /plain, structured visual assessment/);
  assert.equal(trapCalls, 0);

  let tagTrapCalls = 0;
  const proxyTags = new Proxy(["identity-jump"], {
    getPrototypeOf() { tagTrapCalls += 1; return Array.prototype; },
    ownKeys(target) { tagTrapCalls += 1; return Reflect.ownKeys(target); },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => ({ ...good, hardFailureTags: proxyTags }),
  }), /plain, structured visual assessment/);
  assert.equal(tagTrapCalls, 0);
});

test("rejects oversized and sparse hard-failure tag arrays", async () => {
  const sparse = [];
  sparse.length = 1;
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => ({ ...good, hardFailureTags: sparse }),
  }), /plain, structured visual assessment/);
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => ({ ...good, hardFailureTags: Array(33).fill("identity-jump") }),
  }), /plain, structured visual assessment/);
});


test("rejects unexpected own assessment fields before accepting a transition", async () => {
  const unexpected = { ...good, providerTrace: "untrusted-extra-field" };
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => unexpected,
  }), /plain, structured visual assessment/);

  const symbolAssessment = { ...good };
  symbolAssessment[Symbol("hidden-score")] = 5;
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)],
    inspectTransition: async () => symbolAssessment,
  }), /plain, structured visual assessment/);
});


test("rejects accessor-backed extracted frame records without invoking getters", async () => {
  let getterCalls = 0;
  const accessorFrame = frame(0, 1);
  Object.defineProperty(accessorFrame, "timestampMs", {
    enumerable: true,
    get() { getterCalls += 1; return 0; },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [accessorFrame, frame(100, 2)],
    inspectTransition: async () => good,
  }), /Rendered frame 1/);
  assert.equal(getterCalls, 0);

  const accessorBytesFrame = frame(0, 1);
  Object.defineProperty(accessorBytesFrame, "bytes", {
    enumerable: true,
    get() { getterCalls += 1; return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [accessorBytesFrame, frame(100, 2)],
    inspectTransition: async () => good,
  }), /Rendered frame 1/);
  assert.equal(getterCalls, 0);
});

test("rejects proxy-backed extracted frame records without invoking proxy traps", async () => {
  let trapCalls = 0;
  const proxyFrame = new Proxy(frame(0, 1), {
    getPrototypeOf() { trapCalls += 1; return Object.prototype; },
    ownKeys(target) { trapCalls += 1; return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) {
      trapCalls += 1;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [proxyFrame, frame(100, 2)],
    inspectTransition: async () => good,
  }), /Rendered frame 1/);
  assert.equal(trapCalls, 0);
});


test("rejects aggregate extracted frame bytes above the inspection memory budget", async () => {
  const oversizedFrame = (timestampMs) => {
    const bytes = new Uint8Array(8 * 1024 * 1024);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return { timestampMs, mimeType: "image/png", bytes };
  };
  const frames = [0, 100, 200, 300, 400].map(oversizedFrame);
  let inspectorCalls = 0;
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames,
    inspectTransition: async () => { inspectorCalls += 1; return good; },
  }), /32 MiB aggregate inspection budget/);
  assert.equal(inspectorCalls, 0);
});


test("rejects accessor-backed, sparse, and proxy frame collections before reading elements", async () => {
  let getterCalls = 0;
  const accessorFrames = [frame(0, 1), frame(100, 2)];
  Object.defineProperty(accessorFrames, "0", {
    enumerable: true,
    configurable: true,
    get() { getterCalls += 1; return frame(0, 1); },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: accessorFrames,
    inspectTransition: async () => good,
  }), /dense plain array/);
  assert.equal(getterCalls, 0);

  const sparseFrames = new Array(2);
  sparseFrames[1] = frame(100, 2);
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: sparseFrames,
    inspectTransition: async () => good,
  }), /dense plain array/);

  let trapCalls = 0;
  const proxyFrames = new Proxy([frame(0, 1), frame(100, 2)], {
    getPrototypeOf() { trapCalls += 1; return Array.prototype; },
    ownKeys(target) { trapCalls += 1; return Reflect.ownKeys(target); },
  });
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: proxyFrames,
    inspectTransition: async () => good,
  }), /extracted frames/);
  assert.equal(trapCalls, 0);
});


test("rejects shared-memory frame buffers before inspection", async (t) => {
  if (typeof SharedArrayBuffer === "undefined") {
    t.skip("SharedArrayBuffer is unavailable in this runtime");
    return;
  }
  const shared = new Uint8Array(new SharedArrayBuffer(10));
  shared.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
  let inspectorCalls = 0;
  await assert.rejects(evaluateRenderedVideoArtifact({
    frames: [
      { timestampMs: 0, mimeType: "image/png", bytes: shared },
      frame(100, 2),
    ],
    inspectTransition: async () => { inspectorCalls += 1; return good; },
  }), /Rendered frame 1/);
  assert.equal(inspectorCalls, 0);
});
