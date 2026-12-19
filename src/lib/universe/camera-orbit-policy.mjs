export const UNIVERSE_CAMERA_PITCH_LIMIT = 1.48;

export function normalizeUniverseYaw(value) {
  if (!Number.isFinite(value)) return 0;
  const fullTurn = Math.PI * 2;
  return ((value + Math.PI) % fullTurn + fullTurn) % fullTurn - Math.PI;
}

export function clampUniversePitch(value, limit = UNIVERSE_CAMERA_PITCH_LIMIT) {
  const safeLimit = Number.isFinite(limit) && limit > 0
    ? Math.min(Math.PI / 2, limit)
    : UNIVERSE_CAMERA_PITCH_LIMIT;
  const safeValue = Number.isFinite(value) ? value : 0;
  return Math.max(-safeLimit, Math.min(safeLimit, safeValue));
}
