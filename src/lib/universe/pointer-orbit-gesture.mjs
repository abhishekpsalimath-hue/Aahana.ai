export function isUniversePointerDrag({
  startX,
  startY,
  currentX,
  currentY,
  threshold = 4,
} = {}) {
  if (![startX, startY, currentX, currentY].every(Number.isFinite)) return false;
  const safeThreshold = Number.isFinite(threshold) && threshold >= 0 ? threshold : 4;
  return Math.hypot(currentX - startX, currentY - startY) >= safeThreshold;
}
