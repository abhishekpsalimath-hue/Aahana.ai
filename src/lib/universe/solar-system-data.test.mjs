import test from "node:test";
import assert from "node:assert/strict";
import {
  SOLAR_SYSTEM_EPOCH_JD,
  SOLAR_SYSTEM_PLANETS,
  SOLAR_SYSTEM_VALIDITY,
  getSolarSystemPlanetElements,
  getSolarSystemPlanetPosition,
} from "./solar-system-data.mjs";

test("catalogue contains exactly the eight IAU-recognized planets in solar order", () => {
  assert.deepEqual(SOLAR_SYSTEM_PLANETS.map(({ name }) => name), [
    "Mercury","Venus","Earth","Mars","Jupiter","Saturn","Uranus","Neptune",
  ]);
});

test("J2000 reference elements match the JPL fitted element table", () => {
  const mercury = getSolarSystemPlanetElements("Mercury", SOLAR_SYSTEM_EPOCH_JD);
  assert.ok(Math.abs(mercury.semiMajorAxis - 0.38709927) < 1e-10);
  assert.ok(Math.abs(mercury.eccentricity - 0.20563593) < 1e-10);
  const jupiter = getSolarSystemPlanetElements("Jupiter", SOLAR_SYSTEM_EPOCH_JD);
  assert.ok(Math.abs(jupiter.semiMajorAxis - 5.202887) < 1e-9);
  const neptune = getSolarSystemPlanetElements("Neptune", SOLAR_SYSTEM_EPOCH_JD);
  assert.ok(Math.abs(neptune.semiMajorAxis - 30.06992276) < 1e-8);
  assert.ok(mercury.meanMotionRadiansPerDay > 0);
});

test("physical radii and rotation/orbit periods are preserved in kilometres and days", () => {
  const earth = SOLAR_SYSTEM_PLANETS.find(({ name }) => name === "Earth");
  const jupiter = SOLAR_SYSTEM_PLANETS.find(({ name }) => name === "Jupiter");
  const venus = SOLAR_SYSTEM_PLANETS.find(({ name }) => name === "Venus");
  assert.equal(earth.meanRadiusKm, 6371.0084);
  assert.equal(jupiter.equatorialRadiusKm, 71492);
  assert.equal(venus.rotationPeriodDays, -243.018, "retrograde rotation is represented by a negative period");
  assert.equal(venus.axialTiltDeg, 177.36);
  assert.equal(earth.axialTiltDeg, 23.44);
  assert.equal(earth.positionReference, "Earth-Moon barycentre approximation");
});

test("all planets produce finite heliocentric positions in astronomical units", () => {
  for (const { name, semiMajorAxisAu, eccentricity } of SOLAR_SYSTEM_PLANETS) {
    const position = getSolarSystemPlanetPosition(name, SOLAR_SYSTEM_EPOCH_JD);
    assert.ok([position.x,position.y,position.z].every(Number.isFinite), name);
    const radius = Math.hypot(position.x,position.y,position.z);
    assert.ok(radius >= semiMajorAxisAu*(1-eccentricity)-1e-6, name);
    assert.ok(radius <= semiMajorAxisAu*(1+eccentricity)+1e-6, name);
  }
});

test("planetary elements advance consistently at a later date", () => {
  const early = getSolarSystemPlanetPosition("Earth", SOLAR_SYSTEM_EPOCH_JD);
  const later = getSolarSystemPlanetPosition("Earth", SOLAR_SYSTEM_EPOCH_JD + 90);
  assert.ok(Math.hypot(early.x-later.x,early.y-later.y,early.z-later.z) > .1);
});

test("catalogue declares the valid fitted interval and rejects unknown names", () => {
  assert.deepEqual(SOLAR_SYSTEM_VALIDITY,{startYear:1800,endYear:2050});
  assert.throws(() => getSolarSystemPlanetElements("Pluto"), RangeError);
  assert.throws(() => getSolarSystemPlanetElements("Earth", Number.NaN), TypeError);
  assert.doesNotThrow(() => getSolarSystemPlanetElements("Earth", 2378496.5));
  assert.doesNotThrow(() => getSolarSystemPlanetElements("Earth", 2469807.5));
  assert.throws(() => getSolarSystemPlanetElements("Earth", 2378496.49), RangeError);
  assert.throws(() => getSolarSystemPlanetElements("Earth", 2470172.5), RangeError);
});

test("one sidereal orbital period returns a planet to its starting position", () => {
  for (const planet of SOLAR_SYSTEM_PLANETS) {
    const start = getSolarSystemPlanetPosition(planet.name, SOLAR_SYSTEM_EPOCH_JD);
    const elements = getSolarSystemPlanetElements(planet.name, SOLAR_SYSTEM_EPOCH_JD);
    const fittedPeriodDays = (2*Math.PI)/elements.meanMotionRadiansPerDay;
    const afterOneOrbit = getSolarSystemPlanetPosition(planet.name, SOLAR_SYSTEM_EPOCH_JD, fittedPeriodDays);
    assert.ok(Math.hypot(start.x-afterOneOrbit.x,start.y-afterOneOrbit.y,start.z-afterOneOrbit.z) < 1e-7, planet.name);
  }
});

test("JPL Table 1 fit is not contaminated by Table 2a long-period correction terms", () => {
  // Table 1's fitted mean anomaly at J2000 is L - longitude of perihelion.
  const jupiter = getSolarSystemPlanetElements("Jupiter", SOLAR_SYSTEM_EPOCH_JD);
  const expected = ((34.39644051 - 14.72847983) * Math.PI / 180);
  assert.ok(Math.abs(jupiter.meanAnomaly - expected) < 1e-10);
});
