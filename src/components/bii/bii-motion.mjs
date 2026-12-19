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
