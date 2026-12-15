import test from "node:test";
import assert from "node:assert/strict";
import { classifyUniverseTouchGesture, classifyUniverseTouchRelease } from "./touch-orbit-gesture.mjs";

test("horizontal touch swipes orbit the Universe", () => {
  assert.equal(classifyUniverseTouchGesture({ startX: 20, startY: 20, currentX: 48, currentY: 24 }), "orbit");
});

test("vertical touch movement remains native page scrolling", () => {
  assert.equal(classifyUniverseTouchGesture({ startX: 20, startY: 20, currentX: 23, currentY: 48 }), "scroll");
});

test("ambiguous diagonal movement does not hijack scrolling", () => {
  assert.equal(classifyUniverseTouchGesture({ startX: 0, startY: 0, currentX: 20, currentY: 18 }), "scroll");
});

test("small touch movement waits for a clear gesture", () => {
  assert.equal(classifyUniverseTouchGesture({ startX: 0, startY: 0, currentX: 5, currentY: 2 }), "pending");
});

test("invalid coordinates fail safely without starting an orbit", () => {
  assert.equal(classifyUniverseTouchGesture({ startX: 0, startY: 0, currentX: NaN, currentY: 10 }), "pending");
});
