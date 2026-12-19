/**
 * Keep camera orbit angles numerically stable during repeated full rotations.
 * Yaw is wrapped to [-PI, PI); pitch remains inside the safe pole limits.
 */
export function normalizeUniverseOrbitState({
  yaw = 0,
  pitch = 0,
  minPitch = -1.48,
  maxPitch = 1.48,
} = {}) {
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safePitch = Number.isFinite(pitch) ? pitch : 0;
  const lower = Number.isFinite(minPitch) ? minPitch : -1.48;
  const upper = Number.isFinite(maxPitch) ? Math.max(lower, maxPitch) : 1.48;
  const wrappedYaw = ((safeYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return {
    yaw: wrappedYaw,
    pitch: Math.min(upper, Math.max(lower, safePitch)),
  };
}
