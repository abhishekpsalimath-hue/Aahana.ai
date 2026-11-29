// Keep the high-density forward starfield exclusive to capable desktop devices.
// Mobile and low-power tiers remain intentionally bounded for GPU and battery safety.
export function getUniverseParticleBudget({ lowPower = false, compact = false } = {}) {
  if (lowPower) return { starCount: 1100, nearStarCount: 1200 };
  if (compact) return { starCount: 1500, nearStarCount: 2200 };
  return { starCount: 6400, nearStarCount: 16000 };
}
