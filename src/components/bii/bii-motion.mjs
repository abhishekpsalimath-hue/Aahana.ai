export const BII_MOTION_PROFILES = Object.freeze({
  idle: Object.freeze({ movement: "hover", intensity: "low", expression: "neutral", durationMs: 3600 }),
  wake: Object.freeze({ movement: "arrive", intensity: "medium", expression: "curious", durationMs: 900 }),
  listening: Object.freeze({ movement: "steady-hover", intensity: "low", expression: "attentive", durationMs: 1800 }),
  thinking: Object.freeze({ movement: "gentle-orbit", intensity: "low", expression: "focused", durationMs: 2400 }),
  researching: Object.freeze({ movement: "exploratory-arc", intensity: "medium", expression: "curious", durationMs: 2100 }),
  creating: Object.freeze({ movement: "creative-spiral", intensity: "medium", expression: "inspired", durationMs: 1900 }),
  executing: Object.freeze({ movement: "forward-flight", intensity: "medium", expression: "determined", durationMs: 1500 }),
  success: Object.freeze({ movement: "soft-bounce", intensity: "low", expression: "pleased", durationMs: 1100 }),
  recovery: Object.freeze({ movement: "settle", intensity: "low", expression: "concerned", durationMs: 1400 }),
  rest: Object.freeze({ movement: "fold-and-rest", intensity: "none", expression: "resting", durationMs: 0 }),
});

export const BII_EXPRESSION_PRESETS = Object.freeze({
  happy: Object.freeze({ leftEyeScale: 0.94, rightEyeScale: 0.94, leftEyeOffsetY: 0, rightEyeOffsetY: 0, browLift: 0.015, leftBrowTilt: 0, rightBrowTilt: 0, mouthScaleX: 1.12, mouthScaleY: 1.18, cheekOpacity: 0.62 }),
  excited: Object.freeze({ leftEyeScale: 1.08, rightEyeScale: 1.08, leftEyeOffsetY: 0.015, rightEyeOffsetY: 0.015, browLift: 0.075, leftBrowTilt: 0.04, rightBrowTilt: -0.04, mouthScaleX: 1.22, mouthScaleY: 1.42, cheekOpacity: 0.68 }),
  curious: Object.freeze({ leftEyeScale: 1.08, rightEyeScale: 1.08, leftEyeOffsetY: 0.012, rightEyeOffsetY: 0.012, browLift: 0.065, leftBrowTilt: -0.035, rightBrowTilt: 0.035, mouthScaleX: 0.86, mouthScaleY: 0.82, cheekOpacity: 0.4 }),
  thinking: Object.freeze({ leftEyeScale: 0.82, rightEyeScale: 0.82, leftEyeOffsetY: -0.015, rightEyeOffsetY: -0.015, browLift: -0.025, leftBrowTilt: -0.1, rightBrowTilt: 0.035, mouthScaleX: 0.8, mouthScaleY: 0.72, cheekOpacity: 0.34 }),
  focused: Object.freeze({ leftEyeScale: 0.78, rightEyeScale: 0.78, leftEyeOffsetY: -0.02, rightEyeOffsetY: -0.02, browLift: -0.045, leftBrowTilt: -0.035, rightBrowTilt: 0.035, mouthScaleX: 0.72, mouthScaleY: 0.62, cheekOpacity: 0.3 }),
  surprised: Object.freeze({ leftEyeScale: 1.22, rightEyeScale: 1.22, leftEyeOffsetY: 0.025, rightEyeOffsetY: 0.025, browLift: 0.13, leftBrowTilt: 0, rightBrowTilt: 0, mouthScaleX: 0.72, mouthScaleY: 1.55, cheekOpacity: 0.42 }),
  winking: Object.freeze({ leftEyeScale: 0.08, rightEyeScale: 0.98, leftEyeOffsetY: -0.01, rightEyeOffsetY: 0, browLift: 0.035, leftBrowTilt: 0.06, rightBrowTilt: -0.025, mouthScaleX: 1.1, mouthScaleY: 1.08, cheekOpacity: 0.6 }),
  laughing: Object.freeze({ leftEyeScale: 0.2, rightEyeScale: 0.2, leftEyeOffsetY: -0.015, rightEyeOffsetY: -0.015, browLift: 0.045, leftBrowTilt: 0.025, rightBrowTilt: -0.025, mouthScaleX: 1.25, mouthScaleY: 1.65, cheekOpacity: 0.72 }),
  relaxed: Object.freeze({ leftEyeScale: 0.88, rightEyeScale: 0.88, leftEyeOffsetY: -0.005, rightEyeOffsetY: -0.005, browLift: 0, leftBrowTilt: 0, rightBrowTilt: 0, mouthScaleX: 1, mouthScaleY: 0.92, cheekOpacity: 0.38 }),
  loving: Object.freeze({ leftEyeScale: 0.92, rightEyeScale: 0.92, leftEyeOffsetY: 0, rightEyeOffsetY: 0, browLift: 0.025, leftBrowTilt: 0.025, rightBrowTilt: -0.025, mouthScaleX: 1.14, mouthScaleY: 1.18, cheekOpacity: 0.78 }),
  proud: Object.freeze({ leftEyeScale: 0.9, rightEyeScale: 0.9, leftEyeOffsetY: 0.005, rightEyeOffsetY: 0.005, browLift: 0.045, leftBrowTilt: -0.02, rightBrowTilt: 0.02, mouthScaleX: 1.08, mouthScaleY: 1.12, cheekOpacity: 0.48 }),
  sleepy: Object.freeze({ leftEyeScale: 0.18, rightEyeScale: 0.18, leftEyeOffsetY: -0.025, rightEyeOffsetY: -0.025, browLift: -0.035, leftBrowTilt: 0, rightBrowTilt: 0, mouthScaleX: 0.8, mouthScaleY: 0.58, cheekOpacity: 0.28 }),
});

