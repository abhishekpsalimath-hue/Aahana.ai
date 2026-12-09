import test from "node:test";
import assert from "node:assert/strict";
import { WATER_MOLECULE_ATOMS } from "./water-molecule-geometry.mjs";

function distance(a, b) {
  return Math.hypot(...a.map((value, index) => value - b[index]));
}

function angleDegrees(origin, first, second) {
  const a = first.map((value, index) => value - origin[index]);
  const b = second.map((value, index) => value - origin[index]);
  const dot = a.reduce((sum, value, index) => sum + value * b[index], 0);
  return Math.acos(dot / (distance(a, [0, 0, 0]) * distance(b, [0, 0, 0]))) * 180 / Math.PI;
}

test("water model coordinates preserve the documented bond length and 104.5 degree angle", () => {
  const [oxygen, hydrogenA, hydrogenB] = WATER_MOLECULE_ATOMS.map((atom) => atom.position);
  assert.ok(Math.abs(distance(oxygen, hydrogenA) - 0.9572) < 1e-9);
  assert.ok(Math.abs(distance(oxygen, hydrogenB) - 0.9572) < 1e-9);
  assert.ok(Math.abs(angleDegrees(oxygen, hydrogenA, hydrogenB) - 104.5) < 1e-9);
});
