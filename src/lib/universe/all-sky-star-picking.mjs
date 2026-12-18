/**
 * Shared motion constants for the all-sky star shader and CPU pointer picking.
 * Keep both render and interaction paths driven by this single source of truth.
 */
export const ALL_SKY_STAR_MOTION = Object.freeze({
  innerRadius: 12,
  outerRadius: 78,
  phaseX: 2.17,
  phaseY: 3.31,
  phaseZ: 1.73,
  speedBase: 0.42,
  speedPhaseScale: 0.137,
  speedRange: 0.78,
  travelPhaseScale: 0.071,
  travelPhaseOffset: 66,
  travelPeriod: 66,
});

export function getAnimatedAllSkyStarPosition({ positions, index, time = 0 } = {}) {
  if (!positions || !Number.isInteger(index) || index < 0 || index * 3 + 2 >= positions.length) return null;
  if (!Number.isFinite(time)) return null;
  const { innerRadius, outerRadius, phaseX, phaseY, phaseZ, speedBase, speedPhaseScale, speedRange, travelPhaseScale, travelPhaseOffset, travelPeriod } = ALL_SKY_STAR_MOTION;
  const x = positions[index * 3];
  const y = positions[index * 3 + 1];
  const z = positions[index * 3 + 2];
  const length = Math.hypot(x, y, z);
  if (!Number.isFinite(length) || length <= 0) return null;
  const phase = x * phaseX + y * phaseY + z * phaseZ;
  const fract = (value) => value - Math.floor(value);
  const speed = speedBase + fract(Math.abs(phase) * speedPhaseScale) * speedRange;
  const travel = ((time * speed + fract(Math.abs(phase) * travelPhaseScale) * travelPhaseOffset) % travelPeriod + travelPeriod) % travelPeriod;
  let movingRadius = outerRadius - travel;
  if (movingRadius < innerRadius) movingRadius += outerRadius - innerRadius;
  const scale = movingRadius / length;
  return { x: x * scale, y: y * scale, z: z * scale };
}
