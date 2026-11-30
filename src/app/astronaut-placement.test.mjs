import test from "node:test";
import assert from "node:assert/strict";
import { ASTRONAUT_ASPECT_RATIO, ASTRONAUT_MOVE_INTERVAL_MS, ASTRONAUT_POSITION_TRANSITION_MS, getAstronautPlacement } from "./astronaut-placement.mjs";

test("mobile portrait placement stays inside visual viewport safe areas", () => {
  const placement = getAstronautPlacement({
    viewportWidth: 390,
    viewportHeight: 620,
    offsetTop: 24,
    mobile: true,
    random: () => 1,
  });
  assert.equal(placement.width, 128);
  assert.equal(placement.visible, true);
  assert.equal(placement.height, 128 * ASTRONAUT_ASPECT_RATIO);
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
  assert.equal(placement.visible, true);
  assert.ok(placement.left + placement.width <= 1430);
  assert.ok(placement.top + placement.height <= 900 - 144 + 1);
});

test("placement is deterministic at both random boundaries", () => {
  const min = getAstronautPlacement({ viewportWidth: 390, viewportHeight: 700, mobile: true, random: () => 0 });
  const max = getAstronautPlacement({ viewportWidth: 390, viewportHeight: 700, mobile: true, random: () => 1 });
  assert.equal(min.left, 10);
  assert.equal(max.left, 252);
  assert.ok(max.top >= min.top);
});

test("chooses horizontal and vertical positions independently", () => {
  const samples = [0, 1];
  const placement = getAstronautPlacement({
    viewportWidth: 390,
    viewportHeight: 700,
    offsetTop: 24,
    mobile: true,
    random: () => samples.shift(),
  });
  assert.equal(placement.left, 10);
  assert.equal(placement.top, Math.round(24 + 76 + Math.max(0, 24 + 700 - (24 + 76) - placement.height - 108)));
});

test("hides the companion when a mobile keyboard leaves no safe vertical space", () => {
  const placement = getAstronautPlacement({
    viewportWidth: 390,
    viewportHeight: 250,
    offsetTop: 0,
    mobile: true,
    random: () => 0.5,
  });
  assert.equal(placement.visible, false);
  assert.ok(placement.width < 44);
});

test("rejects non-finite random placement samples", () => {
  assert.throws(() => getAstronautPlacement({
    viewportWidth: 390, viewportHeight: 700, mobile: true, random: () => Number.NaN,
  }), TypeError);
});

test("invalid viewport geometry fails closed", () => {
  assert.throws(() => getAstronautPlacement({ viewportWidth: 0, viewportHeight: 500 }), TypeError);
  assert.throws(() => getAstronautPlacement({ viewportWidth: 500, viewportHeight: 500, offsetTop: -1 }), TypeError);
});


test("astronaut waits for its flight transition to finish before choosing another destination", () => {
  assert.ok(ASTRONAUT_MOVE_INTERVAL_MS > ASTRONAUT_POSITION_TRANSITION_MS);
  assert.equal(ASTRONAUT_MOVE_INTERVAL_MS - ASTRONAUT_POSITION_TRANSITION_MS, 2000);
});
