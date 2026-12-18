import test from "node:test";
import assert from "node:assert/strict";
import { BII_STATES } from "./bii-state.mjs";
import { BII_MOTION_PROFILES, getBiiMotionProfile } from "./bii-motion.mjs";

test("every Bii interaction state has a deliberate motion and expression profile", () => {
  for (const state of BII_STATES) {
    const profile = BII_MOTION_PROFILES[state];
    assert.ok(profile, `missing profile for ${state}`);
    assert.equal(typeof profile.movement, "string");
    assert.equal(typeof profile.expression, "string");
    assert.ok(["none", "low", "medium"].includes(profile.intensity));
    assert.ok(profile.durationMs >= 0);
  }
});

test("research, creation, and execution have distinct movement language", () => {
  assert.notEqual(BII_MOTION_PROFILES.researching.movement, BII_MOTION_PROFILES.creating.movement);
  assert.notEqual(BII_MOTION_PROFILES.creating.movement, BII_MOTION_PROFILES.executing.movement);
  assert.notEqual(BII_MOTION_PROFILES.researching.movement, BII_MOTION_PROFILES.executing.movement);
});

test("reduced motion produces a static profile without changing expression", () => {
  for (const state of BII_STATES) {
    const reduced = getBiiMotionProfile(state, { reducedMotion: true });
    assert.equal(reduced.movement, "static");
    assert.equal(reduced.intensity, "none");
    assert.equal(reduced.durationMs, 0);
    assert.equal(reduced.expression, BII_MOTION_PROFILES[state].expression);
  }
});

test("unknown states safely fall back to idle motion", () => {
  assert.deepEqual(getBiiMotionProfile("not-a-state"), BII_MOTION_PROFILES.idle);
});
