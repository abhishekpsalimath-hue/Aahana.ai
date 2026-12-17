import { normalizeUniverseOrbitState } from "./orbit-state.mjs";

/**
 * Apply one pointer movement to the orbit camera. Keeping the delta transform
 * in one place makes pointer-move and pointer-up handling consistent.
 */
export function applyUniverseOrbitDrag({
  yaw = 0,
  pitch = 0,
  deltaX = 0,
  deltaY = 0,
  sensitivityX = 0.004,
  sensitivityY = 0.003,
  minPitch = -1.48,
  maxPitch = 1.48,
} = {}) {
  const dx = Number.isFinite(deltaX) ? deltaX : 0;
  const dy = Number.isFinite(deltaY) ? deltaY : 0;
  const sx = Number.isFinite(sensitivityX) ? sensitivityX : 0.004;
  const sy = Number.isFinite(sensitivityY) ? sensitivityY : 0.003;
  return normalizeUniverseOrbitState({
    yaw: yaw - dx * sx,
    pitch: pitch + dy * sy,
    minPitch,
    maxPitch,
  });
}
