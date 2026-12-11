import test from "node:test";
import assert from "node:assert/strict";
import { shouldScheduleUniverseFrame } from "./frame-policy.mjs";

test("animates the visible scene when motion is allowed", () => {
  assert.equal(shouldScheduleUniverseFrame(), true);
});

test("keeps a static render for reduced-motion preferences", () => {
  assert.equal(shouldScheduleUniverseFrame({ reducedMotion: true }), false);
});

test("does not animate when the scene is outside the viewport", () => {
  assert.equal(shouldScheduleUniverseFrame({ visible: false }), false);
});

test("does not animate while the document is hidden", () => {
  assert.equal(shouldScheduleUniverseFrame({ documentHidden: true }), false);
});

test("does not animate after WebGL context loss", () => {
  assert.equal(shouldScheduleUniverseFrame({ contextLost: true }), false);
});

test("does not animate after teardown", () => {
  assert.equal(shouldScheduleUniverseFrame({ disposed: true }), false);
});
