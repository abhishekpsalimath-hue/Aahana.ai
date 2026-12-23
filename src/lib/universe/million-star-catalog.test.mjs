import test from "node:test";
import assert from "node:assert/strict";
import {
  createUniverseStarCatalogChunk,
  UNIVERSE_STAR_CATALOG_LIMIT,
  UNIVERSE_STAR_CATALOG_MAX_CHUNK,
} from "./million-star-catalog.mjs";

test("supports a one-million-star virtual catalog in bounded chunks", () => {
  const chunk = createUniverseStarCatalogChunk({ start: 0, count: 100_000, totalCount: 1_000_000 });
  assert.equal(UNIVERSE_STAR_CATALOG_LIMIT, 1_000_000);
  assert.equal(UNIVERSE_STAR_CATALOG_MAX_CHUNK, 100_000);
  assert.equal(chunk.totalCount, 1_000_000);
  assert.equal(chunk.count, 100_000);
  assert.equal(chunk.positions.length, 300_000);
  assert.equal(chunk.colors.length, 300_000);
  assert.equal(chunk.sizes.length, 100_000);
  assert.equal(chunk.opacities.length, 100_000);
});

test("is deterministic and independent of chunk boundaries", () => {
  const whole = createUniverseStarCatalogChunk({ start: 0, count: 100, totalCount: 100, seed: 77 });
  const first = createUniverseStarCatalogChunk({ start: 0, count: 40, totalCount: 100, seed: 77 });
  const second = createUniverseStarCatalogChunk({ start: 40, count: 60, totalCount: 100, seed: 77 });
  assert.deepEqual(whole.positions.slice(0, 120), first.positions);
  assert.deepEqual(whole.positions.slice(120), second.positions);
  assert.deepEqual(whole.colors.slice(0, 120), first.colors);
  assert.deepEqual(whole.colors.slice(120), second.colors);
  assert.deepEqual(whole.sizes.slice(0, 40), first.sizes);
  assert.deepEqual(whole.sizes.slice(40), second.sizes);
  assert.deepEqual(whole.opacities.slice(0, 40), first.opacities);
  assert.deepEqual(whole.opacities.slice(40), second.opacities);
});

test("repeated ranges produce identical finite GPU attributes", () => {
  const options = { start: 12_345, count: 512, totalCount: 1_000_000, radius: 92, seed: 20261222 };
  const first = createUniverseStarCatalogChunk(options);
  const second = createUniverseStarCatalogChunk(options);
  for (const field of ["positions", "colors", "sizes", "opacities"]) {
    assert.deepEqual(first[field], second[field]);
    for (const value of first[field]) assert.ok(Number.isFinite(value));
  }
});

test("keeps positions, colours, sizes and opacities inside GPU-safe ranges", () => {
  const radius = 90;
  const chunk = createUniverseStarCatalogChunk({ count: 2_000, totalCount: 2_000, radius, seed: 12 });
  for (let index = 0; index < chunk.count; index += 1) {
    const offset = index * 3;
    const distance = Math.hypot(
      chunk.positions[offset],
      chunk.positions[offset + 1],
      chunk.positions[offset + 2],
    );
    assert.ok(distance >= radius * 0.72 - 0.001);
    assert.ok(distance <= radius + 0.001);
    for (let channel = 0; channel < 3; channel += 1) {
      assert.ok(chunk.colors[offset + channel] >= 0);
      assert.ok(chunk.colors[offset + channel] <= 1);
    }
    assert.ok(chunk.sizes[index] >= 0.35 && chunk.sizes[index] <= 2.45);
    assert.ok(chunk.opacities[index] >= 0.16 && chunk.opacities[index] <= 0.94);
  }
});

test("clamps unsafe ranges and returns empty chunks past the catalog end", () => {
  assert.equal(createUniverseStarCatalogChunk({ start: 1_000_000, count: 10 }).count, 0);
  assert.equal(createUniverseStarCatalogChunk({ start: -10, count: 10 }).start, 0);
  assert.equal(createUniverseStarCatalogChunk({ count: 900_000 }).count, 100_000);
  assert.equal(createUniverseStarCatalogChunk({ totalCount: 20, start: 15, count: 50 }).count, 5);
});

test("covers the full million-star catalog exactly once across ten bounded chunks", () => {
  const totalCount = 1_000_000;
  let nextExpectedStart = 0;
  let generatedCount = 0;
  for (let start = 0; start < totalCount; start += UNIVERSE_STAR_CATALOG_MAX_CHUNK) {
    const chunk = createUniverseStarCatalogChunk({
      start,
      count: UNIVERSE_STAR_CATALOG_MAX_CHUNK,
      totalCount,
      seed: 20261222,
    });
    assert.equal(chunk.start, nextExpectedStart);
    assert.equal(chunk.count, 100_000);
    assert.equal(chunk.totalCount, totalCount);
    nextExpectedStart += chunk.count;
    generatedCount += chunk.count;
  }
  assert.equal(nextExpectedStart, totalCount);
  assert.equal(generatedCount, totalCount);
});

