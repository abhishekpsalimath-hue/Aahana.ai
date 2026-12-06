import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../app/learn/interactive-3d-world.jsx", import.meta.url), "utf8");

test("Student Mode 3D scene respects reduced motion and pauses hidden-tab animation", () => {
  assert.match(source, /prefers-reduced-motion: reduce/);
  assert.match(source, /document\.addEventListener\("visibilitychange", onVisibilityChange\)/);
  assert.match(source, /motionQuery\?\.addEventListener\?\.\("change", onMotionChange\)/);
  assert.match(source, /document\.removeEventListener\("visibilitychange", onVisibilityChange\)/);
  assert.match(source, /motionQuery\?\.removeEventListener\?\.\("change", onMotionChange\)/);
});

test("Mini3DModel retains one renderer across rotation and zoom state updates", () => {
  assert.match(source, /const viewRef = useRef\(\{ rotation, zoom \}\)/);
  assert.match(source, /const renderRef = useRef\(null\)/);
  assert.match(source, /\}, \[modelId\]\)/);
  assert.doesNotMatch(source, /\}, \[modelId, rotation, zoom\]\)/);
});
