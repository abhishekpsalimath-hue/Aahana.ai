import test from "node:test";
import assert from "node:assert/strict";
import { createBlackHoleLensingProfile } from "./black-hole-lensing-profile.mjs";

test("provides a detailed photon-ring profile for desktop", () => {
  const profile = createBlackHoleLensingProfile();
  assert.equal(profile.photonRingSegments, 144);
  assert.equal(profile.outerRingSegments, 96);
  assert.ok(profile.photonRingRadius > 1.28);
  assert.ok(profile.outerRingRadius > profile.photonRingRadius);
  assert.ok(profile.intensity > 0.7);
});

test("reduces ring geometry and intensity for compact devices", () => {
  const desktop = createBlackHoleLensingProfile();
  const compact = createBlackHoleLensingProfile({ compact: true });
  assert.ok(compact.photonRingSegments < desktop.photonRingSegments);
  assert.ok(compact.outerRingSegments < desktop.outerRingSegments);
  assert.ok(compact.intensity < desktop.intensity);
  assert.ok(compact.photonRingTubeRadius < desktop.photonRingTubeRadius);
});

test("clamps unsafe event-horizon dimensions to a finite bounded profile", () => {
  const small = createBlackHoleLensingProfile({ eventHorizonRadius: -100 });
  const large = createBlackHoleLensingProfile({ eventHorizonRadius: 100 });
  const invalid = createBlackHoleLensingProfile({ eventHorizonRadius: Number.NaN });
  assert.equal(small.photonRingRadius, 0.669);
  assert.equal(large.photonRingRadius, 2.676);
  assert.equal(invalid.photonRingRadius, 1.4272);
  for (const profile of [small, large, invalid]) {
    for (const value of Object.values(profile)) {
      assert.ok(Number.isFinite(value));
      assert.ok(value > 0);
    }
  }
});

test("returns an immutable geometry profile", () => {
  const profile = createBlackHoleLensingProfile();
  assert.equal(Object.isFrozen(profile), true);
  assert.throws(() => { profile.intensity = 10; }, TypeError);
});
