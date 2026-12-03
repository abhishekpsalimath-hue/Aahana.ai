import test from "node:test";
import assert from "node:assert/strict";
import { getWavelengthStretchFactor, getIllustrativeSourceOpacity } from "./cosmic-redshift.mjs";

test("redshift stretches wavelength by exactly one plus z", () => {
  assert.equal(getWavelengthStretchFactor(0), 1);
  assert.equal(getWavelengthStretchFactor(1), 2);
  assert.equal(getWavelengthStretchFactor(3), 4);
  assert.equal(getWavelengthStretchFactor(6), 7);
});

test("rejects invalid redshift inputs", () => {
  for (const value of [-1, NaN, Infinity, "3", null]) {
    assert.equal(getWavelengthStretchFactor(value), null);
    assert.equal(getIllustrativeSourceOpacity(value), null);
  }
});

test("keeps the illustrative source visible without presenting opacity as physical flux", () => {
  assert.equal(getIllustrativeSourceOpacity(0), 1);
  assert.equal(getIllustrativeSourceOpacity(3), 0.64);
  assert.equal(getIllustrativeSourceOpacity(6), 0.28);
  assert.equal(getIllustrativeSourceOpacity(20), 0.18);
});
