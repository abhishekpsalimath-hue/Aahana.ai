import { normalizeUniverseOrbitState } from "./orbit-state.mjs";

/**
 * Spherical camera offset for the Universe. Yaw makes a complete 360° turn;
 * pitch moves the camera from the lower to upper celestial hemisphere while
 * keeping a small margin around the pole singularities.
 */
export function getUniverseOrbitOffset({ yaw = 0, pitch = 0, distance = 20 } = {}) {
  const orbit = normalizeUniverseOrbitState({ yaw, pitch });
  const safeDistance = Number.isFinite(distance) ? Math.max(0, distance) : 20;
  const horizontalRadius = Math.cos(orbit.pitch) * safeDistance;
  return {
    x: Math.sin(orbit.yaw) * horizontalRadius,
    y: Math.sin(orbit.pitch) * safeDistance,
    z: Math.cos(orbit.yaw) * horizontalRadius,
  };
}
