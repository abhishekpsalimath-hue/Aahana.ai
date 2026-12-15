import test from "node:test";
import assert from "node:assert/strict";
import { classifyUniverseTouchGesture, shouldSelectUniverseTouchTarget } from "./touch-orbit-gesture.mjs";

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

test("a stationary touch on a selectable celestial object selects on release", () => {
  assert.equal(shouldSelectUniverseTouchTarget({ gesture: "pending", hasHit: true }), true);
});

test("a horizontal swipe on a selectable object orbits instead of selecting", () => {
  assert.equal(shouldSelectUniverseTouchTarget({ gesture: "orbit", hasHit: true }), false);
});

test("a vertical swipe on a selectable object scrolls instead of selecting", () => {
  assert.equal(shouldSelectUniverseTouchTarget({ gesture: "scroll", hasHit: true }), false);
});

test("a cancelled touch never selects a celestial object", () => {
  assert.equal(shouldSelectUniverseTouchTarget({ gesture: "pending", pointerCancelled: true, hasHit: true }), false);
});

test("a stationary touch on empty space does not select", () => {
  assert.equal(shouldSelectUniverseTouchTarget({ gesture: "pending", hasHit: false }), false);
});
