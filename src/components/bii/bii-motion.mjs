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
