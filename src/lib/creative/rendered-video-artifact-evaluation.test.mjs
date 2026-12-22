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
