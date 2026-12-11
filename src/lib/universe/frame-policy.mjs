/**
 * Decide whether the universe should keep scheduling animation frames.
 * Reduced-motion users still receive a rendered, interactive static scene;
 * hidden, offscreen, lost-context and disposed scenes never animate.
 */
export function shouldScheduleUniverseFrame({
  reducedMotion = false,
  visible = true,
  documentHidden = false,
  contextLost = false,
  disposed = false,
} = {}) {
  return !reducedMotion && visible && !documentHidden && !contextLost && !disposed;
}
