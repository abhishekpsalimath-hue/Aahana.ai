/**
 * Procedural, deterministic million-star catalog for the Aahana Universe.
 *
 * Generate bounded chunks instead of allocating a million THREE.Object3D
 * instances or one giant transient JS object graph. Each star is represented
 * by typed GPU-friendly attributes; callers can upload a chunk, render it,
 * then release CPU-side buffers before requesting the next chunk.
 */
const MAX_STARS = 1_000_000;
const MAX_CHUNK_SIZE = 100_000;

function finiteInteger(value, fallback, min, max) {
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.floor(value)))
    : fallback;
}

function randomStream(seed, index) {
  let state = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleDirection(random) {
  // A broad galactic plane with a diffuse halo: rejection sampling keeps
  // coverage over the entire sphere while making the equatorial band richer.
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const y = random() * 2 - 1;
    const longitude = random() * Math.PI * 2;
    const latitude = Math.asin(y);
    const density = 0.28 + 0.72 * Math.exp(-Math.abs(latitude) / 0.19);
    if (random() <= density) {
      const horizontal = Math.sqrt(Math.max(0, 1 - y * y));
      return [Math.cos(longitude) * horizontal, y, Math.sin(longitude) * horizontal];
    }
  }
  // Deterministic safety fallback; effectively unreachable.
  const y = random() * 2 - 1;
  const longitude = random() * Math.PI * 2;
  const horizontal = Math.sqrt(Math.max(0, 1 - y * y));
  return [Math.cos(longitude) * horizontal, y, Math.sin(longitude) * horizontal];
}

/**
 * Creates one deterministic chunk from a virtual catalog of up to 1,000,000 stars.
 * @returns {{start:number,count:number,totalCount:number,positions:Float32Array,colors:Float32Array,sizes:Float32Array,opacities:Float32Array}}
 */
export function createUniverseStarCatalogChunk({
  start = 0,
  count = 50_000,
  totalCount = MAX_STARS,
  radius = 180,
  seed = 20261222,
} = {}) {
  const safeTotal = finiteInteger(totalCount, MAX_STARS, 0, MAX_STARS);
  const safeStart = finiteInteger(start, 0, 0, safeTotal);
  const safeCount = Math.min(
    finiteInteger(count, 50_000, 0, MAX_CHUNK_SIZE),
    safeTotal - safeStart,
  );
  const safeRadius = Number.isFinite(radius) && radius > 0 ? Math.min(radius, 100_000) : 180;
  const safeSeed = Number.isFinite(seed) ? seed >>> 0 : 20261222;

  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const opacities = new Float32Array(safeCount);

  for (let localIndex = 0; localIndex < safeCount; localIndex += 1) {
    const globalIndex = safeStart + localIndex;
    const random = randomStream(safeSeed, globalIndex);
    const direction = sampleDirection(random);
    // Slight radial variation avoids a perfectly thin shell.
    const distance = safeRadius * (0.72 + Math.pow(random(), 0.72) * 0.28);
    const offset = localIndex * 3;
    positions[offset] = direction[0] * distance;
    positions[offset + 1] = direction[1] * distance;
    positions[offset + 2] = direction[2] * distance;

    // Approximate stellar colour classes: mostly white/blue-white, with
    // restrained warm stars. These are visual classes, not measured spectra.
    const spectral = random();
    let r; let g; let b;
    if (spectral < 0.08) { r = 0.68; g = 0.78; b = 1.0; }
    else if (spectral < 0.22) { r = 0.82; g = 0.88; b = 1.0; }
    else if (spectral < 0.78) { r = 1.0; g = 0.96; b = 0.88; }
    else if (spectral < 0.94) { r = 1.0; g = 0.78; b = 0.58; }
    else { r = 1.0; g = 0.58; b = 0.38; }
    const tint = 0.78 + random() * 0.22;
    colors[offset] = r * tint;
    colors[offset + 1] = g * tint;
    colors[offset + 2] = b * tint;

    const brightness = Math.pow(random(), 2.8);
    sizes[localIndex] = 0.35 + brightness * 2.1;
    opacities[localIndex] = 0.16 + brightness * 0.78;
  }

  return { start: safeStart, count: safeCount, totalCount: safeTotal, positions, colors, sizes, opacities };
}

export const UNIVERSE_STAR_CATALOG_LIMIT = MAX_STARS;
export const UNIVERSE_STAR_CATALOG_MAX_CHUNK = MAX_CHUNK_SIZE;
