import test from "node:test";
import assert from "node:assert/strict";
import { getOrbitingSatellitePosition } from "./satellite-orbit.mjs";

const parent = { x: 13.2, y: 6.1, z: -44.5 };
const orbit = { parent, radius: Math.hypot(1.3, .7), height: .4, phase: Math.atan2(-.7, 1.3), meanMotion: .21 };

test("satellite remains at the configured orbital radius while its parent is stationary", () => {
  for (const elapsed of [0, 1, 4.5, 17, 90]) {
    const point = getOrbitingSatellitePosition({ ...orbit, elapsed });
    assert.ok(Math.abs(Math.hypot(point.x - parent.x, point.z - parent.z) - orbit.radius) < 1e-10);
    assert.equal(point.y, parent.y + orbit.height);
  }
});

test("satellite follows parent translation without changing its relative orbit", () => {
  const first = getOrbitingSatellitePosition({ ...orbit, elapsed: 12 });
  const movedParent = { x: parent.x + 4, y: parent.y - 2, z: parent.z + 7 };
  const moved = getOrbitingSatellitePosition({ ...orbit, parent: movedParent, elapsed: 12 });
  assert.ok(Math.abs((moved.x - first.x) - 4) < 1e-10);
  assert.ok(Math.abs((moved.y - first.y) + 2) < 1e-10);
  assert.ok(Math.abs((moved.z - first.z) - 7) < 1e-10);
});

test("satellite advances along its orbit over time", () => {
  const first = getOrbitingSatellitePosition({ ...orbit, elapsed: 0 });
  const later = getOrbitingSatellitePosition({ ...orbit, elapsed: 5 });
  assert.notDeepEqual(later, first);
});

test("invalid satellite orbit inputs are rejected", () => {
  assert.throws(() => getOrbitingSatellitePosition({ ...orbit, radius: -1 }), RangeError);
  assert.throws(() => getOrbitingSatellitePosition({ ...orbit, elapsed: Number.NaN }), TypeError);
});
