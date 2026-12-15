/**
 * Classify a touch gesture without stealing ordinary vertical page scrolling.
 * Horizontal movement must be deliberate and clearly dominant before orbiting.
 */
export function classifyUniverseTouchGesture({
  startX,
  startY,
  currentX,
  currentY,
  threshold = 8,
  dominance = 1.15,
} = {}) {
  if (![startX, startY, currentX, currentY].every(Number.isFinite)) return "pending";
  const safeThreshold = Number.isFinite(threshold) && threshold >= 0 ? threshold : 8;
  const safeDominance = Number.isFinite(dominance) && dominance > 0 ? dominance : 1.15;
  const deltaX = Math.abs(currentX - startX);
  const deltaY = Math.abs(currentY - startY);
  if (Math.max(deltaX, deltaY) < safeThreshold) return "pending";
  return deltaX > deltaY * safeDominance ? "orbit" : "scroll";
}
