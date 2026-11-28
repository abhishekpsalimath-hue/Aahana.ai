import test from "node:test";
import assert from "node:assert/strict";
import { ASTRONAUT_ASPECT_RATIO, getAstronautPlacement } from "./astronaut-placement.mjs";

test("mobile portrait placement stays inside visual viewport safe areas", () => {
  const placement = getAstronautPlacement({
    viewportWidth: 390,
    viewportHeight: 620,
    offsetTop: 24,
    mobile: true,
    random: () => 1,
  });
  assert.equal(placement.width, 68);
  assert.equal(placement.height, 68 * ASTRONAUT_ASPECT_RATIO);
  assert.ok(placement.left + placement.width <= 390 - 10);
  assert.ok(placement.top + placement.height <= 24 + 620 - 108 + 1);
  assert.ok(placement.top >= 24 + 76);
});

test("desktop placement scales within its viewport and respects composer reserve", () => {
  const placement = getAstronautPlacement({
    viewportWidth: 1440,
    viewportHeight: 900,
    mobile: false,
    random: () => 1,
  });
  assert.equal(placement.width, 112);
  assert.ok(placement.left + placement.width <= 1430);
  assert.ok(placement.top + placement.height <= 900 - 144 + 1);
});

test("placement is deterministic at both random boundaries", () => {
  const min = getAstronautPlacement({ viewportWidth: 390, viewportHeight: 700, mobile: true, random: () => 0 });
  const max = getAstronautPlacement({ viewportWidth: 390, viewportHeight: 700, mobile: true, random: () => 1 });
  assert.equal(min.left, 10);
  assert.equal(max.left, 312);
  assert.ok(max.top >= min.top);
});

test("invalid viewport geometry fails closed", () => {
  assert.throws(() => getAstronautPlacement({ viewportWidth: 0, viewportHeight: 500 }), TypeError);
  assert.throws(() => getAstronautPlacement({ viewportWidth: 500, viewportHeight: 500, offsetTop: -1 }), TypeError);
});
