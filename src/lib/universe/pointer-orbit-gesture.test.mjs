import test from "node:test";
import assert from "node:assert/strict";
import { isUniversePointerDrag } from "./pointer-orbit-gesture.mjs";

test("a clear pointer movement becomes an orbit drag", () => {
  assert.equal(isUniversePointerDrag({ startX: 10, startY: 10, currentX: 18, currentY: 12 }), true);
});

test("a small pointer movement remains a selectable click", () => {
  assert.equal(isUniversePointerDrag({ startX: 10, startY: 10, currentX: 12, currentY: 11 }), false);
});

test("invalid pointer coordinates never start a drag", () => {
  assert.equal(isUniversePointerDrag({ startX: 10, startY: 10, currentX: NaN, currentY: 30 }), false);
});
