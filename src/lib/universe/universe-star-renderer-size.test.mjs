import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scene = await readFile(new URL("../../components/universe-scene.jsx", import.meta.url), "utf8");

test("Universe scene initializes a per-point size attribute before catalogue completion", () => {
  assert.match(scene, /setAttribute\("starSize", new THREE\.Float32BufferAttribute\(new Float32Array\(starCount\)\.fill\(1\), 1\)\)/);
});

test("Universe scene consumes generated catalogue sizes instead of leaving the buffer unused", () => {
  assert.match(scene, /setAttribute\("starSize", new THREE\.BufferAttribute\(catalog\.sizes, 1\)\)/);
});

test("PointsMaterial vertex shader multiplies each point by its catalogue size", () => {
  assert.match(scene, /attribute float starSize;/);
  assert.match(scene, /gl_PointSize = size \* starSize;/);
  assert.match(scene, /onBeforeCompile = \(shader\)/);
});
