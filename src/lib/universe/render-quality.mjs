/**
 * Conservative GPU budget for the full-screen universe scene.
 * Device hints set quality ceilings; they are not measured performance claims.
 */
export function getUniverseRenderProfile({
  compact = false, devicePixelRatio = 1, deviceMemory = null, hardwareConcurrency = null,
} = {}) {
  const lowPower = compact && (
    (Number.isFinite(deviceMemory) && deviceMemory > 0 && deviceMemory <= 4) ||
    (Number.isFinite(hardwareConcurrency) && hardwareConcurrency > 0 && hardwareConcurrency <= 4)
  );
  const pixelRatioCap = compact ? (lowPower ? 0.75 : 0.9) : 1.25;
  return Object.freeze({
    lowPower,
    pixelRatio: Math.max(0.65, Math.min(
      Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1,
      pixelRatioCap,
    )),
    frameIntervalMs: compact ? (lowPower ? 40 : 34) : 24,
    // The million-star logical catalog remains intact; constrained phones draw
    // a smaller deterministic subset to reduce GPU buffers and fill-rate cost.
    starCount: compact ? (lowPower ? 80_000 : 180_000) : 1_000_000,
  });
}
