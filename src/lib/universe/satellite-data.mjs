/**
 * Selected planetary-satellite mean orbital elements from JPL Solar System
 * Dynamics. Most entries use epoch 2000-01-01.5 TDB; each entry records its
 * reference plane (ecliptic, local Laplace or equatorial). Mean radii use the
 * JPL Satellite Physical Parameters table where available; Hippocamp's radius
 * is an estimate. JPL warns these are fitted precessing ellipses, not ephemerides.
 * Use Horizons for accurate satellite positions. This module supports an
 * explicitly educational orbit illustration, not spacecraft navigation.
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

/**
 * Selected major-satellite mean elements from JPL's Planetary Satellite Mean
 * Elements table, epoch 2000-01-01.5 TDB. These are fitted mean ellipses,
 * not ephemerides. Mars/Jupiter/Saturn entries use local Laplace planes;
 * Triton uses Neptune's equatorial frame. Scene orientation is approximate.
 */
export const PLANETARY_SATELLITE_MEAN_ELEMENTS = Object.freeze([
  {name:"Phobos",parent:"Mars",a:9375,e:.015,omega:216.3,M:189.7,i:1.1,node:169.2,period:.3187,radius:11.08,frame:"Laplace"},
  {name:"Deimos",parent:"Mars",a:23457,e:0,omega:0,M:205,i:1.8,node:54.3,period:1.2625,radius:6.2,frame:"Laplace"},
  {name:"Io",parent:"Jupiter",a:421800,e:.004,omega:49.1,M:330.9,i:0,node:0,period:1.762732,radius:1821.49,frame:"Laplace"},
  {name:"Europa",parent:"Jupiter",a:671100,e:.009,omega:45,M:345.4,i:.5,node:184,period:3.525463,radius:1560.8,frame:"Laplace"},
  {name:"Ganymede",parent:"Jupiter",a:1070400,e:.001,omega:198.3,M:324.8,i:.2,node:58.5,period:7.155588,radius:2631.2,frame:"Laplace"},
  {name:"Callisto",parent:"Jupiter",a:1882700,e:.007,omega:43.8,M:87.4,i:.3,node:309.1,period:16.690440,radius:2410.3,frame:"Laplace"},
  {name:"Amalthea",parent:"Jupiter",a:181400,e:.003,omega:180.1,M:310.6,i:.4,node:282.9,period:.499918,radius:83.5,frame:"Laplace"},
  {name:"Thebe",parent:"Jupiter",a:221900,e:.018,omega:26.6,M:182.1,i:1.1,node:340.4,period:.676105,radius:49.3,frame:"Laplace"},
  {name:"Adrastea",parent:"Jupiter",a:129000,e:0,omega:0,M:214.5,i:0,node:0,period:.298260,radius:8.2,frame:"Laplace"},
  {name:"Metis",parent:"Jupiter",a:128000,e:0,omega:0,M:166,i:0,node:0,period:.294779,radius:21.5,frame:"Laplace"},
  {name:"Mimas",parent:"Saturn",a:186000,e:.020,omega:160.4,M:275.3,i:1.6,node:66.2,period:.942422,radius:198.2,frame:"Laplace"},
  {name:"Enceladus",parent:"Saturn",a:238400,e:.005,omega:119.5,M:57,i:0,node:0,period:1.370218,radius:252.1,frame:"Laplace"},
  {name:"Tethys",parent:"Saturn",a:295000,e:.001,omega:335.3,M:0,i:1.1,node:273,period:1.887802,radius:531.1,frame:"Laplace"},
  {name:"Dione",parent:"Saturn",a:377700,e:.002,omega:116,M:212,i:0,node:0,period:2.736916,radius:561.4,frame:"Laplace"},
  {name:"Rhea",parent:"Saturn",a:527200,e:.001,omega:44.3,M:31.5,i:.3,node:133.7,period:4.517503,radius:763.5,frame:"Laplace"},
  {name:"Titan",parent:"Saturn",a:1221900,e:.029,omega:78.3,M:11.7,i:.3,node:78.6,period:15.945448,radius:2574.76,frame:"Laplace"},
  {name:"Janus",parent:"Saturn",a:151500,e:.007,omega:11.1,M:111.7,i:.2,node:159.9,period:.697353,radius:89.2,frame:"Laplace"},
  {name:"Epimetheus",parent:"Saturn",a:151400,e:.020,omega:96.3,M:197.2,i:.3,node:189.8,period:.697012,radius:58.2,frame:"Laplace"},
  {name:"Prometheus",parent:"Saturn",a:139400,e:.002,omega:341.9,M:135.4,i:0,node:0,period:.615878,radius:43.1,frame:"Laplace"},
  {name:"Pandora",parent:"Saturn",a:141700,e:.004,omega:217.9,M:123.9,i:0,node:0,period:.631369,radius:40.6,frame:"Laplace"},
  {name:"Pan",parent:"Saturn",a:133600,e:0,omega:0,M:146.6,i:0,node:0,period:.575051,radius:14,frame:"Laplace"},
  {name:"Miranda",parent:"Uranus",a:129846,e:.001,omega:154.8,M:73,i:4.4,node:100.9,period:1.413479,radius:235.8,frame:"equatorial"},
  {name:"Ariel",parent:"Uranus",a:190929,e:.001,omega:9.6,M:193.5,i:0,node:0,period:2.520379,radius:578.9,frame:"equatorial"},
  {name:"Umbriel",parent:"Uranus",a:265986,e:.004,omega:183.4,M:253,i:.1,node:174.8,period:4.144177,radius:584.7,frame:"equatorial"},
  {name:"Titania",parent:"Uranus",a:436298,e:.002,omega:184,M:68.1,i:.1,node:29.5,period:8.705869,radius:788.9,frame:"equatorial"},
  {name:"Oberon",parent:"Uranus",a:583511,e:.002,omega:132.2,M:143.6,i:.1,node:76.8,period:13.463237,radius:761.4,frame:"equatorial"},
  {name:"Naiad",parent:"Neptune",a:48300,e:.001,omega:144.5,M:6.1,i:4.7,node:38.7,period:.2951,radius:29,frame:"equatorial"},
  {name:"Thalassa",parent:"Neptune",a:50100,e:.001,omega:223.6,M:3,i:.2,node:124.7,period:.3118,radius:40,frame:"equatorial"},
  {name:"Despina",parent:"Neptune",a:52600,e:.001,omega:182.1,M:354.1,i:0,node:0,period:.3347,radius:74,frame:"equatorial"},
  {name:"Galatea",parent:"Neptune",a:62000,e:.001,omega:113.9,M:12,i:0,node:0,period:.4292,radius:79,frame:"equatorial"},
  {name:"Larissa",parent:"Neptune",a:73600,e:.001,omega:222,M:215.1,i:.2,node:317.4,period:.5549,radius:96,frame:"equatorial"},
  {name:"Proteus",parent:"Neptune",a:117700,e:.001,omega:357.2,M:297.4,i:.6,node:355.5,period:1.1229,radius:208,frame:"equatorial"},
  {name:"Hippocamp",parent:"Neptune",a:105300,e:.001,omega:323.3,M:322.3,i:.3,node:4,period:.9507,radius:17,radiusQuality:"estimated",frame:"equatorial"},
  {name:"Triton",parent:"Neptune",a:354800,e:0,omega:0,M:63,i:157.3,node:177.7,period:5.8792,radius:1352.6,frame:"equatorial"},
].map((entry)=>Object.freeze({...entry,epochJulianDate:2451545.0,source:"JPL Planetary Satellite Mean Elements"})));

export function getPlanetarySatellitePosition(name,julianDate,elapsedDays=0) {
  if(!Number.isFinite(julianDate)||!Number.isFinite(elapsedDays)) {
    throw new TypeError("Julian date and elapsed days must be finite");
  }
  const satellite=PLANETARY_SATELLITE_MEAN_ELEMENTS.find((entry)=>entry.name===name);
  if(!satellite) throw new RangeError(`Unknown planetary satellite: ${name}`);
  const elapsedFromEpoch=julianDate-satellite.epochJulianDate+elapsedDays;
  const meanAnomaly=satellite.M*Math.PI/180+elapsedFromEpoch*2*Math.PI/satellite.period;
  return getKeplerianPosition({
    semiMajorAxis:satellite.a,eccentricity:satellite.e,
    argumentOfPeriapsis:satellite.omega*Math.PI/180,
    meanAnomaly,inclination:satellite.i*Math.PI/180,
    ascendingNode:satellite.node*Math.PI/180,
  });
}
