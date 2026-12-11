/**
 * Earth–Moon mean orbital elements from JPL Planetary Satellite Mean Elements.
 * Epoch: 2000-01-01.5 TDB; reference frame: ecliptic; DE405/LE405.
 * JPL explicitly warns these mean elements describe a precessing fitted
 * ellipse and are not intended for ephemeris computation. Use Horizons
 * for accurate lunar positions. This module is for a clearly marked
 * educational orbit illustration.
 */
import { getKeplerianPosition } from "./orbital-mechanics.mjs";

// JPL GM values: Moon 4902.800 km^3/s^2; Earth 398600.436 km^3/s^2.
// Their ratio converts the Earth–Moon barycentre to the geocentre.
export const EARTH_MOON_GM_RATIO = 4902.800 / 398600.436;

export const MOON_MEAN_ELEMENTS = Object.freeze({
  name:"Moon",
  epochJulianDate:2451545.0,
  semiMajorAxisKm:384400,
  eccentricity:.0554,
  argumentOfPeriapsisDeg:318.15,
  meanAnomalyDeg:135.27,
  inclinationDeg:5.16,
  ascendingNodeDeg:125.08,
  orbitalPeriodDays:27.322,
  meanRadiusKm:1737.4,
  referenceFrame:"ecliptic",
  source:"JPL DE405/LE405 mean elements",
});

export function getMoonMeanPosition(julianDate, elapsedDays=0) {
  if (!Number.isFinite(julianDate) || !Number.isFinite(elapsedDays)) {
    throw new TypeError("Julian date and elapsed days must be finite");
  }
  const elapsedFromEpoch= julianDate-MOON_MEAN_ELEMENTS.epochJulianDate+elapsedDays;
  const meanAnomaly=MOON_MEAN_ELEMENTS.meanAnomalyDeg*Math.PI/180
    + elapsedFromEpoch*2*Math.PI/MOON_MEAN_ELEMENTS.orbitalPeriodDays;
  return getKeplerianPosition({
    semiMajorAxis:MOON_MEAN_ELEMENTS.semiMajorAxisKm,
    eccentricity:MOON_MEAN_ELEMENTS.eccentricity,
    inclination:MOON_MEAN_ELEMENTS.inclinationDeg*Math.PI/180,
    ascendingNode:MOON_MEAN_ELEMENTS.ascendingNodeDeg*Math.PI/180,
    argumentOfPeriapsis:MOON_MEAN_ELEMENTS.argumentOfPeriapsisDeg*Math.PI/180,
    meanAnomaly,
  });
}