test("preserves full-sky coverage while concentrating more stars near the galactic plane", () => {
  const chunk = createUniverseStarCatalogChunk({
    start: 0,
    count: 20_000,
    totalCount: 1_000_000,
    radius: 92,
    seed: 20261222,
  });
  let planeStars = 0;
  const octants = new Set();
  let northernCap = 0;
  let southernCap = 0;

  for (let index = 0; index < chunk.count; index += 1) {
    const offset = index * 3;
    const x = chunk.positions[offset];
    const y = chunk.positions[offset + 1];
    const z = chunk.positions[offset + 2];
    const latitude = Math.asin(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z))));
    if (Math.abs(latitude) < 0.2) planeStars += 1;
    if (latitude > 1.0) northernCap += 1;
    if (latitude < -1.0) southernCap += 1;
    octants.add((x >= 0 ? "x+" : "x-") + (y >= 0 ? "y+" : "y-") + (z >= 0 ? "z+" : "z-"));
  }

  assert.ok(planeStars / chunk.count > 0.22, "galactic plane should be visibly denser than an isotropic sky");
  assert.ok(northernCap > 0 && southernCap > 0, "catalog should retain both polar caps");
  assert.equal(octants.size, 8, "catalog should cover all eight sky octants");
});



test("stratified compact samples span the virtual catalog with full-sky coverage", () => {
  const totalCount = 1_000_000;
  const sampleCount = 80_000;
  const chunk = createUniverseStarCatalogChunk({
    start: 0, count: sampleCount, totalCount, sampleCount,
    radius: 92, seed: 20261222,
  });
  assert.equal(chunk.count, sampleCount);
  assert.equal(chunk.sampleCount, sampleCount);
  let planeStars = 0;
  let north = 0;
  let south = 0;
  const octants = new Set();
  for (let index = 0; index < chunk.count; index += 1) {
    const offset = index * 3;
    const x = chunk.positions[offset], y = chunk.positions[offset + 1], z = chunk.positions[offset + 2];
    const latitude = Math.asin(y / Math.hypot(x, y, z));
    if (Math.abs(latitude) < 0.2) planeStars += 1;
    if (latitude > 1) north += 1;
    if (latitude < -1) south += 1;
    octants.add((x >= 0 ? "x+" : "x-") + (y >= 0 ? "y+" : "y-") + (z >= 0 ? "z+" : "z-"));
  }
  const lastCatalogIndex = Math.floor((sampleCount - 1) * totalCount / sampleCount);
  assert.ok(lastCatalogIndex > 990_000 && lastCatalogIndex < totalCount);
  assert.ok(planeStars / chunk.count > 0.22);
  assert.ok(north > 0 && south > 0);
  assert.equal(octants.size, 8);
});

test("samples the medium compact tier across the complete virtual catalog", () => {
  const totalCount = 1_000_000, sampleCount = 180_000;
  let generated = 0, lastCatalogIndex = -1;
  for (let outputStart = 0; outputStart < sampleCount; outputStart += 100_000) {
    const chunk = createUniverseStarCatalogChunk({
      start: outputStart, count: Math.min(100_000, sampleCount - outputStart),
      totalCount, sampleCount, seed: 20261222,
    });
    generated += chunk.count;
    lastCatalogIndex = Math.floor((outputStart + chunk.count - 1) * totalCount / sampleCount);
  }
  assert.equal(generated, sampleCount);
  assert.ok(lastCatalogIndex > 990_000 && lastCatalogIndex < totalCount);
});


test("proportional samples remain deterministic across output chunk boundaries", () => {
  const options = { totalCount: 1_000_000, sampleCount: 180_000, seed: 20261222 };
  const whole = createUniverseStarCatalogChunk({ ...options, start: 0, count: 100 });
  const first = createUniverseStarCatalogChunk({ ...options, start: 0, count: 40 });
  const second = createUniverseStarCatalogChunk({ ...options, start: 40, count: 60 });
  assert.deepEqual(whole.positions.slice(0, 120), first.positions);
  assert.deepEqual(whole.positions.slice(120), second.positions);
  assert.deepEqual(whole.colors.slice(0, 120), first.colors);
  assert.deepEqual(whole.colors.slice(120), second.colors);
  assert.deepEqual(whole.sizes.slice(0, 40), first.sizes);
  assert.deepEqual(whole.sizes.slice(40), second.sizes);
  assert.deepEqual(whole.opacities.slice(0, 40), first.opacities);
  assert.deepEqual(whole.opacities.slice(40), second.opacities);
});
