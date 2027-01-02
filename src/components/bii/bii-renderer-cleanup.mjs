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
 * owned by one Bii WebGL mount. Each teardown step is isolated: one faulty
 * browser/GPU cleanup must never block the remaining resource releases.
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
    const safely = (cleanup) => {
      try { cleanup?.(); } catch { /* Continue releasing independent resources. */ }
    };

    safely(markDisposed);
    safely(stopLoop);
    safely(() => { if (drawRef) drawRef.current = null; });
    safely(() => resizeObserver?.disconnect());
    safely(() => {
      if (!resizeObserver) windowTarget?.removeEventListener("resize", onWindowResize);
    });
    safely(() => intersectionObserver?.disconnect());
    safely(() => documentTarget?.removeEventListener("visibilitychange", onVisibilityChange));
    safely(() => renderer?.domElement?.removeEventListener("webglcontextlost", onContextLost, false));

    if (disposeResources) safely(disposeResources);
    else {
      safely(disposeScene);
      safely(() => renderer?.dispose());
      safely(() => renderer?.domElement?.remove());
    }
  };
}
