import test from "node:test";
import assert from "node:assert/strict";
import { getKeplerianPosition } from "./orbital-mechanics.mjs";

const closeTo = (actual, expected, tolerance = 1e-8) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} to be within ${tolerance} of ${expected}`);
};

test("circular orbit stays at the requested radius", () => {
  for (const meanAnomaly of [0, .3, 1.7, Math.PI, 5.8]) {
    const p = getKeplerianPosition({ semiMajorAxis: 4, meanAnomaly });
    closeTo(Math.hypot(p.x, p.y, p.z), 4);
  }
});

test("elliptical orbit reaches periapsis and apoapsis", () => {
  const periapsis = getKeplerianPosition({ semiMajorAxis: 5, eccentricity: .4, meanAnomaly: 0 });
  const apoapsis = getKeplerianPosition({ semiMajorAxis: 5, eccentricity: .4, meanAnomaly: Math.PI });
  closeTo(Math.hypot(periapsis.x, periapsis.y, periapsis.z), 3);
  closeTo(Math.hypot(apoapsis.x, apoapsis.y, apoapsis.z), 7);
});

test("inclination rotates the orbit out of its reference plane", () => {
  const p = getKeplerianPosition({ semiMajorAxis: 3, inclination: Math.PI / 3, meanAnomaly: Math.PI / 2 });
  assert.ok(Math.abs(p.y) > 1);
});

test("ascending node and periapsis rotations preserve orbital radius", () => {
  const common = { semiMajorAxis: 7, eccentricity: .22, meanAnomaly: 2.1 };
  const reference = getKeplerianPosition(common);
  const rotated = getKeplerianPosition({
    ...common, inclination: .7, ascendingNode: 1.2, argumentOfPeriapsis: .45,
  });
  closeTo(Math.hypot(rotated.x, rotated.y, rotated.z), Math.hypot(reference.x, reference.y, reference.z), 1e-6);
});

test("near-parabolic eccentricity remains stable close to periapsis", () => {
  const position = getKeplerianPosition({
    semiMajorAxis: 1, eccentricity: .999999, meanAnomaly: 1e-9,
  });
  const radius = Math.hypot(position.x, position.y, position.z);
  assert.ok(Number.isFinite(radius));
  assert.ok(radius >= 1 - .999999 - 1e-12);
  assert.ok(radius < 1e-5);
});

test("high-eccentricity orbit remains bounded over a full revolution", () => {
  for (let index = 0; index <= 64; index += 1) {
    const position = getKeplerianPosition({
      semiMajorAxis: 3, eccentricity: .97, meanAnomaly: (index / 64) * Math.PI * 2,
    });
    const radius = Math.hypot(position.x, position.y, position.z);
    assert.ok(Number.isFinite(radius));
    assert.ok(radius >= 3 * (1 - .97) - 1e-8);
    assert.ok(radius <= 3 * (1 + .97) + 1e-8);
  }
});

test("mean anomaly wraps without changing the resulting position", () => {
  const a = getKeplerianPosition({ semiMajorAxis: 2, eccentricity: .6, meanAnomaly: .7 });
  const b = getKeplerianPosition({ semiMajorAxis: 2, eccentricity: .6, meanAnomaly: .7 + Math.PI * 8 });
  closeTo(a.x, b.x);
  closeTo(a.y, b.y);
  closeTo(a.z, b.z);
});

test("rejects invalid orbital parameters", () => {
  assert.throws(() => getKeplerianPosition({ semiMajorAxis: 0 }), RangeError);
  assert.throws(() => getKeplerianPosition({ semiMajorAxis: 2, eccentricity: 1 }), RangeError);
  assert.throws(() => getKeplerianPosition({ semiMajorAxis: 2, inclination: Number.NaN }), TypeError);
});
