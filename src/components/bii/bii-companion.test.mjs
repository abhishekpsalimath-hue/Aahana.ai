import test from "node:test";
import assert from "node:assert/strict";
import { canAnimateBiiRenderer, failBiiRenderer, handleBiiRendererContextLoss } from "./bii-renderer-lifecycle.mjs";
import { createBiiRendererCleanup } from "./bii-renderer-cleanup.mjs";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("./bii-companion.jsx", import.meta.url), "utf8");
const artwork = readFileSync(new URL("./bii-three-d-artwork.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("./bii-companion.module.css", import.meta.url), "utf8");
const lifecycle = readFileSync(new URL("./bii-renderer-lifecycle.mjs", import.meta.url), "utf8");

test("Bii remains a recognisable bee with a focused companion surface", () => {
  assert.match(component, /aria-label="Bii AI companion"/);
  assert.match(component, /BiiThreeDArtwork/);
  assert.doesNotMatch(component, /Agent tasks|href="\/agent"/);
});

test("Bii fallback preserves the plush face, goggles, Aahana harness and wing details", () => {
  assert.match(component, /aria-label="Bii, Aahana's bee companion"/);
  assert.match(component, /ellipse cx="83" cy="43"/);
  assert.match(component, /rect x="75" y="139"/);
  assert.match(component, /className={styles\.wingFront}/);
  assert.match(component, /className={styles\.wingRear}/);
});

test("3D bee uses translucent veined wings and soft character materials", () => {
  assert.match(artwork, /const veinMaterial/);
  assert.match(artwork, /opacity: 0\.46/);
  assert.match(artwork, /const furGold =/);
  assert.match(artwork, /const fur = \(parent, center, radii, material, count = 620, seed = 0\)/);
  assert.match(artwork, /Upright plush bee silhouette/);
});

test("3D front and rear wings use independent pivots with a restrained phase lag", () => {
  assert.match(artwork, /const foreWingGeometry = createWingGeometry/);
  assert.match(artwork, /rearWingGeometry = createWingGeometry/);
  assert.match(artwork, /for \(const \[index, geometry\] of \[foreWingGeometry, rearWingGeometry\]\.entries\(\)\)/);
  assert.match(artwork, /pivot\.rotation\.z = side \* \(Math\.sin\(phase\)/);
});

test("SVG fallback mirrors the four-wing silhouette and blink cadence of the 3D bee", () => {
  assert.match(component, /M79 108 C43 92 26 58 48 46/);
  assert.match(component, /M141 108 C177 92 194 58 172 46/);
  assert.match(styles, /animation:bii-blink 4\.8s ease-in-out infinite/);
  assert.match(artwork, /const blinkPhase = frame % 4\.8/);
});

test("Bii compact artwork remains visible and supports reduced motion", () => {
  assert.match(styles, /width:clamp\(148px,40vw,176px\);height:clamp\(148px,40vw,176px\)/);
  assert.match(styles, /\.compact \.character\{width:clamp\(132px,37vw,156px\);height:clamp\(132px,37vw,156px\)\}/);
  assert.match(styles, /width:min\(150px,42vw\);height:min\(140px,39vw\)/);
  assert.match(styles, /\.reducedMotion \*\{animation:none!important/);
});

test("3D renderer limits redraw cadence and keeps SVG fallback on context loss", () => {
  assert.match(artwork, /shouldRenderBiiFrame\(timestamp, lastFrameAt\)/);
  assert.match(lifecycle, /BII_RENDER_FPS = 30/);
  assert.match(lifecycle, /BII_RENDER_FRAME_INTERVAL_MS = 1000 \/ BII_RENDER_FPS/);
  assert.match(artwork, /lost context intentionally falls back to the static SVG/);
  assert.match(artwork, /createBiiContextLossHandler\(\{/);
  assert.match(artwork, /markFailed: \(\) => setWebglFailed\(true\)/);
  assert.match(lifecycle, /export function createBiiContextLossHandler/);
});


test("3D wings use tapered sculpted membranes with raised rims and branching veins", () => {
  assert.match(artwork, /const createWingGeometry = \(width, length, tipOffset = 0\)/);
  assert.match(artwork, /new THREE\.ExtrudeGeometry\(shape, \{ depth: 0\.012, bevelEnabled: true/);
  assert.match(artwork, /const foreWingGeometry = createWingGeometry/);
  assert.match(artwork, /rearWingGeometry = createWingGeometry/);
  assert.match(artwork, /pivot\.rotation\.y = side \* \(0\.06 \+ Math\.sin\(phase\)/);
  assert.match(component, /M54 61 Q68 87 79 103/);
  assert.match(component, /M166 61 Q152 87 141 103/);
});

test("3D limbs retain paired plush arms and rounded lower-body legs at compact sizes", () => {
  assert.match(artwork, /for \(const side of \[-1, 1\]\)/);
  assert.match(artwork, /const arm = sphere\(bee, furPlum/);
  assert.match(artwork, /const leg = sphere\(bee, furPlum/);
  assert.match(artwork, /const legCenter = \[side \* 0\.24, -1\.48, 0\.08\]/);
  assert.match(artwork, /fur\(bee, legCenter, \[0\.19, 0\.20, 0\.22\]/);
});


test("canonical Bii model includes plush fur, signature goggles, Aahana harness and four wings", () => {
  assert.match(artwork, /const furGold =/);
  assert.match(artwork, /const goggles = new THREE\.Group\(\)/);
  assert.match(artwork, /const chest = new THREE\.Mesh/);
  assert.match(artwork, /const logoGlow =/);
  assert.match(artwork, /Four translucent lilac wings/);
  assert.match(artwork, /fur\(bee, abdomenCenter/);
});


test("context loss always activates the static fallback when cleanup steps throw", () => {
  const calls = [];
  handleBiiRendererContextLoss({
    stopLoop: () => { calls.push("stop"); throw new Error("animation stop failed"); },
    clearDraw: () => { calls.push("clear"); throw new Error("draw cleanup failed"); },
    disposeResources: () => { calls.push("dispose"); throw new Error("GPU dispose failed"); },
    markFailed: () => calls.push("fallback"),
  });
  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});

test("context loss performs each cleanup step and activates fallback on success", () => {
  const calls = [];
  handleBiiRendererContextLoss({
    stopLoop: () => calls.push("stop"),
    clearDraw: () => calls.push("clear"),
    disposeResources: () => calls.push("dispose"),
    markFailed: () => calls.push("fallback"),
  });
  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});


test("renderer unmount cleanup continues after individual teardown failures", () => {
  const calls = [];
  const cleanup = createBiiRendererCleanup({
    markDisposed: () => calls.push("disposed"),
    stopLoop: () => { calls.push("stop"); throw new Error("RAF cancellation failed"); },
    drawRef: { current: () => {} },
    resizeObserver: { disconnect: () => { calls.push("resize"); throw new Error("resize observer failed"); } },
    intersectionObserver: { disconnect: () => calls.push("intersection") },
    documentTarget: { removeEventListener: () => calls.push("visibility-listener") },
    renderer: {
      domElement: { removeEventListener: () => calls.push("context-listener"), remove: () => calls.push("canvas") },
      dispose: () => { calls.push("renderer"); throw new Error("renderer disposal failed"); },
    },
    onContextLost: () => {},
    onVisibilityChange: () => {},
    disposeResources: () => { calls.push("gpu"); throw new Error("GPU disposal failed"); },
  });

  assert.doesNotThrow(cleanup);
  assert.deepEqual(calls, [
    "disposed", "stop", "resize", "intersection",
    "visibility-listener", "context-listener", "gpu",
  ]);
});

test("renderer unmount cleanup is idempotent", () => {
  let disposeCount = 0;
  const cleanup = createBiiRendererCleanup({
    disposeResources: () => { disposeCount += 1; },
  });
  cleanup();
  cleanup();
  assert.equal(disposeCount, 1);
});

test("all plush fur patches reuse one shared fibre geometry", () => {
  assert.ok(artwork.includes("const fibreGeometry = new THREE.SphereGeometry(0.012, 7, 5);"));
  assert.ok(artwork.includes("const fibres = new THREE.InstancedMesh(fibreGeometry, material, count);"));
  assert.equal(artwork.split("new THREE.SphereGeometry(0.012, 7, 5)").length - 1, 1);
});;

test("context-loss handler is wired to release observers and cannot restart on visibility changes", () => {
  assert.ok(artwork.includes("let cleanupRenderer = null"));
  const lostHandlerStart = artwork.indexOf("const handleContextLost =");
  const resizeStart = artwork.indexOf("const resize =");
  assert.ok(lostHandlerStart >= 0 && resizeStart > lostHandlerStart);
  const lostHandler = artwork.slice(lostHandlerStart, resizeStart);
  assert.ok(lostHandler.includes("createBiiContextLossHandler"));
  assert.ok(lostHandler.includes("cleanup: () => cleanupRenderer?.(),"));
  assert.ok(artwork.includes("cleanupRenderer = createBiiRendererCleanup({"));
  assert.ok(artwork.includes("resizeObserver,"));
  assert.ok(artwork.includes("intersectionObserver,"));
  assert.ok(artwork.includes("documentTarget: document"));
  assert.ok(artwork.includes("onContextLost: handleContextLost"));
  const cleanupIndex = artwork.indexOf("cleanupRenderer = createBiiRendererCleanup({");
  const initialResizeIndex = artwork.indexOf("    resize();", cleanupIndex);
  const refreshIndex = artwork.indexOf("    refresh();", cleanupIndex);
  assert.ok(cleanupIndex >= 0 && initialResizeIndex > cleanupIndex && refreshIndex > initialResizeIndex);
  const renderFailureStart = artwork.indexOf("if (renderFailed || disposed || contextLost) return;");
  const animateStart = artwork.indexOf("const animate =", renderFailureStart);
  assert.ok(renderFailureStart >= 0 && animateStart > renderFailureStart);
  assert.ok(artwork.slice(renderFailureStart, animateStart).includes("cleanupRenderer?.();"));
  assert.ok(artwork.includes("if (disposed || contextLost) return;"));
  assert.ok(artwork.includes("const handleVisibilityChange ="));
  assert.ok(artwork.includes("const [webglFailed, setWebglFailed] = useState(false)"));
  assert.ok(artwork.includes("if (webglFailed) return fallback || null"));
});

test("sculpted sphere meshes reuse unit geometry by segment resolution", () => {
  assert.match(artwork, /const sphereGeometries = new Map\(\)/);
  assert.match(artwork, /sphereGeometries\.get\(geometryKey\)/);
  assert.match(artwork, /sphereGeometries\.set\(geometryKey, geometry\)/);
  assert.match(artwork, /new THREE\.Mesh\(geometry, material\)/);
});
test("abdomen stripe bands reuse one material without per-band cloning", () => {
  assert.match(artwork, /const abdomenStripeMaterial = new THREE\.MeshPhysicalMaterial/);
  assert.match(artwork, /new THREE\.TorusGeometry\(radius, tubeRadius, 12, 64\), abdomenStripeMaterial/);
  assert.doesNotMatch(artwork, /band\.material = band\.material\.clone\(\)/);
});


test("Bii component mounts its static SVG fallback when WebGL renderer construction fails", () => {
  const rendererStart = artwork.indexOf("renderer = new THREE.WebGLRenderer(");
  const sceneStart = artwork.indexOf("const scene = new THREE.Scene()", rendererStart);
  assert.ok(rendererStart >= 0 && sceneStart > rendererStart);
  const constructionGuard = artwork.slice(artwork.lastIndexOf("try {", rendererStart), sceneStart);
  assert.match(constructionGuard, /new THREE\.WebGLRenderer/);
  assert.match(constructionGuard, /catch\s*\{\s*setWebglFailed\(true\);\s*return undefined;\s*\}/);
  assert.match(artwork, /if \(webglFailed\) return fallback \|\| null/);
});

test("Bii unmount during an active animation frame cancels RAF and clears the draw entry point", () => {
  assert.match(artwork, /let raf = 0/);
  assert.match(artwork, /if \(raf\) window\.cancelAnimationFrame\(raf\)/);
  assert.match(artwork, /raf = 0/);
  assert.match(artwork, /raf = window\.requestAnimationFrame\(animate\)/);
  assert.match(artwork, /markDisposed: \(\) => \{ disposed = true; \}/);
  assert.match(artwork, /drawRef,\s*resizeObserver,/);
  assert.match(lifecycle, /export function canAnimateBiiRenderer/);
  assert.equal(canAnimateBiiRenderer({ disposed: true }), false);
  assert.equal(canAnimateBiiRenderer({ contextLost: true }), false);
  assert.equal(canAnimateBiiRenderer({}), true);
});


test("renderer failure isolates every cleanup step and still activates the SVG fallback", () => {
  const calls = [];
  const drawRef = {
    set current(value) {
      calls.push(value === null ? "clear" : "set");
      if (value === null) throw new Error("draw reference cleanup failed");
    },
  };

  assert.doesNotThrow(() => failBiiRenderer({
    stopLoop: () => { calls.push("stop"); throw new Error("RAF cancellation failed"); },
    drawRef,
    disposeResources: () => { calls.push("dispose"); throw new Error("GPU disposal failed"); },
    markFailed: () => calls.push("fallback"),
  }));

  assert.deepEqual(calls, ["stop", "clear", "dispose", "fallback"]);
});

test("renderer failure notification errors cannot escape or undo completed cleanup", () => {
  const calls = [];
  const drawRef = { current: () => {} };

  assert.doesNotThrow(() => failBiiRenderer({
    stopLoop: () => calls.push("stop"),
    drawRef,
    disposeResources: () => calls.push("dispose"),
    markFailed: () => { calls.push("fallback"); throw new Error("state notification failed"); },
  }));

  assert.deepEqual(calls, ["stop", "dispose", "fallback"]);
  assert.equal(drawRef.current, null);
});
