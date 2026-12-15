/**
 * Deterministic full-sphere star shell for 360-degree Universe exploration.
 * Stars are distributed over every direction rather than only in front of the camera.
 */
export function createAllSkyStarfieldData({ count = 1400, radius = 78, seed = 161803 } = {}) {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(5000, Math.floor(count))) : 0;
  const safeRadius = Number.isFinite(radius) && radius > 0 ? Math.min(180, radius) : 78;
  const safeSeed = Number.isFinite(seed) ? seed >>> 0 : 161803;
  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let state = safeSeed || 1;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < safeCount; i += 1) {
    const y = 1 - (i / Math.max(1, safeCount - 1)) * 2;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = goldenAngle * i + (random() - 0.5) * 0.12;
    const distance = safeRadius * (0.985 + random() * 0.03);
    const offset = i * 3;
    positions[offset] = Math.cos(angle) * ring * distance;
    positions[offset + 1] = y * distance;
    positions[offset + 2] = Math.sin(angle) * ring * distance;
    const tint = random();
    const warmth = tint < 0.18;
    colors[offset] = warmth ? 1 : 0.72 + random() * 0.28;
    colors[offset + 1] = warmth ? 0.78 : 0.78 + random() * 0.2;
    colors[offset + 2] = warmth ? 0.62 : 1;
    sizes[i] = 0.45 + Math.pow(random(), 2.4) * 1.8;
  }
  return { positions, colors, sizes };
}
