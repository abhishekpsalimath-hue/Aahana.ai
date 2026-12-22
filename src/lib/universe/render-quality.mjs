/**
 * Conservative GPU budget for the full-screen universe scene.
 * Device hints set quality ceilings; they are not measured performance claims.
 */
export function getUniverseRenderProfile(options = {}) {
  // Device capability hints are optional and may be unavailable during
  // server rendering or supplied by a partially initialized caller.
  const input = options && typeof options === "object" ? options : {};
  const compact = input.compact === true;
  const devicePixelRatio = input.devicePixelRatio;
  const deviceMemory = input.deviceMemory;
  const hardwareConcurrency = input.hardwareConcurrency;
  const saveData = input.saveData === true;

  const lowPower = compact && (saveData ||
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
  });
}
