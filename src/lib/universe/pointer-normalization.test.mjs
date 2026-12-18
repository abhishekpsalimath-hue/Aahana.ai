import test from "node:test";
import assert from "node:assert/strict";
import { getUniversePointerNdc } from "./pointer-normalization.mjs";

const rect = { left: 100, top: 50, width: 400, height: 200 };

test("maps the canvas center to the normalized origin", () => {
  assert.deepEqual(getUniversePointerNdc(300, 150, rect), { x: 0, y: 0 });
});

test("maps all canvas edges to normalized device-coordinate boundaries", () => {
  assert.deepEqual(getUniversePointerNdc(100, 50, rect), { x: -1, y: 1 });
  assert.deepEqual(getUniversePointerNdc(500, 250, rect), { x: 1, y: -1 });
});

test("accepts points on the edge but rejects releases outside the canvas", () => {
  assert.ok(getUniversePointerNdc(100, 150, rect));
  assert.equal(getUniversePointerNdc(99.99, 150, rect), null);
  assert.equal(getUniversePointerNdc(300, 250.01, rect), null);
});

test("rejects zero-sized, missing, or non-finite geometry", () => {
  assert.equal(getUniversePointerNdc(100, 50, { ...rect, width: 0 }), null);
  assert.equal(getUniversePointerNdc(100, 50, { ...rect, height: -1 }), null);
  assert.equal(getUniversePointerNdc(NaN, 50, rect), null);
  assert.equal(getUniversePointerNdc(100, 50, null), null);
});
