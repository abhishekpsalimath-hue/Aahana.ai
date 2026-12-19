import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./aahana-universe-environment.jsx", import.meta.url), "utf8");

test("planet surface shader has strictly increasing style thresholds", () => {
  const thresholds = [...source.matchAll(/else if\\(uSurfaceStyle<([0-9.]+)\\)\\{/g)]
    .map((match) => Number(match[1]));
  assert.deepEqual(thresholds, [0.5, 1.5, 2.5, 3.5, 4.5, 6.5, 7.5, 8.5]);
});

test("style 7 gas giant reaches the atmospheric band shader after the lunar branch", () => {
  assert.match(source, /else if\\(uSurfaceStyle<7\\.5\\)\\{\\s*\\/\\/ Airless rocky moon/);
  assert.match(source, /else if\\(uSurfaceStyle<8\\.5\\)\\{\\s*float cloud=planetFbm/);
});
