/**
 * Solve a Keplerian orbit and return a 3D position in the parent body's frame.
 * Angles are radians; meanAnomaly is advanced by the caller using elapsed time.
 */
export function getKeplerianPosition({
  semiMajorAxis,
  eccentricity = 0,
  inclination = 0,
  ascendingNode = 0,
  argumentOfPeriapsis = 0,
  meanAnomaly = 0,
} = {}) {
  if (!Number.isFinite(semiMajorAxis) || semiMajorAxis <= 0) {
    throw new RangeError("semiMajorAxis must be a positive finite number");
  }
  if (!Number.isFinite(eccentricity) || eccentricity < 0 || eccentricity >= 1) {
    throw new RangeError("eccentricity must be finite and in [0, 1)");
  }
  const angles = [inclination, ascendingNode, argumentOfPeriapsis, meanAnomaly];
  if (!angles.every(Number.isFinite)) throw new TypeError("orbital angles must be finite");

  const tau = Math.PI * 2;
  const mean = ((meanAnomaly % tau) + tau) % tau;
  // Kepler's equation is monotonic for elliptic orbits (0 <= e < 1).
  // A bracketed Newton iteration converges quickly for ordinary orbits and
  // safely falls back to bisection near periapsis at very high eccentricity.
  let lower = 0;
  let upper = tau;
  let eccentricAnomaly = mean;
  for (let iteration = 0; iteration < 48; iteration += 1) {
    const residual = eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - mean;
    if (Math.abs(residual) <= 1e-13) break;
    if (residual > 0) upper = eccentricAnomaly;
    else lower = eccentricAnomaly;
    const derivative = 1 - eccentricity * Math.cos(eccentricAnomaly);
    const newton = eccentricAnomaly - residual / derivative;
    eccentricAnomaly = Number.isFinite(newton) && newton > lower && newton < upper
      ? newton
      : (lower + upper) * 0.5;
  }

  const orbitalX = semiMajorAxis * (Math.cos(eccentricAnomaly) - eccentricity);
  const orbitalZ = semiMajorAxis * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentricAnomaly);
  const cosArg = Math.cos(argumentOfPeriapsis);
  const sinArg = Math.sin(argumentOfPeriapsis);
  const xPeri = orbitalX * cosArg - orbitalZ * sinArg;
  const zPeri = orbitalX * sinArg + orbitalZ * cosArg;
  const cosInclination = Math.cos(inclination);
  const sinInclination = Math.sin(inclination);
  const yInclined = -zPeri * sinInclination;
  const zInclined = zPeri * cosInclination;
  const cosNode = Math.cos(ascendingNode);
  const sinNode = Math.sin(ascendingNode);

  return {
    x: xPeri * cosNode + zInclined * sinNode,
    y: yInclined,
    z: -xPeri * sinNode + zInclined * cosNode,
  };
}

/**
 * Sample an elliptic orbit with the same elements used by the animation.
 * Returns plain positions so geometry/rendering remains a caller concern.
 */
export function getKeplerianOrbitPath(elements, segments = 128) {
  if (!Number.isInteger(segments) || segments < 3 || segments > 4096) {
    throw new RangeError("segments must be an integer between 3 and 4096");
  }
  return Array.from({ length: segments }, (_, index) => getKeplerianPosition({
    ...elements,
    meanAnomaly: (index / segments) * Math.PI * 2,
  }));
}

/**
 * Mean angular motion for a bound two-body orbit in normalized units.
 * With gravitationalParameter = 1, period scales with a^(3/2), as required
 * by Kepler's third law. Callers choose a consistent unit system.
 */
export function getKeplerianMeanMotion(semiMajorAxis, gravitationalParameter = 1) {
  if (!Number.isFinite(semiMajorAxis) || semiMajorAxis <= 0) {
    throw new RangeError("semiMajorAxis must be a positive finite number");
  }
  if (!Number.isFinite(gravitationalParameter) || gravitationalParameter <= 0) {
    throw new RangeError("gravitationalParameter must be a positive finite number");
  }
  return Math.sqrt(gravitationalParameter / (semiMajorAxis ** 3));
}
