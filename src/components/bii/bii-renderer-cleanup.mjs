/**
 * Dispose every unique geometry and material in a Bii scene once.
 * Three.js meshes intentionally share materials and wing geometries.
 */
export function disposeBiiSceneResources(scene) {
  const geometries = new Set();
  const materials = new Set();
  scene?.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material) materials.add(material);
      }
    }
  });

  let firstError = null;
  for (const resource of [...geometries, ...materials]) {
    try {
      resource.dispose();
    } catch (error) {
      firstError ??= error;
    }
  }
  if (firstError) throw firstError;
}

/**
 * Build a one-shot disposer for GPU resources shared by context-loss and unmount paths.
 * A context loss can dispose resources before React later unmounts the component.
 */
export function createBiiWebGLResourceDisposer({ renderer = null, disposeScene = () => {} } = {}) {
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    try {
      disposeScene();
    } finally {
      try {
        renderer?.dispose();
      } finally {
        renderer?.domElement?.remove();
      }
    }
  };
}

/**
 * Build an idempotent disposer for the observers, listeners and animation loop
 * owned by one Bii WebGL mount. GPU resource disposal is shared with context loss.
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
  disposeResources,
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
    if (disposeResources) disposeResources();
    else {
      disposeScene();
      renderer?.dispose();
      renderer?.domElement?.remove();
    }
  };
}
