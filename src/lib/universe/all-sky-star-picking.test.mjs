import test from "node:test";
import assert from "node:assert/strict";
import { ALL_SKY_STAR_MOTION, getAnimatedAllSkyStarPosition } from "./all-sky-star-picking.mjs";

const positions = new Float32Array([ALL_SKY_STAR_MOTION.outerRadius, 0, 0, 0, 0, -ALL_SKY_STAR_MOTION.outerRadius]);

test("reconstructs the first star on the outer shell at time zero", () => {
  const point = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 0 });
  assert.ok(point);
  const radius = Math.hypot(point.x, point.y, point.z);
  assert.ok(radius >= ALL_SKY_STAR_MOTION.innerRadius && radius < ALL_SKY_STAR_MOTION.outerRadius);
});

test("moves the star inward according to the shader travel phase", () => {
  const start = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 0 });
  const later = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 10 });
  assert.ok(Math.hypot(later.x, later.y, later.z) < Math.hypot(start.x, start.y, start.z));
});

test("wraps stars back to the outer shell after reaching the inner radius", () => {
  const point = getAnimatedAllSkyStarPosition({ positions, index: 0, time: 1000 });
  const radius = Math.hypot(point.x, point.y, point.z);
  assert.ok(radius >= ALL_SKY_STAR_MOTION.innerRadius && radius < ALL_SKY_STAR_MOTION.outerRadius);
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

test("keeps reconstructed points on the catalog star direction across time", () => {
  for (const index of [0, 1]) {
    for (const time of [0, 2.5, 17, 99]) {
      const point = getAnimatedAllSkyStarPosition({ positions, index, time });
      const source = [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
      const radius = Math.hypot(point.x, point.y, point.z);
      const sourceRadius = Math.hypot(...source);
      const alignment = (point.x * source[0] + point.y * source[1] + point.z * source[2]) / (radius * sourceRadius);
      assert.ok(alignment > 0.999999999);
      assert.ok(radius >= ALL_SKY_STAR_MOTION.innerRadius && radius <= ALL_SKY_STAR_MOTION.outerRadius);
    }
  }
});

test("repeats the same radial position after one complete shader travel cycle", () => {
  const index = 0;
  const [x, y, z] = positions.slice(0, 3);
  const phase = x * ALL_SKY_STAR_MOTION.phaseX + y * ALL_SKY_STAR_MOTION.phaseY + z * ALL_SKY_STAR_MOTION.phaseZ;
  const fract = (value) => value - Math.floor(value);
  const speed = ALL_SKY_STAR_MOTION.speedBase + fract(Math.abs(phase) * ALL_SKY_STAR_MOTION.speedPhaseScale) * ALL_SKY_STAR_MOTION.speedRange;
  const cycleSeconds = ALL_SKY_STAR_MOTION.travelPeriod / speed;
  const first = getAnimatedAllSkyStarPosition({ positions, index, time: 2 });
  const repeated = getAnimatedAllSkyStarPosition({ positions, index, time: 2 + cycleSeconds });
  assert.ok(Math.abs(first.x - repeated.x) < 1e-8);
  assert.ok(Math.abs(first.y - repeated.y) < 1e-8);
  assert.ok(Math.abs(first.z - repeated.z) < 1e-8);
});

test("shader motion constants remain centralized for CPU picking and GPU animation", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../../components/aahana-universe-environment.jsx", import.meta.url), "utf8");
  assert.match(source, /import \{ ALL_SKY_STAR_MOTION, getAnimatedAllSkyStarPosition \}/);
  for (const key of Object.keys(ALL_SKY_STAR_MOTION)) {
    assert.ok(source.includes(`ALL_SKY_STAR_MOTION.${key}`), `shader must use shared ${key}`);
  }
});
