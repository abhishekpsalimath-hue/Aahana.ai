import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRenderedVideoArtifact } from "./rendered-video-artifact-evaluation.mjs";

const frame = (timestampMs, marker) => ({ timestampMs, mimeType: "image/png", bytes: new Uint8Array([marker, marker + 1]) });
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
      inspected.push([previous.bytes[0], current.bytes[0]]);
      return good;
    },
  });
  assert.deepEqual(inspected, [[1, 3], [3, 5]]);
  assert.equal(result.accepted, true);
  assert.equal(result.evidence.inspectedTransitionCount, 2);
  assert.equal(result.evidence.inspectedFrameBytes, 6);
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
  await assert.rejects(() => evaluateRenderedVideoArtifact({ shots: [], inspectTransition }), /extracted frames/);
  await assert.rejects(() => evaluateRenderedVideoArtifact({
    frames: [{ timestampMs: 0, mimeType: "image/png" }, frame(100, 2)], inspectTransition,
  }), /extracted frame/);
  await assert.rejects(() => evaluateRenderedVideoArtifact({
    frames: [frame(100, 1), frame(100, 2)], inspectTransition,
  }), /strictly increasing/);
});

test("rejects missing visual inspector and malformed assessments", async () => {
  await assert.rejects(() => evaluateRenderedVideoArtifact({ frames: [frame(0, 1), frame(100, 2)] }), /inspector/);
  await assert.rejects(() => evaluateRenderedVideoArtifact({
    frames: [frame(0, 1), frame(100, 2)], inspectTransition: async () => ({ ...good, cameraAxis: 8 }),
  }), /cameraAxis/);
});
