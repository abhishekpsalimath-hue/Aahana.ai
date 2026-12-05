import test from "node:test";
import assert from "node:assert/strict";
import { createAssessmentRecord, validateAssessmentScope } from "./assessment-scope.mjs";

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const expiry = new Date(NOW + 7 * 86400000).toISOString();
const validScope = () => ({
  authorized: true,
  authorizationNote: "I own these assets and authorize this assessment.",
  assets: ["example.com", "app.example.com"],
  expiresAt: expiry,
});

test("accepts an explicit, time-limited exact-host authorization scope", () => {
  const result = validateAssessmentScope(validScope(), NOW);
  assert.equal(result.valid, true);
  assert.deepEqual(result.normalized.assets, ["example.com", "app.example.com"]);
  assert.equal(result.normalized.executionEnabled, false);
  assert.equal(result.normalized.expiresAt, expiry);
});

test("rejects missing consent, weak authorization notes and unsupported scope keys", () => {
  const cases = [
    { ...validScope(), authorized: false },
    { ...validScope(), authorizationNote: "yes" },
    { ...validScope(), unexpected: "privileged" },
  ];
  for (const scope of cases) {
    assert.equal(validateAssessmentScope(scope, NOW).valid, false);
  }
});

test("rejects wildcard, URL, IP and duplicate assets", () => {
  for (const asset of ["*.example.com", "https://example.com/path", "192.0.2.1"]) {
    const result = validateAssessmentScope({ ...validScope(), assets: [asset] }, NOW);
    assert.equal(result.valid, false, asset);
  }
  assert.equal(validateAssessmentScope({ ...validScope(), assets: ["example.com", "example.com"] }, NOW).valid, false);
});

test("rejects expired and overlong authorization windows", () => {
  const expired = new Date(NOW - 1000).toISOString();
  const tooLong = new Date(NOW + 31 * 86400000).toISOString();
  assert.equal(validateAssessmentScope({ ...validScope(), expiresAt: expired }, NOW).valid, false);
  assert.equal(validateAssessmentScope({ ...validScope(), expiresAt: tooLong }, NOW).valid, false);
});

test("creates a frozen, non-executing assessment record only for valid scope", () => {
  const result = createAssessmentRecord(validScope(), {
    assessmentId: "shield-review-1",
    now: NOW,
  });
  assert.equal(result.ok, true);
  assert.equal(result.record.networkActivity, false);
  assert.equal(result.record.findings.length, 0);
  assert.equal(result.record.scope.executionEnabled, false);
  assert.equal(Object.isFrozen(result.record), true);
  assert.equal(createAssessmentRecord({ ...validScope(), authorized: false }, {
    assessmentId: "shield-review-2",
    now: NOW,
  }).ok, false);
});
