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
