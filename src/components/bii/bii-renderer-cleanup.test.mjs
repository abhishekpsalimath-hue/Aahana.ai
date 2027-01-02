import test from "node:test";
import assert from "node:assert/strict";
import {
  createBiiRendererCleanup,
  createBiiWebGLResourceDisposer,
  disposeBiiSceneResources,
} from "./bii-renderer-cleanup.mjs";

function recorder() {
  const calls = [];
  const fn = (name) => (...args) => calls.push([name, ...args]);
  return { calls, fn };
}

test("scene disposal releases shared geometry and materials exactly once", () => {
  const { calls, fn } = recorder();
  const sharedGeometry = { dispose: fn("geometry") };
  const sharedMaterial = { dispose: fn("material") };
  const otherMaterial = { dispose: fn("other-material") };
  const scene = {
    traverse(visitor) {
      visitor({ geometry: sharedGeometry, material: sharedMaterial });
      visitor({ geometry: sharedGeometry, material: [sharedMaterial, otherMaterial] });
    },
  };

  disposeBiiSceneResources(scene);

  assert.deepEqual(calls.map(([name]) => name), ["geometry", "material", "other-material"]);
});

test("scene disposal continues releasing resources when one disposer throws", () => {
  const { calls, fn } = recorder();
  const scene = {
    traverse(visitor) {
      visitor({ geometry: { dispose: () => { calls.push(["geometry"]); throw new Error("geometry failed"); } } });
      visitor({ material: { dispose: fn("material") } });
    },
  };

  assert.throws(() => disposeBiiSceneResources(scene), /geometry failed/);
  assert.deepEqual(calls.map(([name]) => name), ["geometry", "material"]);
});

test("Bii cleanup stops animation, clears draw access, disconnects observers and disposes WebGL", () => {
  const { calls, fn } = recorder();
  const drawRef = { current: () => {} };
  const resizeObserver = { disconnect: fn("resize.disconnect") };
  const intersectionObserver = { disconnect: fn("intersection.disconnect") };
  const canvas = {
    removeEventListener: fn("canvas.removeEventListener"),
    remove: fn("canvas.remove"),
  };
  const renderer = { domElement: canvas, dispose: fn("renderer.dispose") };
  const disposeResources = createBiiWebGLResourceDisposer({ renderer, disposeScene: fn("scene.dispose") });
  const cleanup = createBiiRendererCleanup({
    markDisposed: fn("disposed"),
    stopLoop: fn("stopLoop"),
    drawRef,
    resizeObserver,
    intersectionObserver,
    windowTarget: { removeEventListener: fn("window.removeEventListener") },
    documentTarget: { removeEventListener: fn("document.removeEventListener") },
    onWindowResize: "resize-handler",
    onVisibilityChange: "visibility-handler",
    renderer,
    onContextLost: "context-handler",
    disposeResources,
  });

  cleanup();

  assert.equal(drawRef.current, null);
  assert.deepEqual(calls.map(([name]) => name), [
    "disposed", "stopLoop", "resize.disconnect", "intersection.disconnect",
    "document.removeEventListener", "canvas.removeEventListener",
    "scene.dispose", "renderer.dispose", "canvas.remove",
  ]);
  assert.deepEqual(calls.find(([name]) => name === "canvas.removeEventListener").slice(1),
    ["webglcontextlost", "context-handler", false]);
});

test("Bii cleanup removes the window resize fallback when ResizeObserver is unavailable", () => {
  const { calls, fn } = recorder();
  createBiiRendererCleanup({
    stopLoop: fn("stopLoop"),
    drawRef: { current: null },
    windowTarget: { removeEventListener: fn("window.removeEventListener") },
    onWindowResize: "resize-handler",
    documentTarget: { removeEventListener: fn("document.removeEventListener") },
    renderer: { domElement: { removeEventListener: fn("canvas.removeEventListener"), remove: fn("canvas.remove") }, dispose: fn("renderer.dispose") },
    disposeScene: fn("scene.dispose"),
  })();
  assert.deepEqual(calls.find(([name]) => name === "window.removeEventListener").slice(1),
    ["resize", "resize-handler"]);
});

test("Bii cleanup is idempotent and never disposes a mount twice", () => {
  const { calls, fn } = recorder();
  const cleanup = createBiiRendererCleanup({
    stopLoop: fn("stopLoop"),
    drawRef: { current: () => {} },
    renderer: { domElement: { removeEventListener: fn("listener"), remove: fn("remove") }, dispose: fn("dispose") },
    disposeScene: fn("scene"),
  });
  cleanup();
  cleanup();
  assert.equal(calls.filter(([name]) => name === "stopLoop").length, 1);
  assert.equal(calls.filter(([name]) => name === "scene").length, 1);
  assert.equal(calls.filter(([name]) => name === "dispose").length, 1);
});

test("context loss followed by React unmount disposes GPU resources only once", () => {
  const { calls, fn } = recorder();
  const renderer = { domElement: { removeEventListener: fn("canvas.removeEventListener"), remove: fn("canvas.remove") }, dispose: fn("renderer.dispose") };
  const disposeResources = createBiiWebGLResourceDisposer({ renderer, disposeScene: fn("scene.dispose") });

  disposeResources();
  const cleanup = createBiiRendererCleanup({
    stopLoop: fn("stopLoop"),
    drawRef: { current: null },
    renderer,
    disposeResources,
  });
  cleanup();

  assert.equal(calls.filter(([name]) => name === "scene.dispose").length, 1);
  assert.equal(calls.filter(([name]) => name === "renderer.dispose").length, 1);
  assert.equal(calls.filter(([name]) => name === "canvas.remove").length, 1);
});

test("resource disposal completes renderer and canvas cleanup if scene disposal throws", () => {
  const { calls, fn } = recorder();
  const renderer = { domElement: { remove: fn("canvas.remove") }, dispose: fn("renderer.dispose") };
  const disposeResources = createBiiWebGLResourceDisposer({
    renderer,
    disposeScene: () => { calls.push(["scene.throw"]); throw new Error("scene disposal failed"); },
  });
  assert.throws(disposeResources, /scene disposal failed/);
  assert.deepEqual(calls.map(([name]) => name), ["scene.throw", "renderer.dispose", "canvas.remove"]);
  assert.doesNotThrow(disposeResources);
});

test("Bii cleanup tolerates missing optional observers and renderer", () => {
  assert.doesNotThrow(() => createBiiRendererCleanup({ drawRef: { current: null } })());
});
