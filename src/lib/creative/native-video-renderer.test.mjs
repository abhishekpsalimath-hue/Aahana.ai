import test from "node:test";
import assert from "node:assert/strict";
import { renderNativeCanvasVideo, NATIVE_VIDEO_RENDER_LIMITS } from "./native-video-renderer.mjs";

class FakeRecorder extends EventTarget {
  static isTypeSupported(type) { return type.includes("vp8"); }
  constructor(stream, options = {}) { super(); this.stream = stream; this.mimeType = options.mimeType || "video/webm"; this.state = "inactive"; }
  start() { this.state = "recording"; }
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    const event = new Event("dataavailable");
    event.data = new Blob(["fake-webm"]);
    this.dispatchEvent(event);
    queueMicrotask(() => this.dispatchEvent(new Event("stop")));
  }
}

function fixture() {
  const stopped = [];
  const context = { clearRect() {}, fillRect() {}, fillText() {} };
  const canvas = {
    width: 320, height: 180,
    getContext: () => context,
    captureStream: (fps) => ({ fps, getTracks: () => [{ stop: () => stopped.push(true) }] }),
  };
  return { canvas, stopped };
}

test("exports deterministic native canvas frames to a playable WebM blob", async () => {
  const { canvas, stopped } = fixture();
  const progress = [];
  const frames = [];
  const result = await renderNativeCanvasVideo({
    canvas, durationSeconds: 0.2, fps: 12, MediaRecorderClass: FakeRecorder,
    now: (() => { let t = 0; return () => t++; })(),
    wait: async () => {},
    onProgress: (value) => progress.push(value),
    drawFrame: ({ frame, timestampSeconds, context }) => { frames.push([frame, timestampSeconds]); context.clearRect(); },
  });
  assert.equal(result.renderer, "aahana-native-canvas");
  assert.equal(result.extension, "webm");
  assert.equal(result.mimeType, "video/webm;codecs=vp8");
  assert.equal(result.frameCount, 3);
  assert.equal(result.bytes, 9);
  assert.deepEqual(frames.map((frame) => frame[0]), [0, 1, 2]);
  assert.equal(progress.at(-1), 100);
  assert.equal(stopped.length, 1);
});

test("rejects unsafe duration, frame rate, missing draw callback and unsupported browser", async () => {
  const { canvas } = fixture();
  const base = { canvas, durationSeconds: 1, fps: 24, drawFrame: () => {}, MediaRecorderClass: FakeRecorder };
  await assert.rejects(renderNativeCanvasVideo({ ...base, durationSeconds: 31 }), /30 seconds/);
  await assert.rejects(renderNativeCanvasVideo({ ...base, fps: 60 }), /12 to 30/);
  await assert.rejects(renderNativeCanvasVideo({ ...base, drawFrame: null }), /drawing callback/);
  await assert.rejects(renderNativeCanvasVideo({ ...base, MediaRecorderClass: null }), /does not support/);
});

test("honours cancellation before rendering begins", async () => {
  const { canvas } = fixture();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(renderNativeCanvasVideo({
    canvas, durationSeconds: 1, fps: 24, drawFrame: () => {},
    signal: controller.signal, MediaRecorderClass: FakeRecorder,
  }), { name: "AbortError" });
});

test("documents honest capability boundaries", () => {
  assert.equal(NATIVE_VIDEO_RENDER_LIMITS.container, "webm");
  assert.equal(NATIVE_VIDEO_RENDER_LIMITS.audio, "not included in this initial renderer");
  assert.equal(NATIVE_VIDEO_RENDER_LIMITS.photorealGeneration, false);
});


test("cancels an active recording and releases the captured stream", async () => {
  const { canvas, stopped } = fixture();
  const controller = new AbortController();
  let drawn = 0;
  await assert.rejects(renderNativeCanvasVideo({
    canvas, durationSeconds: 1, fps: 12, MediaRecorderClass: FakeRecorder,
    signal: controller.signal,
    now: () => 0,
    wait: async () => {},
    drawFrame: () => {
      drawn += 1;
      controller.abort();
    },
  }), { name: "AbortError" });
  assert.equal(drawn, 1);
  assert.equal(stopped.length, 1);
});


test("rejects oversized canvases before allocating a capture stream", async () => {
  let captured = false;
  const { canvas } = fixture();
  const oversized = { ...canvas, width: 3841, captureStream: () => { captured = true; return canvas.captureStream(24); } };
  await assert.rejects(renderNativeCanvasVideo({
    canvas: oversized, durationSeconds: 1, fps: 24,
    drawFrame: () => {}, MediaRecorderClass: FakeRecorder,
  }), /3840×2160/);
  assert.equal(captured, false);
});

test("publishes explicit canvas resource limits", () => {
  assert.equal(NATIVE_VIDEO_RENDER_LIMITS.maxWidth, 3840);
  assert.equal(NATIVE_VIDEO_RENDER_LIMITS.maxHeight, 2160);
  assert.equal(NATIVE_VIDEO_RENDER_LIMITS.maxPixels, 3840 * 2160);
});
