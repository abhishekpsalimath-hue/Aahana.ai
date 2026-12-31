import test from "node:test";
import assert from "node:assert/strict";
import {
  BII_RENDER_FPS,
  BII_RENDER_FRAME_INTERVAL_MS,
  canAnimateBiiRenderer,
  failBiiRenderer,
  shouldRenderBiiFrame,
} from "./bii-renderer-lifecycle.mjs";

test("renderer animation runs only while mounted, visible, and motion is allowed", () => {
  assert.equal(canAnimateBiiRenderer(), true);
  assert.equal(canAnimateBiiRenderer({ visible: false }), false);
  assert.equal(canAnimateBiiRenderer({ documentHidden: true }), false);
  assert.equal(canAnimateBiiRenderer({ reducedMotion: true }), false);
  assert.equal(canAnimateBiiRenderer({ disposed: true }), false);
  assert.equal(canAnimateBiiRenderer({ contextLost: true }), false);
});

test("context loss remains a hard stop even after visibility returns", () => {
  assert.equal(canAnimateBiiRenderer({ contextLost: true, visible: true, documentHidden: false }), false);
  assert.equal(canAnimateBiiRenderer({ contextLost: true, visible: true, documentHidden: true }), false);
});

test("every renderer stop condition fails closed", () => {
  for (const condition of ["disposed", "contextLost", "reducedMotion", "documentHidden"]) {
    assert.equal(canAnimateBiiRenderer({ [condition]: true }), false, condition);
  }
});

test("persistent companion rendering is capped at 30fps", () => {
  assert.equal(BII_RENDER_FPS, 30);
  assert.equal(BII_RENDER_FRAME_INTERVAL_MS, 1000 / 30);
  assert.equal(shouldRenderBiiFrame(0, null), true);
  assert.equal(shouldRenderBiiFrame(16, 0), false);
  assert.equal(shouldRenderBiiFrame(34, 0), true);
  assert.equal(shouldRenderBiiFrame(66, 34), false);
  assert.equal(shouldRenderBiiFrame(68, 34), true);
});

test("frame limiter safely rejects invalid timestamps and intervals", () => {
  assert.equal(shouldRenderBiiFrame(Number.NaN, 0), false);
  assert.equal(shouldRenderBiiFrame(40, 0, 0), false);
  assert.equal(shouldRenderBiiFrame(40, 0, -1), false);
});

test("render failure stops the loop, clears draw access, releases WebGL and activates fallback", async () => {
  const { failBiiRenderer } = await import("./bii-renderer-lifecycle.mjs");
  const calls = [];
  const drawRef = { current: () => {} };
  failBiiRenderer({
    markFailed: () => calls.push("fallback"),
    stopLoop: () => calls.push("stop"),
    drawRef,
    disposeResources: () => calls.push("dispose"),
  });
  assert.equal(drawRef.current, null);
  assert.deepEqual(calls, ["fallback", "stop", "dispose"]);
});

test("GPU cleanup errors cannot prevent Bii's static fallback from activating", async () => {
  const { failBiiRenderer } = await import("./bii-renderer-lifecycle.mjs");
  const calls = [];
  assert.doesNotThrow(() => failBiiRenderer({
    markFailed: () => calls.push("fallback"),
    stopLoop: () => calls.push("stop"),
    drawRef: { current: () => {} },
    disposeResources: () => { throw new Error("GPU cleanup failed"); },
  }));
  assert.deepEqual(calls, ["fallback", "stop"]);
});

test("fallback notification failure cannot prevent loop stop, draw clearing or GPU disposal", async () => {
  const { failBiiRenderer } = await import("./bii-renderer-lifecycle.mjs");
  const calls = [];
  const drawRef = { current: () => {} };
  assert.doesNotThrow(() => failBiiRenderer({
    markFailed: () => { calls.push("fallback"); throw new Error("React state notification failed"); },
    stopLoop: () => calls.push("stop"),
    drawRef,
    disposeResources: () => calls.push("dispose"),
  }));
  assert.equal(drawRef.current, null);
  assert.deepEqual(calls, ["fallback", "stop", "dispose"]);
});

test("context-loss fallback notification failure does not escape or skip cleanup", async () => {
  const { handleBiiRendererContextLoss } = await import("./bii-renderer-lifecycle.mjs");
  const calls = [];
  assert.doesNotThrow(() => handleBiiRendererContextLoss({
    stopLoop: () => calls.push("stop"),
    clearDraw: () => calls.push("clear"),
    disposeResources: () => calls.push("dispose"),
    markFailed: () => { calls.push("fallback"); throw new Error("React state notification failed"); },
  }));
  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});

test("context-loss cleanup always attempts fallback after independent teardown failures", async () => {
  const { handleBiiRendererContextLoss } = await import("./bii-renderer-lifecycle.mjs");
  const calls = [];
  assert.doesNotThrow(() => handleBiiRendererContextLoss({
    stopLoop: () => { calls.push("stop"); throw new Error("raf already unavailable"); },
    clearDraw: () => { calls.push("clear"); throw new Error("draw ref unavailable"); },
    disposeResources: () => { calls.push("dispose"); throw new Error("context already lost"); },
    markFailed: () => calls.push("fallback"),
  }));
  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});

test("context-loss cleanup clears draw access and activates fallback on normal teardown", async () => {
  const { handleBiiRendererContextLoss } = await import("./bii-renderer-lifecycle.mjs");
  const calls = [];
  handleBiiRendererContextLoss({
    stopLoop: () => calls.push("stop"),
    clearDraw: () => calls.push("clear"),
    disposeResources: () => calls.push("dispose"),
    markFailed: () => calls.push("fallback"),
  });
  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});
