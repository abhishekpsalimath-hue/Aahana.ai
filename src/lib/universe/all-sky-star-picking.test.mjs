import test from "node:test";
import assert from "node:assert/strict";
import { findNearestAnimatedAllSkyStar } from "./all-sky-star-picking.mjs";

test("finds the animated catalog star aligned with the camera ray", () => {
  const positions = new Float32Array([0, 0, -78, 12, 0, -77]);
  const hit = findNearestAnimatedAllSkyStar({
    positions, elapsed: 0, origin: [0, 0, 0], direction: [0, 0, -1],
    viewportHeight: 800, fovRadians: Math.PI / 4,
  });
  assert.equal(hit?.index, 0);
  assert.ok(hit.position[2] < 0);
  assert.ok(hit.rayDistance > 0);
});

test("uses the same inward approach and recycle cycle as the star shader", () => {
  const positions = new Float32Array([0, 0, -78]);
  const early = findNearestAnimatedAllSkyStar({ positions, elapsed: 0, direction: [0, 0, -1] });
  const later = findNearestAnimatedAllSkyStar({ positions, elapsed: 20, direction: [0, 0, -1] });
  assert.ok(early);
  assert.ok(later);
  assert.notEqual(early.position[2], later.position[2]);
});

test("does not select stars behind the ray origin or outside the pixel hit radius", () => {
  const behind = findNearestAnimatedAllSkyStar({
    positions: new Float32Array([0, 0, 78]), direction: [0, 0, -1],
  });
  const offAxis = findNearestAnimatedAllSkyStar({
    positions: new Float32Array([40, 0, -66]), direction: [0, 0, -1],
    viewportHeight: 1000, pixelRadius: 2,
  });
  assert.equal(behind, null);
  assert.equal(offAxis, null);
});

test("rejects malformed catalogs and invalid camera parameters safely", () => {
  assert.equal(findNearestAnimatedAllSkyStar({ positions: new Float32Array([1, 2]) }), null);
  assert.equal(findNearestAnimatedAllSkyStar({ positions: new Float32Array([0, 0, -78]), viewportHeight: 0 }), null);
  assert.equal(findNearestAnimatedAllSkyStar({ positions: new Float32Array([0, 0, -78]), direction: [0, 0, 0] }), null);
});
