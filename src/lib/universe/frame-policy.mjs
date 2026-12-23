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


/**
 * Allow the first frame after startup or an explicit redraw immediately.
 * Subsequent animation frames respect the active render-profile interval.
 */
export function shouldRenderUniverseFrame({
  lastFrameTime = 0,
  currentTime = 0,
  frameIntervalMs = 0,
} = {}) {
  if (
    ![lastFrameTime, currentTime, frameIntervalMs].every(Number.isFinite) ||
    lastFrameTime < 0 ||
    currentTime < 0 ||
    frameIntervalMs < 0
  ) {
    return false;
  }
  return lastFrameTime === 0 || currentTime - lastFrameTime >= frameIntervalMs;
}


/**
 * Coalesce reduced-motion interaction redraws while a frame is already queued.
 */
export function shouldScheduleStaticUniverseRedraw(framePending = false) {
  return !framePending;
}
