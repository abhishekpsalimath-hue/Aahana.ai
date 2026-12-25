/**
 * Build an idempotent disposer for the resources owned by one Bii WebGL mount.
 * Keeping teardown injectable makes observer/listener/RAF cleanup independently testable.
 */
export function createBiiRendererCleanup({
  markDisposed = () => {},
  stopLoop = () => {},
  drawRef,
  resizeObserver = null,
  intersectionObserver = null,
  windowTarget = null,
  documentTarget = null,
  onWindowResize,
  onVisibilityChange,
  renderer = null,
  onContextLost,
  disposeScene = () => {},
} = {}) {
  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    markDisposed();
    stopLoop();
    if (drawRef) drawRef.current = null;
    resizeObserver?.disconnect();
    if (!resizeObserver) windowTarget?.removeEventListener("resize", onWindowResize);
    intersectionObserver?.disconnect();
    documentTarget?.removeEventListener("visibilitychange", onVisibilityChange);
    renderer?.domElement?.removeEventListener("webglcontextlost", onContextLost, false);
    disposeScene();
    renderer?.dispose();
    renderer?.domElement?.remove();
  };
}
