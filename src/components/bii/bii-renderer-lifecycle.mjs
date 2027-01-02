export const BII_RENDER_FPS = 30;
export const BII_RENDER_FRAME_INTERVAL_MS = 1000 / BII_RENDER_FPS;

export function canAnimateBiiRenderer({
  disposed = false,
  contextLost = false,
  reducedMotion = false,
  documentHidden = false,
  visible = true,
} = {}) {
  return !disposed && !contextLost && !reducedMotion && !documentHidden && visible;
}

/** Keep the persistent companion light on mobile by capping actual renders at 30fps. */
export function shouldRenderBiiFrame(now, lastFrameAt, intervalMs = BII_RENDER_FRAME_INTERVAL_MS) {
  if (!Number.isFinite(now) || !Number.isFinite(intervalMs) || intervalMs <= 0) return false;
  if (lastFrameAt === null || lastFrameAt === undefined) return true;
  if (!Number.isFinite(lastFrameAt)) return true;
  return now - lastFrameAt >= intervalMs;
}

/**
 * Stop a broken WebGL mount and release GPU resources before activating the
 * SVG fallback. Cleanup and fallback notification are isolated independently.
 */
export function failBiiRenderer({ markFailed = () => {}, stopLoop = () => {}, drawRef, disposeResources = () => {} } = {}) {
  try { stopLoop(); } catch { /* Continue teardown even if RAF cancellation fails. */ }
  try { if (drawRef) drawRef.current = null; } catch { /* Continue to GPU cleanup. */ }
  try { disposeResources(); } catch { /* A failed GPU cleanup must not block fallback. */ }
  try { markFailed(); } catch { /* UI notification must not escape renderer failure handling. */ }
}

/** Context-loss cleanup remains best-effort and never lets UI notification escape the event boundary. */
export function handleBiiRendererContextLoss({
  stopLoop = () => {},
  clearDraw = () => {},
  disposeResources = () => {},
  markFailed = () => {},
} = {}) {
  try { stopLoop(); } catch { /* Best-effort animation shutdown. */ }
  try { clearDraw(); } catch { /* Best-effort draw reference cleanup. */ }
  try { disposeResources(); } catch { /* Best-effort GPU teardown. */ }
  try { markFailed(); } catch { /* UI notification must not escape the context-loss handler. */ }
}

/**
 * The context-loss contract is deliberately fallback-only for the current mount.
 * A fresh mount may create a new renderer; this handler never revives a lost one.
 */
export function createBiiContextLossHandler({
  isDisposed = () => false,
  isContextLost = () => false,
  markContextLost = () => {},
  stopLoop = () => {},
  clearDraw = () => {},
  disposeResources = () => {},
  markFailed = () => {},
  cleanup = () => {},
} = {}) {
  return (event) => {
    try { event?.preventDefault?.(); } catch { /* Keep the renderer failure boundary closed. */ }
    if (isDisposed() || isContextLost()) return false;
    markContextLost();
    handleBiiRendererContextLoss({ stopLoop, clearDraw, disposeResources, markFailed });
    try { cleanup(); } catch { /* Teardown is best-effort after the static fallback is selected. */ }
    return true;
  };
}
