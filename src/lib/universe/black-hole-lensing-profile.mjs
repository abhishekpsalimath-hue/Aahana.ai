/**
 * Bounded geometry profile for the black-hole photon/lensing rings.
 * Compact devices use fewer radial segments and lower emissive intensity.
 */
export function createBlackHoleLensingProfile({
  compact = false,
  eventHorizonRadius = 1.28,
} = {}) {
  const safeRadius = Number.isFinite(eventHorizonRadius)
    ? Math.min(2.4, Math.max(0.6, eventHorizonRadius))
    : 1.28;
  const isCompact = compact === true;

  return Object.freeze({
    photonRingRadius: Number((safeRadius * 1.115).toFixed(4)),
    photonRingTubeRadius: isCompact ? 0.042 : 0.058,
    photonRingSegments: isCompact ? 72 : 144,
    outerRingRadius: Number((safeRadius * 1.205).toFixed(4)),
    outerRingTubeRadius: isCompact ? 0.018 : 0.026,
    outerRingSegments: isCompact ? 48 : 96,
    intensity: isCompact ? 0.72 : 0.92,
  });
}
