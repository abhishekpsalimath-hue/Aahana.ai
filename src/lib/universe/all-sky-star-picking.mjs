/**
 * Pick a star from the animated all-sky shell using the same radial motion
 * formula as its vertex shader. Positions are in the Universe group's local space.
 */
export function findNearestAnimatedAllSkyStar({
  positions,
  elapsed = 0,
  origin = [0, 0, 0],
  direction = [0, 0, -1],
  viewportHeight = 1,
  fovRadians = Math.PI / 4,
  pixelRadius = 5,
  minimumWorldRadius = 0.08,
} = {}) {
  if (!positions || positions.length < 3 || positions.length % 3 !== 0) return null;
  if (![elapsed, viewportHeight, fovRadians, pixelRadius, minimumWorldRadius].every(Number.isFinite)
    || viewportHeight <= 0 || fovRadians <= 0 || fovRadians >= Math.PI
    || pixelRadius <= 0 || minimumWorldRadius < 0) return null;
  const directionLength = Math.hypot(...direction);
  if (!Number.isFinite(directionLength) || directionLength < 1e-9) return null;
  const dx = direction[0] / directionLength;
  const dy = direction[1] / directionLength;
  const dz = direction[2] / directionLength;
  const tangent = Math.tan(fovRadians / 2);
  let best = null;
  for (let offset = 0; offset < positions.length; offset += 3) {
    const x = positions[offset];
    const y = positions[offset + 1];
    const z = positions[offset + 2];
    if (![x, y, z].every(Number.isFinite)) continue;
    const radius = Math.hypot(x, y, z);
    if (radius < 1e-9) continue;
    const phase = x * 2.17 + y * 3.31 + z * 1.73;
    const speed = 0.42 + (Math.abs(phase) * 0.137 % 1) * 0.78;
    const phaseOffset = (Math.abs(phase) * 0.071) % 1;
    let movingRadius = 78 - ((elapsed * speed + phaseOffset * 66) % 66);
    if (movingRadius < 12) movingRadius += 66;
    const scale = movingRadius / radius;
    const sx = x * scale - origin[0];
    const sy = y * scale - origin[1];
    const sz = z * scale - origin[2];
    const along = sx * dx + sy * dy + sz * dz;
    if (along <= 0) continue;
    const px = sx - dx * along;
    const py = sy - dy * along;
    const pz = sz - dz * along;
    const perpendicular = Math.hypot(px, py, pz);
    const threshold = Math.max(minimumWorldRadius, along * 2 * tangent * pixelRadius / viewportHeight);
    if (perpendicular > threshold) continue;
    if (!best || perpendicular / threshold < best.score) {
      best = {
        index: offset / 3,
        position: [x * scale, y * scale, z * scale],
        rayDistance: along,
        perpendicularDistance: perpendicular,
        score: perpendicular / threshold,
      };
    }
  }
  return best;
}
