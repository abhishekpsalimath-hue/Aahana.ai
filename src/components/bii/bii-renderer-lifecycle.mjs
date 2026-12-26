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

/** Stop a broken WebGL mount and release its GPU resources before using the SVG fallback. */
export function failBiiRenderer({ markFailed = () => {}, stopLoop = () => {}, drawRef, disposeResources = () => {} } = {}) {
  markFailed();
  stopLoop();
  if (drawRef) drawRef.current = null;
  try {
    disposeResources();
  } catch {
    // A failed GPU cleanup must not prevent the static fallback from rendering.
  }
}


/**
 * Context loss can make individual WebGL teardown operations throw. Keep each
 * step isolated so a failed cleanup cannot prevent the SVG fallback mounting.
 */
export function handleBiiRendererContextLoss({
  stopLoop = () => {},
  clearDraw = () => {},
  disposeResources = () => {},
  markFailed = () => {},
} = {}) {
  try { stopLoop(); } catch { /* Best-effort animation shutdown. */ }
  try { clearDraw(); } catch { /* Best-effort draw reference cleanup. */ }
  try { disposeResources(); } catch { /* Best-effort GPU teardown. */ }
  finally { markFailed(); }
}
