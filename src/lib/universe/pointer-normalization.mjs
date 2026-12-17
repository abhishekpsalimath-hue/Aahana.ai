/**
 * Convert viewport coordinates into normalized device coordinates for the
 * Universe canvas. Reject invalid rectangles and releases outside the canvas.
 */
export function getUniversePointerNdc(clientX, clientY, rect) {
  if (![clientX, clientY, rect?.left, rect?.top, rect?.width, rect?.height].every(Number.isFinite)) return null;
  if (rect.width <= 0 || rect.height <= 0) return null;
  if (clientX < rect.left || clientX > rect.left + rect.width
    || clientY < rect.top || clientY > rect.top + rect.height) return null;
  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  };
}