const BII_STATE_EXPRESSIONS = Object.freeze({
  idle: "relaxed",
  wake: "curious",
  listening: "loving",
  thinking: "thinking",
  researching: "curious",
  creating: "excited",
  executing: "focused",
  success: "proud",
  recovery: "surprised",
  rest: "sleepy",
});

export function getBiiExpressionPose(expression) {
  return BII_EXPRESSION_PRESETS[expression] ?? BII_EXPRESSION_PRESETS.relaxed;
}

export function getBiiMotionProfile(state, { reducedMotion = false } = {}) {
  const profile = BII_MOTION_PROFILES[state] ?? BII_MOTION_PROFILES.idle;
  if (!reducedMotion) return profile;
  return Object.freeze({
    ...profile,
    movement: "static",
    intensity: "none",
    durationMs: 0,
  });
}

export function getBiiMotionFrame(state, elapsedSeconds, { reducedMotion = false } = {}) {
  const safeState = Object.hasOwn(BII_MOTION_PROFILES, state) ? state : "idle";
  const time = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  const sin = Math.sin;
  const cos = Math.cos;
  const frame = {
    x: 0,
    y: 0,
    z: 0,
    rotationX: 0,
    rotationY: 0,
    rotationZ: 0,
    wingSpeed: 0,
    wingAmplitude: 0,
    wingPitch: 0,
    antennaSway: 0,
    breathing: 0,
    eyeY: safeState === "thinking" || safeState === "researching" || safeState === "executing" ? 0.31 : 0.28,
    eyeScaleY: safeState === "rest" ? 0.025 : 0.09,
    expression: BII_STATE_EXPRESSIONS[safeState] ?? "relaxed",
  };

  if (reducedMotion || safeState === "rest") return Object.freeze(frame);

  // Antennae respond with a restrained, slow sway rather than a mechanical wag.
  frame.antennaSway = sin(time * 1.15) * 0.028;
  // Quiet thorax breathing adds life without a visible squash-and-stretch effect.
  frame.breathing = 0.006 + (sin(time * 1.35) + 1) * 0.003;

  switch (safeState) {
    case "wake":
      frame.y = 0.045 + Math.abs(sin(time * 3.2)) * 0.055;
      frame.rotationY = sin(time * 1.8) * 0.07;
      frame.wingSpeed = 9;
      frame.wingAmplitude = 0.32;
      break;
    case "listening":
      frame.y = sin(time * 2.1) * 0.022;
      frame.rotationZ = sin(time * 0.9) * 0.012;
      frame.wingSpeed = 5;
      frame.wingAmplitude = 0.1;
      break;
    case "thinking":
      frame.y = sin(time * 1.45) * 0.032;
      frame.rotationY = sin(time * 0.72) * 0.14;
      frame.rotationZ = cos(time * 0.8) * 0.025;
      frame.wingSpeed = 3.2;
      frame.wingAmplitude = 0.13;
      break;
    case "researching":
      frame.x = sin(time * 0.82) * 0.085;
      frame.y = sin(time * 1.65) * 0.042;
      frame.rotationY = sin(time * 0.82) * 0.2;
      frame.rotationZ = cos(time * 1.1) * 0.04;
      frame.wingSpeed = 8.5;
      frame.wingAmplitude = 0.34;
      break;
    case "creating":
      frame.x = sin(time * 2.15) * 0.045;
      frame.y = sin(time * 2.4) * 0.052;
      frame.rotationY = sin(time * 2.05) * 0.18;
      frame.rotationZ = cos(time * 2.4) * 0.055;
      frame.wingSpeed = 12;
      frame.wingAmplitude = 0.48;
      break;
    case "executing":
      frame.z = sin(time * 1.8) * 0.045;
      frame.y = sin(time * 2.2) * 0.022;
      frame.rotationX = -0.045;
      frame.rotationY = sin(time * 0.7) * 0.045;
      frame.wingSpeed = 10;
      frame.wingAmplitude = 0.38;
      break;
    case "success":
      frame.y = Math.abs(sin(time * 3.1)) * 0.075;
      frame.rotationZ = sin(time * 3.1) * 0.025;
      frame.wingSpeed = 7;
      frame.wingAmplitude = 0.2;
      break;
    case "recovery":
      frame.y = sin(time * 1.05) * 0.014;
      frame.rotationZ = sin(time * 0.68) * 0.018;
      frame.wingSpeed = 2.4;
      frame.wingAmplitude = 0.06;
      break;
    default:
      frame.y = sin(time * 1.25) * 0.032;
      frame.rotationY = sin(time * 0.52) * 0.05;
      frame.wingSpeed = 3.8;
      frame.wingAmplitude = 0.14;
  }

  // A slower secondary roll makes the wing membranes tilt through the beat instead of hinging like paddles.
  frame.wingPitch = sin(time * Math.max(1, frame.wingSpeed) * 0.48 + 0.7) * frame.wingAmplitude * 0.16;

  return Object.freeze(frame);
}
