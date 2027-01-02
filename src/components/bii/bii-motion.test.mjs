import test from "node:test";
import assert from "node:assert/strict";
import { BII_STATES } from "./bii-state.mjs";
import { BII_EXPRESSION_PRESETS, BII_MOTION_PROFILES, getBiiExpressionPose, getBiiMotionProfile, getBiiMotionFrame } from "./bii-motion.mjs";

test("Bii provides all twelve approved facial expressions with bounded facial controls", () => {
  const expected = ["happy", "excited", "curious", "thinking", "focused", "surprised", "winking", "laughing", "relaxed", "loving", "proud", "sleepy"];
  assert.deepEqual(Object.keys(BII_EXPRESSION_PRESETS), expected);
  for (const expression of expected) {
    const pose = getBiiExpressionPose(expression);
    for (const value of Object.values(pose)) assert.equal(Number.isFinite(value), true);
    assert.ok(pose.leftEyeScale >= 0 && pose.leftEyeScale <= 1.25);
    assert.ok(pose.rightEyeScale >= 0 && pose.rightEyeScale <= 1.25);
    assert.ok(pose.mouthScaleX > 0 && pose.mouthScaleX <= 1.3);
    assert.ok(pose.mouthScaleY > 0 && pose.mouthScaleY <= 1.7);
    assert.ok(pose.cheekOpacity >= 0 && pose.cheekOpacity <= 1);
  }
  assert.ok(getBiiExpressionPose("winking").leftEyeScale < getBiiExpressionPose("winking").rightEyeScale);
  assert.equal(getBiiExpressionPose("unknown"), BII_EXPRESSION_PRESETS.relaxed);
});

test("live Bii states select deliberate facial expressions", () => {
  const expected = {
    idle: "relaxed", wake: "curious", listening: "loving", thinking: "thinking",
    researching: "curious", creating: "excited", executing: "focused",
    success: "proud", recovery: "surprised", rest: "sleepy",
  };
  for (const [state, expression] of Object.entries(expected)) {
    assert.equal(getBiiMotionFrame(state, 0.5).expression, expression);
  }
});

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

test("3D pose frames distinguish research, creation, execution, success and recovery", async () => {
  const { getBiiMotionFrame } = await import("./bii-motion.mjs");
  const states = ["researching", "creating", "executing", "success", "recovery"];
  const frames = states.map((state) => getBiiMotionFrame(state, 0.7));
  assert.equal(new Set(frames.map((frame) => frame.wingSpeed)).size, states.length);
  assert.notDeepEqual(frames[0], frames[1]);
  assert.notDeepEqual(frames[1], frames[2]);
  assert.notDeepEqual(frames[3], frames[4]);
});

test("reduced-motion and resting poses are static and keep the intended resting expression", async () => {
  const { getBiiMotionFrame } = await import("./bii-motion.mjs");
  for (const state of BII_STATES) {
    const frame = getBiiMotionFrame(state, 4.2, { reducedMotion: true });
    assert.equal(frame.x, 0);
    assert.equal(frame.y, 0);
    assert.equal(frame.z, 0);
    assert.equal(frame.rotationX, 0);
    assert.equal(frame.rotationY, 0);
    assert.equal(frame.rotationZ, 0);
    assert.equal(frame.wingAmplitude, 0);
  }
  assert.equal(getBiiMotionFrame("rest", 2).eyeScaleY, 0.025);
});

test("antennae sway gently during motion and remain still for reduced motion and rest", async () => {
  const { getBiiMotionFrame } = await import("./bii-motion.mjs");
  const idle = getBiiMotionFrame("idle", 1.2);
  const later = getBiiMotionFrame("idle", 2.1);
  assert.notEqual(idle.antennaSway, later.antennaSway);
  assert.ok(Math.abs(idle.antennaSway) <= 0.028);
  assert.equal(getBiiMotionFrame("idle", 1.2, { reducedMotion: true }).antennaSway, 0);
  assert.equal(getBiiMotionFrame("rest", 1.2).antennaSway, 0);
});

test("3D motion frames stay finite and bounded for invalid timestamps and all states", async () => {
  const { getBiiMotionFrame } = await import("./bii-motion.mjs");
  for (const state of BII_STATES) {
    const frame = getBiiMotionFrame(state, Number.NaN);
    for (const value of Object.values(frame)) { if (typeof value === "number") assert.equal(Number.isFinite(value), true); }
    assert.ok(Math.abs(frame.x) <= 0.1);
    assert.ok(Math.abs(frame.y) <= 0.1);
    assert.ok(Math.abs(frame.z) <= 0.05);
    assert.ok(frame.wingAmplitude <= 0.5);
    assert.ok(frame.breathing >= 0);
    assert.ok(frame.breathing <= 0.012);
  }
  assert.equal(getBiiMotionFrame("idle", 1, { reducedMotion: true }).breathing, 0);
  assert.equal(getBiiMotionFrame("rest", 1).breathing, 0);
});


test("wing articulation adds a bounded secondary roll and stays still at rest", async () => {
  const { getBiiMotionFrame } = await import("./bii-motion.mjs");
  for (const state of BII_STATES) {
    const frame = getBiiMotionFrame(state, 1.7);
    assert.ok(Math.abs(frame.wingPitch) <= 0.08);
    if (state === "rest") assert.equal(frame.wingPitch, 0);
    const reduced = getBiiMotionFrame(state, 1.7, { reducedMotion: true });
    assert.equal(reduced.wingPitch, 0);
  }
  const first = getBiiMotionFrame("idle", 0.4).wingPitch;
  const second = getBiiMotionFrame("idle", 1.1).wingPitch;
  assert.notEqual(first, second);
});
