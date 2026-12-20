import test from "node:test";
import assert from "node:assert/strict";
import { validateAssessmentScope, createAssessmentRecord } from "../src/lib/shield/assessment-scope.mjs";

const NOW = Date.parse("2026-01-01T00:00:00.000Z");
const validScope = () => ({
  authorized: true,
  authorizationNote: "I own this domain and authorize this bounded review.",
  assets: ["example.com"],
  expiresAt: new Date(NOW + 86400000).toISOString(),
});

test("accepts a valid exact-hostname scope and disables execution", () => {
  const result = validateAssessmentScope(validScope(), NOW);
  assert.equal(result.valid, true);
  assert.deepEqual(result.normalized.assets, ["example.com"]);
  assert.equal(result.normalized.executionEnabled, false);
  assert.equal(Object.isFrozen(result.normalized), true);
  assert.equal(Object.isFrozen(result.normalized.assets), true);
});

test("rejects inherited authorization fields", () => {
  const scope = Object.assign(Object.create({ authorized: true }), {
    authorizationNote: "I own this domain and authorize this bounded review.",
    assets: ["example.com"],
    expiresAt: new Date(NOW + 86400000).toISOString(),
  });
  assert.equal(validateAssessmentScope(scope, NOW).valid, false);
});

test("rejects own accessors without invoking them", () => {
  let invoked = false;
  const scope = validScope();
  Object.defineProperty(scope, "authorized", { enumerable: true, get() { invoked = true; return true; } });
  assert.equal(validateAssessmentScope(scope, NOW).valid, false);
  assert.equal(invoked, false);
});

test("rejects symbol and non-enumerable unsupported keys", () => {
  const withSymbol = validScope();
  withSymbol[Symbol("extra")] = "x";
  assert.equal(validateAssessmentScope(withSymbol, NOW).valid, false);
  const nonEnumerable = validScope();
  Object.defineProperty(nonEnumerable, "hidden", { value: true });
  assert.equal(validateAssessmentScope(nonEnumerable, NOW).valid, false);
});

test("hostile proxy reflection traps fail closed", () => {
  for (const trap of ["ownKeys", "getPrototypeOf", "getOwnPropertyDescriptor"]) {
    const proxy = new Proxy(validScope(), { [trap]() { throw new Error("hostile trap"); } });
    assert.doesNotThrow(() => validateAssessmentScope(proxy, NOW));
    assert.equal(validateAssessmentScope(proxy, NOW).valid, false);
  }
});

test("rejects sparse, accessor, extended and non-standard asset arrays", () => {
  const sparse = validScope(); sparse.assets = new Array(1);
  assert.equal(validateAssessmentScope(sparse, NOW).valid, false);
  const accessor = validScope();
  Object.defineProperty(accessor.assets, "0", { enumerable: true, configurable: true, get() { throw new Error("must not run"); } });
  assert.equal(validateAssessmentScope(accessor, NOW).valid, false);
  const extended = validScope(); extended.assets.extra = "example.org";
  assert.equal(validateAssessmentScope(extended, NOW).valid, false);
  const unusual = validScope(); unusual.assets = Object.setPrototypeOf(["example.com"], {});
  assert.equal(validateAssessmentScope(unusual, NOW).valid, false);
  let lengthGetterInvoked = false;
  const proxied = validScope();
  proxied.assets = new Proxy(["example.com"], { get(target, key, receiver) { if (key === "length") lengthGetterInvoked = true; return Reflect.get(target, key, receiver); } });
  assert.equal(validateAssessmentScope(proxied, NOW).valid, true);
  assert.equal(lengthGetterInvoked, false);
});

test("rejects duplicate hosts, wildcard hosts and expired scopes", () => {
  const duplicate = validScope(); duplicate.assets = ["example.com", "EXAMPLE.COM"];
  assert.equal(validateAssessmentScope(duplicate, NOW).valid, false);
  const wildcard = validScope(); wildcard.assets = ["*.example.com"];
  assert.equal(validateAssessmentScope(wildcard, NOW).valid, false);
  const expired = validScope(); expired.expiresAt = new Date(NOW - 1).toISOString();
  assert.equal(validateAssessmentScope(expired, NOW).valid, false);
});

test("rejects non-RFC3339 and impossible calendar expiry timestamps", () => {
  for (const value of ["tomorrow", "2026-02-30T00:00:00.000Z", "2026-01-02 00:00:00Z", "2026-01-02T24:00:00Z"]) {
    const scope = validScope();
    scope.expiresAt = value;
    assert.equal(validateAssessmentScope(scope, NOW).valid, false, value);
  }
});

test("creates a frozen, non-executing assessment record", () => {
  const result = createAssessmentRecord(validScope(), { assessmentId: "assessment_1", now: NOW });
  assert.equal(result.ok, true);
  assert.equal(result.record.networkActivity, false);
  assert.equal(result.record.scope.executionEnabled, false);
  assert.equal(Object.isFrozen(result.record), true);
});

test("rejects non-RFC3339 and impossible calendar creation timestamps", () => {
  for (const createdAt of ["yesterday", "2026-02-30T00:00:00.000Z", "2026-01-01 00:00:00Z"]) {
    const result = createAssessmentRecord(validScope(), { assessmentId: "assessment_1", createdAt, now: NOW });
    assert.equal(result.ok, false, createdAt);
  }
});

test("rejects assessment option getters without invoking them", () => {
  let invoked = false;
  const options = { assessmentId: "assessment_1", now: NOW };
  Object.defineProperty(options, "createdAt", { enumerable: true, get() { invoked = true; return undefined; } });
  const result = createAssessmentRecord(validScope(), options);
  assert.equal(result.ok, false);
  assert.equal(invoked, false);
});

test("rejects inherited and hostile assessment options", () => {
  const inherited = Object.assign(Object.create({ assessmentId: "assessment_1" }), { now: NOW });
  assert.equal(createAssessmentRecord(validScope(), inherited).ok, false);
  const hostile = new Proxy({ assessmentId: "assessment_1", now: NOW }, { ownKeys() { throw new Error("hostile options"); } });
  assert.doesNotThrow(() => createAssessmentRecord(validScope(), hostile));
  assert.equal(createAssessmentRecord(validScope(), hostile).ok, false);
});

test("accepts RFC3339 timezone offsets and normalizes expiry to UTC", () => {
  const scope = validScope();
  scope.expiresAt = "2026-01-02T06:30:00+05:30";
  const result = validateAssessmentScope(scope, NOW);
  assert.equal(result.valid, true);
  assert.equal(result.normalized.expiresAt, "2026-01-02T01:00:00.000Z");
});

test("rejects invalid RFC3339 timezone offsets", () => {
  for (const value of [
    "2026-01-02T00:00:00+24:00",
    "2026-01-02T00:00:00+02:60",
    "2026-01-02T00:00:00+0200",
    "2026-01-02T00:00:00-24:00",
  ]) {
    const scope = validScope();
    scope.expiresAt = value;
    assert.equal(validateAssessmentScope(scope, NOW).valid, false, value);
  }
});

test("normalizes offset assessment creation timestamps to UTC", () => {
  const result = createAssessmentRecord(validScope(), {
    assessmentId: "assessment_offset",
    createdAt: "2026-01-01T05:30:00+05:30",
    now: NOW,
  });
  assert.equal(result.ok, true);
  assert.equal(result.record.createdAt, "2026-01-01T00:00:00.000Z");
});
