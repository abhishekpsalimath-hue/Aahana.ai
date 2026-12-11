/**
 * Source-backed reference values for the eight Solar System planets.
 *
 * These are physical/orbital reference values, not a render-scale prescription.
 * A visual scene must explicitly label any exaggerated radii/distances as not to scale.
 *
 * Sources:
 * - NASA GSFC NSSDC Planetary Fact Sheet (metric):
 *   https://nssdc.gsfc.nasa.gov/planetary/factsheet/
 * - NASA/JPL Solar System Dynamics, Planetary Physical Parameters:
 *   https://ssd.jpl.nasa.gov/planets/phys_par.html
 *
 * Orbital elements are rounded reference values. They are not a high-precision
 * ephemeris and should not be used for date-specific sky positions.
 */
export const SOLAR_SYSTEM_SOURCES = Object.freeze({
  nasaFactSheet: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/",
  jplPhysicalParameters: "https://ssd.jpl.nasa.gov/planets/phys_par.html",
});

export const SOLAR_SYSTEM_PLANETS = Object.freeze([
  Object.freeze({ id: "mercury", name: "Mercury", equatorialRadiusKm: 2440.53, semiMajorAxisAu: 0.3871, eccentricity: 0.206, inclinationDeg: 7.0, orbitalPeriodDays: 88.0, siderealRotationHours: 1407.6, axialTiltDeg: 0.034, hasRings: false }),
  Object.freeze({ id: "venus", name: "Venus", equatorialRadiusKm: 6051.8, semiMajorAxisAu: 0.7233, eccentricity: 0.007, inclinationDeg: 3.4, orbitalPeriodDays: 224.7, siderealRotationHours: -5832.5, axialTiltDeg: 177.4, hasRings: false }),
  Object.freeze({ id: "earth", name: "Earth", equatorialRadiusKm: 6378.1, semiMajorAxisAu: 1.0, eccentricity: 0.017, inclinationDeg: 0.0, orbitalPeriodDays: 365.2, siderealRotationHours: 23.9, axialTiltDeg: 23.4, hasRings: false }),
  Object.freeze({ id: "mars", name: "Mars", equatorialRadiusKm: 3396.2, semiMajorAxisAu: 1.5237, eccentricity: 0.094, inclinationDeg: 1.8, orbitalPeriodDays: 687.0, siderealRotationHours: 24.6, axialTiltDeg: 25.2, hasRings: false }),
  Object.freeze({ id: "jupiter", name: "Jupiter", equatorialRadiusKm: 69911, semiMajorAxisAu: 5.2028, eccentricity: 0.049, inclinationDeg: 1.3, orbitalPeriodDays: 4331, siderealRotationHours: 9.9, axialTiltDeg: 3.1, hasRings: true }),
  Object.freeze({ id: "saturn", name: "Saturn", equatorialRadiusKm: 58232, semiMajorAxisAu: 9.5388, eccentricity: 0.052, inclinationDeg: 2.5, orbitalPeriodDays: 10747, siderealRotationHours: 10.7, axialTiltDeg: 26.7, hasRings: true }),
  Object.freeze({ id: "uranus", name: "Uranus", equatorialRadiusKm: 25362, semiMajorAxisAu: 19.1914, eccentricity: 0.047, inclinationDeg: 0.8, orbitalPeriodDays: 30589, siderealRotationHours: -17.2, axialTiltDeg: 97.8, hasRings: true }),
  Object.freeze({ id: "neptune", name: "Neptune", equatorialRadiusKm: 24622, semiMajorAxisAu: 30.0611, eccentricity: 0.010, inclinationDeg: 1.8, orbitalPeriodDays: 59800, siderealRotationHours: 16.1, axialTiltDeg: 28.3, hasRings: true }),
]);

export function getPlanetById(id) {
  return SOLAR_SYSTEM_PLANETS.find((planet) => planet.id === id) ?? null;
}
