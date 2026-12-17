import test from "node:test";
import assert from "node:assert/strict";
import { ALL_SKY_STAR_MOTION, getAnimatedAllSkyStarPosition } from "./all-sky-star-picking.mjs";

const positions = new Float32Array([ALL_SKY_STAR_MOTION.outerRadius, 0, 0, 0, 0, -ALL_SKY_STAR_MOTION.outerRadius]);

test("reconstructs the first star on the outer shell at time zero", () => {
  const point = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 0 });
  assert.ok(point);
  const radius = Math.hypot(point.x, point.y, point.z);
  assert.ok(radius >= 12 && radius < 78);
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

test("returns stable coordinates for the same star and shader time", () => {
  const first = getAnimatedAllSkyStarPosition({ positions, index: 1, time: 14.25 });
  const second = getAnimatedAllSkyStarPosition({ positions, index: 1, time: 14.25 });
  assert.deepEqual(first, second);
});


test("shader motion constants remain centralized for CPU picking and GPU animation", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../../components/aahana-universe-environment.jsx", import.meta.url), "utf8");
  assert.ok(source.includes('import { ALL_SKY_STAR_MOTION, getAnimatedAllSkyStarPosition }'));
  for (const key of Object.keys(ALL_SKY_STAR_MOTION)) {
    assert.ok(source.includes(`ALL_SKY_STAR_MOTION.${key}`), `shader must use shared ${key}`);
  }
});
