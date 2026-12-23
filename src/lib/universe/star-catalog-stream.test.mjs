import test from "node:test";
import assert from "node:assert/strict";
import {
  createStarCatalogTile,
  getStarCatalogRenderBudget,
  UNIVERSE_STAR_CATALOG_SIZE,
  UNIVERSE_STAR_TILE_MAX,
} from "./star-catalog-stream.mjs";

test("exposes one million stable addressable star indices without materializing them", () => {
  const first = createStarCatalogTile({ startIndex: 0, count: 64 });
  const second = createStarCatalogTile({ startIndex: 64, count: 64 });
  assert.equal(UNIVERSE_STAR_CATALOG_SIZE, 1_000_000);
  assert.equal(first.totalStars, 1_000_000);
  assert.equal(first.startIndex, 0);
  assert.equal(first.endIndex, 64);
  assert.equal(second.startIndex, 64);
  assert.equal(second.endIndex, 128);
  assert.notDeepEqual(first.positions, second.positions);
});

test("catalogue windows are deterministic and seed-sensitive", () => {
  const first = createStarCatalogTile({ startIndex: 120_000, count: 128, seed: 17 });
  const repeated = createStarCatalogTile({ startIndex: 120_000, count: 128, seed: 17 });
  const changed = createStarCatalogTile({ startIndex: 120_000, count: 128, seed: 18 });
  assert.deepEqual(first.positions, repeated.positions);
  assert.deepEqual(first.colors, repeated.colors);
  assert.deepEqual(first.sizes, repeated.sizes);
  assert.notDeepEqual(first.positions, changed.positions);
});

test("adjacent windows are contiguous and do not duplicate global indices", () => {
  const a = createStarCatalogTile({ startIndex: 5_000, count: 250 });
  const b = createStarCatalogTile({ startIndex: 5_250, count: 250 });
  assert.equal(a.endIndex, b.startIndex);
  assert.equal(a.positions.length / 3, 250);
  assert.equal(b.positions.length / 3, 250);
});

test("every materialized star lies on the bounded all-sky shell", () => {
  const tile = createStarCatalogTile({ startIndex: 0, count: 2_000, radius: 78 });
  for (let i = 0; i < tile.sizes.length; i += 1) {
    const x = tile.positions[i * 3];
    const y = tile.positions[i * 3 + 1];
    const z = tile.positions[i * 3 + 2];
    const distance = Math.hypot(x, y, z);
    assert.ok(distance >= 77.3 && distance <= 78.7);
  }
});

test("tile and render budgets are bounded for desktop and compact devices", () => {
  const bounded = createStarCatalogTile({ count: UNIVERSE_STAR_TILE_MAX + 1 });
  assert.equal(bounded.sizes.length, UNIVERSE_STAR_TILE_MAX);
  assert.equal(createStarCatalogTile({ startIndex: 1_000_000, count: 5 }).sizes.length, 0);
  assert.equal(getStarCatalogRenderBudget({ compact: true, lowPower: true }), 1_200);
  assert.equal(getStarCatalogRenderBudget({ compact: true }), 2_400);
  assert.equal(getStarCatalogRenderBudget({}), 6_000);
  assert.ok(getStarCatalogRenderBudget({ zoom: 4 }) <= 12_000);
});
