/**
 * Screen-space-aware distribution for Aahana's foreground planetary systems.
 * Positions are intentionally spread across X, Y and depth so separate worlds
 * do not collapse into one visual cluster when the Assistant first opens.
 */
const point = (x, y, z) => Object.freeze([x, y, z]);

export const UNIVERSE_CELESTIAL_LAYOUT = Object.freeze({
  planetA: point(-17, 8, -24),
  planetB: point(18, 6, -38),
  planetC: point(-16, -9, -39),
  planetD: point(16, -10, -27),
  planetE: point(-5, 13, -55),
  planetF: point(5, -13, -56),
  moonB: point(15.8, 7.3, -34),
  moonC: point(-12, -6, -37),
  moonD: point(12, -7, -25),
  remoteSystem: point(0, 0, -76),
});

export const UNIVERSE_PLANET_SURFACE_STYLES = Object.freeze({
  planetA: 0,
  planetB: 1,
  planetC: 6,
  planetD: 7,
  planetE: 2,
  planetF: 3,
  planetG: 4,
  planetH: 5,
});

/** Keep the full planetary field inside the narrower mobile camera frustum. */
export function getUniverseCelestialPosition(name, { compact = false } = {}) {
  const position = UNIVERSE_CELESTIAL_LAYOUT[name];
  if (!position) throw new RangeError(`Unknown celestial layout key: ${name}`);
  return compact ? Object.freeze([position[0] * 0.48, position[1], position[2]]) : position;
}

export const UNIVERSE_PLANET_RADII = Object.freeze({
  planetA: 1.18,
  planetB: 1.7,
  planetC: 2.15,
  planetD: 2.75,
  planetE: 0.96,
  planetF: 1.08,
});
