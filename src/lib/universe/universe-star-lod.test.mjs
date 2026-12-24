import test from "node:test";
import assert from "node:assert/strict";
import { getUniverseStarRenderCount } from "./universe-star-lod.mjs";

test("desktop uses the full one-million-star catalogue", () => {
  assert.equal(getUniverseStarRenderCount(), 1_000_000);
});

test("capable compact devices use a bounded 160k-star LOD", () => {
  assert.equal(getUniverseStarRenderCount({ compact: true }), 160_000);
});

test("low-power devices use a bounded 32k-star LOD", () => {
  assert.equal(getUniverseStarRenderCount({ lowPower: true, compact: true }), 32_000);
});

test("LOD never requests more stars than the available catalogue", () => {
  assert.equal(getUniverseStarRenderCount({ target: 12_000, compact: true }), 12_000);
});
