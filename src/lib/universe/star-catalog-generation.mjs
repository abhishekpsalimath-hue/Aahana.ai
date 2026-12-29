const MAX_UNIVERSE_STARS = 1_000_000;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Build a deterministic, full-sphere star catalogue.
 * The default is the requested one-million-star experience; callers may use
 * smaller counts for tests or constrained rendering profiles.
 */
export function createUniverseStarCatalogData({
  count = MAX_UNIVERSE_STARS,
  radius = 78,
  seed = 161803,
} = {}) {
  const safeCount = Number.isFinite(count)
    ? Math.max(1, Math.min(MAX_UNIVERSE_STARS, Math.floor(count)))
    : MAX_UNIVERSE_STARS;
  const safeRadius = Number.isFinite(radius) && radius > 0 ? Math.min(180, radius) : 78;
  let state = Number.isFinite(seed) ? seed >>> 0 : 161803;
  if (state === 0) state = 1;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  for (let index = 0; index < safeCount; index += 1) {
    const y = 1 - ((index + 0.5) / safeCount) * 2;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = GOLDEN_ANGLE * index + (random() - 0.5) * 0.12;
    const distance = safeRadius * (0.985 + random() * 0.03);
    const offset = index * 3;
    positions[offset] = Math.cos(angle) * ring * distance;
    positions[offset + 1] = y * distance;
    positions[offset + 2] = Math.sin(angle) * ring * distance;

    const tint = random();
    const warmth = tint < 0.18;
    colors[offset] = warmth ? 1 : 0.72 + random() * 0.28;
    colors[offset + 1] = warmth ? 0.78 : 0.78 + random() * 0.2;
    colors[offset + 2] = warmth ? 0.62 : 1;
    sizes[index] = 0.45 + Math.pow(random(), 2.4) * 1.8;
  }
  return { target: safeCount, positions, colors, sizes };
}

export { MAX_UNIVERSE_STARS };
