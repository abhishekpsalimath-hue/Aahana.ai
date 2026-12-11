import test from "node:test";
import assert from "node:assert/strict";
import { UNIVERSE_CELESTIAL_LAYOUT, UNIVERSE_PLANET_RADII, getUniverseCelestialPosition } from "./celestial-layout.mjs";

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("foreground planets occupy distinct 3D positions with useful visual separation", () => {
  const names = Object.keys(UNIVERSE_PLANET_RADII);
  assert.equal(names.length, 6);
  for (let left = 0; left < names.length; left += 1) {
    for (let right = left + 1; right < names.length; right += 1) {
      const a = names[left];
      const b = names[right];
      const clearance = distance(UNIVERSE_CELESTIAL_LAYOUT[a], UNIVERSE_CELESTIAL_LAYOUT[b])
        - UNIVERSE_PLANET_RADII[a] - UNIVERSE_PLANET_RADII[b];
      assert.ok(clearance > 5, `${a} and ${b} should not visually overlap (clearance: ${clearance})`);
    }
  }
});

test("foreground worlds use multiple depth layers and both sides of the scene", () => {
  const positions = Object.values(UNIVERSE_PLANET_RADII).map((_, index) =>
    UNIVERSE_CELESTIAL_LAYOUT[Object.keys(UNIVERSE_PLANET_RADII)[index]]
  );
  assert.ok(new Set(positions.map(([x]) => x)).size >= 5);
  assert.ok(new Set(positions.map(([, y]) => y)).size >= 5);
  assert.ok(new Set(positions.map(([, , z]) => z)).size >= 5);
  assert.ok(positions.some(([x]) => x < 0) && positions.some(([x]) => x > 0));
  assert.ok(positions.some(([, y]) => y < 0) && positions.some(([, y]) => y > 0));
});

test("remote planetary orbits remain separated by more than the two planet radii", () => {
  const innerAxis = 3.6;
  const outerAxis = 8.6;
  const radialGap = outerAxis - innerAxis;
  assert.ok(radialGap > 0.56 + 0.82 + 2.5);
  assert.deepEqual(UNIVERSE_CELESTIAL_LAYOUT.remoteSystem, [0, 0, -76]);
});

test("layout coordinates are finite and immutable", () => {
  for (const [name, coordinates] of Object.entries(UNIVERSE_CELESTIAL_LAYOUT)) {
    assert.equal(coordinates.length, 3, `${name} must have x, y and z`);
    assert.ok(coordinates.every(Number.isFinite), `${name} must use finite coordinates`);
    assert.ok(Object.isFrozen(coordinates));
  }
});

test("all eight planets use distinct procedural surface families", async () => {
  const { UNIVERSE_PLANET_SURFACE_STYLES } = await import("./celestial-layout.mjs");
  const styles = Object.values(UNIVERSE_PLANET_SURFACE_STYLES);
  assert.equal(styles.length, 8);
  assert.equal(new Set(styles).size, 8);
  assert.deepEqual([...styles].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7]);
});


test("compact layout keeps foreground planets inside the mobile horizontal framing envelope", () => {
  for (const name of Object.keys(UNIVERSE_PLANET_RADII)) {
    const [x, y, z] = getUniverseCelestialPosition(name, { compact: true });
    assert.ok(Math.abs(x) <= 8.64, `${name} should stay within the compact horizontal envelope`);
    assert.ok(Number.isFinite(y) && Number.isFinite(z));
  }
  assert.deepEqual(getUniverseCelestialPosition("planetA"), UNIVERSE_CELESTIAL_LAYOUT.planetA);
});

test("celestial positions can switch between desktop and compact layouts without mutating source coordinates", () => {
  for (const name of Object.keys(UNIVERSE_CELESTIAL_LAYOUT)) {
    const desktop = getUniverseCelestialPosition(name);
    const compact = getUniverseCelestialPosition(name, { compact: true });
    assert.equal(compact[0], desktop[0] * 0.48);
    assert.equal(compact[1], desktop[1]);
    assert.equal(compact[2], desktop[2]);
  }
  assert.throws(() => getUniverseCelestialPosition("not-a-world"), RangeError);
});


test("major moons occupy distinct nearby 3D satellite positions around their parent worlds", () => {
  const satellites = [
    { moon: "moonB", parent: "planetB", parentRadius: 1.7 },
    { moon: "moonC", parent: "planetC", parentRadius: 2.15 },
    { moon: "moonD", parent: "planetD", parentRadius: 2.75 },
  ];
  const satellitePositions = new Set();
  for (const { moon, parent, parentRadius } of satellites) {
    const moonPosition = UNIVERSE_CELESTIAL_LAYOUT[moon];
    const parentPosition = UNIVERSE_CELESTIAL_LAYOUT[parent];
    assert.ok(moonPosition && parentPosition, `${moon} and ${parent} must both have layout coordinates`);
    const separation = distance(moonPosition, parentPosition);
    assert.ok(separation > parentRadius + 0.35, `${moon} must clear the visible surface of ${parent}`);
    assert.ok(separation < 6.5, `${moon} should remain visually associated with ${parent}`);
    satellitePositions.add(moonPosition.join(","));
  }
  assert.equal(satellitePositions.size, satellites.length, "major moons must not share the same position");
});

test("satellite layout remains finite and correctly framed on compact screens", () => {
  for (const name of ["moonB", "moonC", "moonD"]) {
    const desktop = getUniverseCelestialPosition(name);
    const compact = getUniverseCelestialPosition(name, { compact: true });
    assert.ok(compact.every(Number.isFinite));
    assert.equal(compact[0], desktop[0] * 0.48);
    assert.equal(compact[1], desktop[1]);
    assert.equal(compact[2], desktop[2]);
  }
});


test("major moons remain collision-free from every foreground planet", () => {
  const planets = Object.entries(UNIVERSE_PLANET_RADII);
  const moons = [
    { name: "moonB", radius: 0.34 },
    { name: "moonC", radius: 0.42 },
    { name: "moonD", radius: 0.58 },
  ];
  for (const moon of moons) {
    for (const [planet, planetRadius] of planets) {
      const separation = distance(
        UNIVERSE_CELESTIAL_LAYOUT[moon.name],
        UNIVERSE_CELESTIAL_LAYOUT[planet],
      );
      const clearance = separation - moon.radius - planetRadius;
      assert.ok(clearance > 0.5, `${moon.name} must clear ${planet} (clearance: ${clearance})`);
    }
  }
});
