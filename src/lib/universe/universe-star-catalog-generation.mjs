export const MAX_UNIVERSE_STAR_COUNT = 1_000_000;

const PALETTE = [
  [1.0, 0.88, 0.76],
  [0.88, 0.93, 1.0],
  [0.72, 0.84, 1.0],
  [0.78, 0.68, 1.0],
  [0.62, 0.91, 0.88],
];

export function generateUniverseStarCatalog({ count = MAX_UNIVERSE_STAR_COUNT, seed = 20261224 } = {}) {
  const safeCount = Number.isFinite(count)
    ? Math.max(1, Math.min(MAX_UNIVERSE_STAR_COUNT, Math.floor(count)))
    : MAX_UNIVERSE_STAR_COUNT;
  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let state = (Number.isFinite(seed) ? seed >>> 0 : 20261224) || 1;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < safeCount; i += 1) {
    const y = 1 - 2 * ((i + 0.5) / safeCount);
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = goldenAngle * i + (random() - 0.5) * 0.035;
    const radius = 0.985 + random() * 0.015;
    const offset = i * 3;
    positions[offset] = Math.cos(angle) * ring * radius;
    positions[offset + 1] = y * radius;
    positions[offset + 2] = Math.sin(angle) * ring * radius;
    const color = PALETTE[Math.floor(random() * PALETTE.length)];
    const brightness = 0.52 + Math.pow(random(), 2.4) * 0.48;
    colors[offset] = color[0] * brightness;
    colors[offset + 1] = color[1] * brightness;
    colors[offset + 2] = color[2] * brightness;
    sizes[i] = 0.45 + Math.pow(random(), 2.1) * 1.55;
  }
  return { target: safeCount, positions, colors, sizes };
}
