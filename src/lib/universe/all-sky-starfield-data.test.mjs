import test from "node:test";
import assert from "node:assert/strict";
import { createAllSkyStarfieldData } from "./all-sky-starfield-data.mjs";

test("creates a full-sphere star catalog with bounded arrays", () => {
  const catalog = createAllSkyStarfieldData({ count: 120, radius: 60, seed: 7 });
  assert.equal(catalog.positions.length, 360);
  assert.equal(catalog.colors.length, 360);
  assert.equal(catalog.sizes.length, 120);
  for (let i = 0; i < 120; i += 1) {
    const x = catalog.positions[i * 3];
    const y = catalog.positions[i * 3 + 1];
    const z = catalog.positions[i * 3 + 2];
    const distance = Math.hypot(x, y, z);
    assert.ok(distance >= 59 && distance <= 61);
  }
});

test("is deterministic for the same seed and changes with a different seed", () => {
  const first = createAllSkyStarfieldData({ count: 24, seed: 19 });
  const second = createAllSkyStarfieldData({ count: 24, seed: 19 });
  const other = createAllSkyStarfieldData({ count: 24, seed: 20 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.notDeepEqual(first.positions, other.positions);
});

test("clamps invalid counts and radius safely", () => {
  const empty = createAllSkyStarfieldData({ count: -4 });
  assert.equal(empty.positions.length, 0);
  const bounded = createAllSkyStarfieldData({ count: 6000, radius: 900 });
  assert.equal(bounded.sizes.length, 5000);
  assert.ok(Math.hypot(bounded.positions[0], bounded.positions[1], bounded.positions[2]) <= 181);
});


test("covers all eight sky octants and latitude bands without a front-facing bias", () => {
  const count = 2048;
  const catalog = createAllSkyStarfieldData({ count, radius: 78, seed: 161803 });
  const octants = new Array(8).fill(0);
  const latitudeBands = new Array(8).fill(0);

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    const x = catalog.positions[offset];
    const y = catalog.positions[offset + 1];
    const z = catalog.positions[offset + 2];
    const octant = (x >= 0 ? 1 : 0) | (y >= 0 ? 2 : 0) | (z >= 0 ? 4 : 0);
    octants[octant] += 1;
    const latitudeBand = Math.min(7, Math.floor(((y / Math.hypot(x, y, z)) + 1) * 4));
    latitudeBands[latitudeBand] += 1;
  }

  for (const population of octants) assert.ok(population > count / 16);
  for (const population of latitudeBands) assert.ok(population > count / 16);
});
