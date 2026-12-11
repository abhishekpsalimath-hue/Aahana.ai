/**
 * Solar-system reference data for 1800–2050.
 *
 * Orbital elements and rates: JPL Solar System Dynamics, "Approximate
 * Positions of the Planets", Table 1 (J2000 mean ecliptic/equinox).
 * This is a fitted approximation, not a precision ephemeris. Use JPL
 * Horizons for high-precision positions or dates outside this interval.
 *
 * Physical radii, sidereal rotation periods and sidereal orbital periods:
 * JPL Solar System Dynamics, "Planetary Physical Parameters".
 *
 * Distances and radii are SI-derived kilometres / astronomical units.
 * Display scales must be documented separately; do not distort the
 * underlying astronomical values to make the scene composition fit.
 */
const DEG = Math.PI / 180;
const CENTURY_DAYS = 36525;
const J2000 = 2451545.0;

const rows = [
  // name, equatorial radius km, mean radius km, rotation days, orbit days,
  // a AU, e, I deg, L deg, longitude perihelion deg, node deg,
  // da, de, dI, dL, dPeri, dNode per Julian century.
  ["Mercury",2440.53,2439.4,58.6462,87.9691,.38709927,.20563593,7.00497902,252.25032350,77.45779628,48.33076593,.00000037,.00001906,-.00594749,149472.67411175,.16047689,-.12534081],
  ["Venus",6051.8,6051.8,-243.018,224.701, .72333566,.00677672,3.39467605,181.97909950,131.60246718,76.67984255,.00000390,-.00004107,-.00078890,58517.81538729,.00268329,-.27769418],
  ["Earth",6378.1366,6371.0084,.99726968,365.25636,1.00000261,.01671123,-.00001531,100.46457166,102.93768193,0,.00000562,-.00004392,-.01294668,35999.37244981,.32327364,0],
  ["Mars",3396.19,3389.50,1.02595676,686.98,1.52371034,.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891,.00001847,.00007882,-.00813131,19140.30268499,.44441088,-.29257343],
  ["Jupiter",71492,69911,.41354,4332.589,5.20288700,.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-.00011607,-.00013253,-.00183714,3034.74612775,.21252668,.20469106],
  ["Saturn",60268,58232,.44401,10759.22,9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-.00125060,-.00050991,.00193609,1222.49362201,-.41897216,-.28867794],
  ["Uranus",25559,25362,-.71833,30688.5,19.18916464,.04725744,.77263783,313.23810451,170.95427630,74.01692503,-.00196176,-.00004397,-.00242939,428.48202785,.40805281,.04240589],
  ["Neptune",24764,24622,.67125,60182,30.06992276,.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,.00026291,.00005105,.00035372,218.45945325,-.32241464,-.00508664],
];

export const SOLAR_SYSTEM_EPOCH_JD = J2000;
export const SOLAR_SYSTEM_VALIDITY = Object.freeze({ startYear: 1800, endYear: 2050 });

export const SOLAR_SYSTEM_PLANETS = Object.freeze(rows.map((row) => {
  const [name,equatorialRadiusKm,meanRadiusKm,rotationPeriodDays,orbitalPeriodDays,
    semiMajorAxisAu,eccentricity,inclinationDeg,meanLongitudeDeg,
    longitudeOfPerihelionDeg,ascendingNodeDeg,
    semiMajorAxisRate,eccentricityRate,inclinationRate,meanLongitudeRate,
    longitudeOfPerihelionRate,ascendingNodeRate] = row;
  return Object.freeze({
    name,equatorialRadiusKm,meanRadiusKm,rotationPeriodDays,orbitalPeriodDays,
    semiMajorAxisAu,eccentricity,inclinationDeg,meanLongitudeDeg,
    longitudeOfPerihelionDeg,ascendingNodeDeg,
    rates:Object.freeze({
      semiMajorAxisRate,eccentricityRate,inclinationRate,meanLongitudeRate,
      longitudeOfPerihelionRate,ascendingNodeRate,
    }),
  });
}));

const longPeriodCorrections = Object.freeze({
  Jupiter: Object.freeze({ b:-.00012452,c:.06064060,s:-.35635438,f:38.35125000 }),
  Saturn: Object.freeze({ b:.00025899,c:-.13434469,s:.87320147,f:38.35125000 }),
  Uranus: Object.freeze({ b:.00058331,c:-.97731848,s:.17689245,f:7.67025000 }),
  Neptune: Object.freeze({ b:-.00041348,c:.68346318,s:-.10162547,f:7.67025000 }),
});

const wrapRadians = (angle) => ((angle % (2*Math.PI)) + 2*Math.PI) % (2*Math.PI);

/**
 * Return JPL Table 1 osculating-style fitted elements at a Julian Date.
 * The result is suitable for a visual/educational approximation, not navigation.
 */
export function getSolarSystemPlanetElements(name, julianDate = J2000) {
  const planet = SOLAR_SYSTEM_PLANETS.find((entry) => entry.name === name);
  if (!planet) throw new RangeError(`Unknown Solar System planet: ${name}`);
  if (!Number.isFinite(julianDate)) throw new TypeError("julianDate must be finite");
  const T = (julianDate - J2000) / CENTURY_DAYS;
  const { rates } = planet;
  const a = planet.semiMajorAxisAu + rates.semiMajorAxisRate*T;
  const e = planet.eccentricity + rates.eccentricityRate*T;
  const inclination = (planet.inclinationDeg + rates.inclinationRate*T)*DEG;
  const longitude = (planet.meanLongitudeDeg + rates.meanLongitudeRate*T)*DEG;
  const perihelion = (planet.longitudeOfPerihelionDeg + rates.longitudeOfPerihelionRate*T)*DEG;
  const node = (planet.ascendingNodeDeg + rates.ascendingNodeRate*T)*DEG;
  let meanAnomaly = longitude - perihelion;
  const correction = longPeriodCorrections[name];
  if (correction) {
    meanAnomaly += correction.b*T*T
      + correction.c*DEG*Math.cos(correction.f*DEG*T)
      + correction.s*DEG*Math.sin(correction.f*DEG*T);
  }
  return Object.freeze({
    semiMajorAxis:a,
    eccentricity:e,
    inclination,
    ascendingNode:node,
    argumentOfPeriapsis:perihelion-node,
    meanAnomaly:wrapRadians(meanAnomaly),
  });
}

export function getSolarSystemPlanetPosition(name, julianDate = J2000) {
  const elements = getSolarSystemPlanetElements(name, julianDate);
  let E = elements.meanAnomaly;
  for (let i=0;i<12;i+=1) {
    const delta=(E-elements.eccentricity*Math.sin(E)-elements.meanAnomaly)
      /(1-elements.eccentricity*Math.cos(E));
    E-=delta;
    if (Math.abs(delta)<1e-13) break;
  }
  const a=elements.semiMajorAxis, e=elements.eccentricity;
  const x=a*(Math.cos(E)-e);
  const y=a*Math.sqrt(1-e*e)*Math.sin(E);
  const w=elements.argumentOfPeriapsis, O=elements.ascendingNode, I=elements.inclination;
  const xw=x*Math.cos(w)-y*Math.sin(w);
  const yw=x*Math.sin(w)+y*Math.cos(w);
  const xNode=xw*Math.cos(O)-yw*Math.sin(O)*Math.cos(I);
  const yNode=xw*Math.sin(O)+yw*Math.cos(O)*Math.cos(I);
  const zNode=yw*Math.sin(I);
  return Object.freeze({ x:xNode, y:yNode, z:zNode });
}
