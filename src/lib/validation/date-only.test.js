import test from "node:test";
import assert from "node:assert/strict";
import { isValidDateOnly } from "./date-only.js";

test("accepts valid calendar dates", () => {
  assert.equal(isValidDateOnly("2026-12-06"), true);
  assert.equal(isValidDateOnly("2024-02-29"), true);
});

test("rejects impossible and normalized dates", () => {
  for (const value of ["2026-02-29", "2026-04-31", "2026-13-01", "2026-00-10", "2026-12-00"]) {
    assert.equal(isValidDateOnly(value), false, value);
  }
});

test("rejects non-date and non-string values", () => {
  for (const value of ["2026-1-01", "2026-01-1", "2026-01-01T00:00:00Z", "", null, 20261206]) {
    assert.equal(isValidDateOnly(value), false);
  }
});
