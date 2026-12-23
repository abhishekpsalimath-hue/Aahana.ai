import test from "node:test";
import assert from "node:assert/strict";
import { shouldRenderUniverseFrame, shouldScheduleStaticUniverseRedraw, shouldScheduleUniverseFrame } from "./frame-policy.mjs";

test("animates the visible scene when motion is allowed", () => {
  assert.equal(shouldScheduleUniverseFrame(), true);
});

test("keeps a static render for reduced-motion preferences", () => {
  assert.equal(shouldScheduleUniverseFrame({ reducedMotion: true }), false);
});

test("does not animate when the scene is outside the viewport", () => {
  assert.equal(shouldScheduleUniverseFrame({ visible: false }), false);
});

test("does not animate while the document is hidden", () => {
  assert.equal(shouldScheduleUniverseFrame({ documentHidden: true }), false);
});

test("does not animate after WebGL context loss", () => {
  assert.equal(shouldScheduleUniverseFrame({ contextLost: true }), false);
});

test("does not animate after teardown", () => {
  assert.equal(shouldScheduleUniverseFrame({ disposed: true }), false);
});


test("renders the first frame immediately even inside the frame throttle window", () => {
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: 0, currentTime: 5, frameIntervalMs: 16 }), true);
});

test("throttles subsequent frames until the render interval has elapsed", () => {
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: 100, currentTime: 110, frameIntervalMs: 16 }), false);
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: 100, currentTime: 116, frameIntervalMs: 16 }), true);
});


test("schedules a reduced-motion redraw when no frame is pending", () => {
  assert.equal(shouldScheduleStaticUniverseRedraw(false), true);
});

test("coalesces reduced-motion redraw requests while a frame is pending", () => {
  assert.equal(shouldScheduleStaticUniverseRedraw(true), false);
});

test("rejects invalid timing inputs rather than bypassing the frame throttle", () => {
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: 100, currentTime: 110, frameIntervalMs: -1 }), false);
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: 100, currentTime: 110, frameIntervalMs: Number.NaN }), false);
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: Number.POSITIVE_INFINITY, currentTime: 110, frameIntervalMs: 16 }), false);
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: -1, currentTime: 110, frameIntervalMs: 16 }), false);
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: 100, currentTime: -1, frameIntervalMs: 16 }), false);
  assert.equal(shouldRenderUniverseFrame({ lastFrameTime: 100, currentTime: Number.NaN, frameIntervalMs: 16 }), false);
});

