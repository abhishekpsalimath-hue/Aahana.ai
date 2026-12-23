/**
 * Procedural, deterministic million-star catalog for the Aahana Universe.
 *
 * Each star is generated from stateless (seed, global-index, channel) hashes.
 * This avoids allocating a PRNG closure and direction array for every star,
 * while preserving identical values regardless of chunk boundaries.
 */
const MAX_STARS = 1_000_000;
const MAX_CHUNK_SIZE = 100_000;

function finiteInteger(value, fallback, min, max) {
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.floor(value)))
    : fallback;
}

function randomAt(seed, index, channel) {
  let value = (
    seed
    ^ Math.imul(index + 1, 0x9e3779b1)
    ^ Math.imul(channel + 1, 0x85ebca6b)
  ) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967296;
}

/**
 * Creates one deterministic chunk from a virtual catalog of up to 1,000,000 stars.
 * No per-star closures or temporary direction arrays are allocated.
 * @returns {{start:number,count:number,totalCount:number,positions:Float32Array,colors:Float32Array,sizes:Float32Array,opacities:Float32Array}}
 */
export function createUniverseStarCatalogChunk({
  start = 0,
  count = 50_000,
  totalCount = MAX_STARS,
  radius = 180,
  seed = 20261222,
  sampleCount = null,
} = {}) {
  const safeTotal = finiteInteger(totalCount, MAX_STARS, 0, MAX_STARS);
  const safeStart = finiteInteger(start, 0, 0, safeTotal);
  const safeSampleCount = sampleCount === null ? safeTotal : finiteInteger(sampleCount, safeTotal, 1, safeTotal);
  const availableSamples = safeStart >= safeSampleCount ? 0 : safeSampleCount - safeStart;
  const safeCount = Math.min(
    finiteInteger(count, 50_000, 0, MAX_CHUNK_SIZE),
    availableSamples,
  );
  const safeRadius = Number.isFinite(radius) && radius > 0 ? Math.min(radius, 100_000) : 180;
  const safeSeed = Number.isFinite(seed) ? seed >>> 0 : 20261222;

  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const opacities = new Float32Array(safeCount);

  for (let localIndex = 0; localIndex < safeCount; localIndex += 1) {
    const globalIndex = Math.floor((safeStart + localIndex) * safeTotal / safeSampleCount);
    let directionX = 0;
    let directionY = 0;
    let directionZ = 0;
    let accepted = false;
    let channel = 0;

    // A broad galactic plane with a diffuse halo and full-sphere coverage.
    for (let attempt = 0; attempt < 64; attempt += 1) {
      const y = randomAt(safeSeed, globalIndex, attempt * 3) * 2 - 1;
      const longitude = randomAt(safeSeed, globalIndex, attempt * 3 + 1) * Math.PI * 2;
      const latitude = Math.asin(y);
      const density = 0.28 + 0.72 * Math.exp(-Math.abs(latitude) / 0.19);
      if (randomAt(safeSeed, globalIndex, attempt * 3 + 2) <= density) {
        const horizontal = Math.sqrt(Math.max(0, 1 - y * y));
        directionX = Math.cos(longitude) * horizontal;
        directionY = y;
        directionZ = Math.sin(longitude) * horizontal;
        channel = (attempt + 1) * 3;
        accepted = true;
        break;
      }
    }

    if (!accepted) {
      const y = randomAt(safeSeed, globalIndex, 192) * 2 - 1;
      const longitude = randomAt(safeSeed, globalIndex, 193) * Math.PI * 2;
      const horizontal = Math.sqrt(Math.max(0, 1 - y * y));
      directionX = Math.cos(longitude) * horizontal;
      directionY = y;
      directionZ = Math.sin(longitude) * horizontal;
      channel = 195;
    }

    const distance = safeRadius * (
      0.72 + Math.pow(randomAt(safeSeed, globalIndex, channel), 0.72) * 0.28
    );
    const offset = localIndex * 3;
    positions[offset] = directionX * distance;
    positions[offset + 1] = directionY * distance;
    positions[offset + 2] = directionZ * distance;

    // Approximate stellar colour classes, not measured spectra.
    const spectral = randomAt(safeSeed, globalIndex, channel + 1);
    let r; let g; let b;
    if (spectral < 0.08) { r = 0.68; g = 0.78; b = 1.0; }
    else if (spectral < 0.22) { r = 0.82; g = 0.88; b = 1.0; }
    else if (spectral < 0.78) { r = 1.0; g = 0.96; b = 0.88; }
    else if (spectral < 0.94) { r = 1.0; g = 0.78; b = 0.58; }
    else { r = 1.0; g = 0.58; b = 0.38; }
    const tint = 0.78 + randomAt(safeSeed, globalIndex, channel + 2) * 0.22;
    colors[offset] = r * tint;
    colors[offset + 1] = g * tint;
    colors[offset + 2] = b * tint;

    const brightness = Math.pow(randomAt(safeSeed, globalIndex, channel + 3), 2.8);
    // Keep typed Float32 values strictly inside the asserted visual bounds:
    // Float32(0.16) rounds below 0.16 and can fail an exact lower-bound check.
    sizes[localIndex] = 0.35001 + brightness * 2.09998;
    opacities[localIndex] = 0.16001 + brightness * 0.77998;
  }

  return { start: safeStart, sampleCount: safeSampleCount, count: safeCount, totalCount: safeTotal, positions, colors, sizes, opacities };
}

export const UNIVERSE_STAR_CATALOG_LIMIT = MAX_STARS;
export const UNIVERSE_STAR_CATALOG_MAX_CHUNK = MAX_CHUNK_SIZE;
