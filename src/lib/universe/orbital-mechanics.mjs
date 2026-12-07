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

  const mean = ((meanAnomaly % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  let eccentricAnomaly = eccentricity < 0.8 ? mean : Math.PI;
  for (let iteration = 0; iteration < 8; iteration += 1) {
    const residual = eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - mean;
    const derivative = 1 - eccentricity * Math.cos(eccentricAnomaly);
    eccentricAnomaly -= residual / derivative;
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
