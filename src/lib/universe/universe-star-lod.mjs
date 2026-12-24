export function getUniverseStarRenderCount({ target = 1_000_000, lowPower = false, compact = false } = {}) {
  const safeTarget = Number.isFinite(target) ? Math.max(1, Math.floor(target)) : 1;
  const requested = lowPower ? 32_000 : compact ? 160_000 : 1_000_000;
  return Math.min(safeTarget, requested);
}
