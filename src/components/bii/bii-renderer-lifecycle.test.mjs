import test from "node:test";
import assert from "node:assert/strict";
import {
  BII_RENDER_FPS,
  BII_RENDER_FRAME_INTERVAL_MS,
  canAnimateBiiRenderer,
  createBiiContextLossHandler,
  failBiiRenderer,
  handleBiiRendererContextLoss,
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

test("render failure tears down the loop and GPU before activating fallback", () => {
  const calls = [];
  const drawRef = { current: () => {} };
  failBiiRenderer({
    markFailed: () => calls.push("fallback"),
    stopLoop: () => calls.push("stop"),
    drawRef,
    disposeResources: () => calls.push("dispose"),
  });
  assert.equal(drawRef.current, null);
  assert.deepEqual(calls, ["stop", "dispose", "fallback"]);
});

test("stop-loop failure cannot prevent draw cleanup, GPU disposal or fallback", () => {
  const calls = [];
  const drawRef = { current: () => {} };
  failBiiRenderer({
    markFailed: () => calls.push("fallback"),
    stopLoop: () => { calls.push("stop"); throw new Error("RAF stop failed"); },
    drawRef,
    disposeResources: () => calls.push("dispose"),
  });
  assert.equal(drawRef.current, null);
  assert.deepEqual(calls, ["stop", "dispose", "fallback"]);
});

test("GPU cleanup errors cannot prevent Bii's static fallback from activating", () => {
  const calls = [];
  const drawRef = { current: () => {} };
  assert.doesNotThrow(() => failBiiRenderer({
    markFailed: () => calls.push("fallback"),
    stopLoop: () => calls.push("stop"),
    drawRef,
    disposeResources: () => { calls.push("dispose"); throw new Error("GPU cleanup failed"); },
  }));
  assert.equal(drawRef.current, null);
  assert.deepEqual(calls, ["stop", "dispose", "fallback"]);
});

test("draw-reference cleanup failure cannot prevent GPU disposal or fallback", () => {
  const calls = [];
  const drawRef = {};
  Object.defineProperty(drawRef, "current", {
    configurable: true,
    get: () => () => {},
    set: () => { calls.push("clear-draw"); throw new Error("draw ref cleanup failed"); },
  });
  assert.doesNotThrow(() => failBiiRenderer({
    markFailed: () => calls.push("fallback"),
    stopLoop: () => calls.push("stop"),
    drawRef,
    disposeResources: () => calls.push("dispose"),
  }));
  assert.deepEqual(calls, ["stop", "clear-draw", "dispose", "fallback"]);
});

test("fallback notification failure cannot prevent loop stop, draw clearing or GPU disposal", () => {
  const calls = [];
  const drawRef = { current: () => {} };
  assert.doesNotThrow(() => failBiiRenderer({
    markFailed: () => { calls.push("fallback"); throw new Error("React state notification failed"); },
    stopLoop: () => calls.push("stop"),
    drawRef,
    disposeResources: () => calls.push("dispose"),
  }));
  assert.equal(drawRef.current, null);
  assert.deepEqual(calls, ["stop", "dispose", "fallback"]);
});

test("context-loss teardown attempts every cleanup step before activating fallback", () => {
  const calls = [];
  assert.doesNotThrow(() => handleBiiRendererContextLoss({
    stopLoop: () => { calls.push("stop"); throw new Error("RAF stop failed"); },
    clearDraw: () => { calls.push("clear-draw"); throw new Error("draw clear failed"); },
    disposeResources: () => { calls.push("dispose"); throw new Error("GPU cleanup failed"); },
    markFailed: () => calls.push("fallback"),
  }));
  assert.deepEqual(calls, ["stop", "clear-draw", "dispose", "fallback"]);
});

test("context-loss fallback notification failure does not escape or skip cleanup", () => {
  const calls = [];
  assert.doesNotThrow(() => handleBiiRendererContextLoss({
    stopLoop: () => calls.push("stop"),
    clearDraw: () => calls.push("clear"),
    disposeResources: () => calls.push("dispose"),
    markFailed: () => { calls.push("fallback"); throw new Error("React state notification failed"); },
  }));
  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});

test("context-loss cleanup clears draw access and activates fallback on normal teardown", () => {
  const calls = [];
  handleBiiRendererContextLoss({
    stopLoop: () => calls.push("stop"),
    clearDraw: () => calls.push("clear"),
    disposeResources: () => calls.push("dispose"),
    markFailed: () => calls.push("fallback"),
  });
  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});

test("dispatched WebGL context-loss event is prevented and tears down exactly once", () => {
  const calls = [];
  let contextLost = false;
  const handler = createBiiContextLossHandler({
    isDisposed: () => false,
    isContextLost: () => contextLost,
    markContextLost: () => { contextLost = true; calls.push("lost"); },
    stopLoop: () => calls.push("stop"),
    clearDraw: () => calls.push("clear-draw"),
    disposeResources: () => calls.push("dispose"),
    markFailed: () => calls.push("fallback"),
    cleanup: () => calls.push("cleanup"),
  });
  const event = { preventDefault: () => calls.push("prevent-default") };

  assert.equal(handler(event), true);
  assert.equal(handler(event), false);
  assert.deepEqual(calls, [
    "prevent-default", "lost", "stop", "clear-draw", "dispose", "fallback", "cleanup",
    "prevent-default",
  ]);
  assert.equal(canAnimateBiiRenderer({ contextLost, visible: true, documentHidden: false }), false);
});

test("disposed Bii renderer prevents browser context restoration without repeating teardown", () => {
  const calls = [];
  const handler = createBiiContextLossHandler({
    isDisposed: () => true,
    stopLoop: () => calls.push("stop"),
    clearDraw: () => calls.push("clear-draw"),
    disposeResources: () => calls.push("dispose"),
    markFailed: () => calls.push("fallback"),
    cleanup: () => calls.push("cleanup"),
  });

  assert.equal(handler({ preventDefault: () => calls.push("prevent-default") }), false);
  assert.deepEqual(calls, ["prevent-default"]);
});
