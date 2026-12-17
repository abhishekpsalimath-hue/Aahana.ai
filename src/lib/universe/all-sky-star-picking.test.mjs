import test from "node:test";
import assert from "node:assert/strict";
import { getAnimatedAllSkyStarPosition } from "./all-sky-star-picking.mjs";

const positions = new Float32Array([78, 0, 0, 0, 0, -78]);

test("reconstructs the first star on the outer shell at time zero", () => {
  const point = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 0 });
  assert.ok(point);
  assert.ok(Math.abs(Math.hypot(point.x, point.y, point.z) - 78) < 1e-6);
});

test("moves the star inward according to the shader travel phase", () => {
  const start = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 0 });
  const later = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 10 });
  assert.ok(Math.hypot(later.x, later.y, later.z) < Math.hypot(start.x, start.y, start.z));
});

test("wraps stars back to the outer shell after reaching the inner radius", () => {
  const point = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 1000 });
  const radius = Math.hypot(point.x, point.y, point.z);
  assert.ok(radius >= 12 && radius < 78);
});

test("rejects invalid indices and malformed positions", () => {
  assert.equal(getAnimatedAllSkyStarPosition({ positions, index: -1, time: 0 }), null);
  assert.equal(getAnimatedAllSkyStarPosition({ positions, index: 9, time: 0 }), null);
  assert.equal(getAnimatedAllSkyStarPosition({ positions: [0, 0, 0], index: 0, time: 0 }), null);
  assert.equal(getAnimatedAllSkyStarPosition({ positions, index: 0, time: NaN }), null);
});

test("supports custom shell bounds", () => {
  const point = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 0, innerRadius: 5, outerRadius: 40 });
  assert.ok(Math.abs(Math.hypot(point.x, point.y, point.z) - 40) < 1e-6);
});
