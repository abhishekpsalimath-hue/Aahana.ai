import test from "node:test";
import assert from "node:assert/strict";
import { getPlanetById, SOLAR_SYSTEM_PLANETS, SOLAR_SYSTEM_SOURCES } from "./solar-system-data.mjs";

test("contains the eight major planets in increasing heliocentric distance", () => {
  assert.deepEqual(SOLAR_SYSTEM_PLANETS.map(({ id }) => id), [
    "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune",
  ]);
  for (let index = 1; index < SOLAR_SYSTEM_PLANETS.length; index += 1) {
    assert.ok(SOLAR_SYSTEM_PLANETS[index].semiMajorAxisAu > SOLAR_SYSTEM_PLANETS[index - 1].semiMajorAxisAu);
  }
});

test("every planet has finite, physically bounded reference parameters", () => {
  for (const planet of SOLAR_SYSTEM_PLANETS) {
    assert.ok(planet.equatorialRadiusKm > 0);
    assert.ok(planet.semiMajorAxisAu > 0);
    assert.ok(planet.eccentricity >= 0 && planet.eccentricity < 1);
    assert.ok(planet.inclinationDeg >= 0 && planet.inclinationDeg <= 180);
    assert.ok(planet.orbitalPeriodDays > 0);
    assert.ok(Number.isFinite(planet.siderealRotationHours) && planet.siderealRotationHours !== 0);
    assert.ok(planet.axialTiltDeg >= 0 && planet.axialTiltDeg <= 180);
  }
});

test("sidereal rotation preserves retrograde signs for Venus and Uranus", () => {
  assert.ok(getPlanetById("venus").siderealRotationHours < 0);
  assert.ok(getPlanetById("uranus").siderealRotationHours < 0);
  assert.ok(getPlanetById("earth").siderealRotationHours > 0);
});

test("ring flags match the four giant planets", () => {
  assert.deepEqual(SOLAR_SYSTEM_PLANETS.filter(({ hasRings }) => hasRings).map(({ id }) => id),
    ["jupiter", "saturn", "uranus", "neptune"]);
});

test("reference provenance is explicit and HTTPS", () => {
  for (const url of Object.values(SOLAR_SYSTEM_SOURCES)) assert.ok(url.startsWith("https://"));
});

test("unknown planet IDs return null", () => {
  assert.equal(getPlanetById("vulcan"), null);
});
