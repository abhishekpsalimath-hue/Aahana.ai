/**
 * Reconstruct the all-sky point shader's radial approach position on the CPU.
 * Keep the constants and phase calculation aligned with the shader in the
 * Universe renderer so pointer picking follows the currently visible stars.
 */
export function getAnimatedAllSkyStarPosition({ positions, index, time = 0, innerRadius = 12, outerRadius = 78 } = {}) {
  if (!positions || !Number.isInteger(index) || index < 0 || index * 3 + 2 >= positions.length) return null;
  if (!Number.isFinite(time) || !Number.isFinite(innerRadius) || !Number.isFinite(outerRadius) || innerRadius <= 0 || outerRadius <= innerRadius) return null;
  const x = positions[index * 3];
  const y = positions[index * 3 + 1];
  const z = positions[index * 3 + 2];
  const length = Math.hypot(x, y, z);
  if (!Number.isFinite(length) || length <= 0) return null;
  const phase = x * 2.17 + y * 3.31 + z * 1.73;
  const fract = (value) => value - Math.floor(value);
  const speed = 0.42 + fract(Math.abs(phase) * 0.137) * 0.78;
  const travel = ((time * speed + fract(Math.abs(phase) * 0.071) * 66) % 66 + 66) % 66;
  let movingRadius = outerRadius - travel;
  if (movingRadius < innerRadius) movingRadius += outerRadius - innerRadius;
  const scale = movingRadius / length;
  return { x: x * scale, y: y * scale, z: z * scale };
}
