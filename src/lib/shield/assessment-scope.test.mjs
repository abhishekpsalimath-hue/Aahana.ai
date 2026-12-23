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
  for (const scope of cases) assert.equal(validateAssessmentScope(scope, NOW).valid, false);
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
  const result = createAssessmentRecord(validScope(), { assessmentId: "shield-review-1", now: NOW });
  assert.equal(result.ok, true);
  assert.equal(result.record.networkActivity, false);
  assert.equal(result.record.findings.length, 0);
  assert.equal(result.record.scope.executionEnabled, false);
  assert.equal(Object.isFrozen(result.record), true);
  assert.equal(createAssessmentRecord({ ...validScope(), authorized: false }, {
    assessmentId: "shield-review-2", now: NOW,
  }).ok, false);
});

test("requires canonical ISO creation timestamps for immutable assessment history", () => {
  for (const createdAt of ["2026-12-05", "December 5, 2026"]) {
    const result = createAssessmentRecord(validScope(), {
      assessmentId: "shield-review-date",
      createdAt,
      now: NOW,
    });
    assert.equal(result.ok, false, createdAt);
  }
});

test("snapshots assessment metadata without invoking getters or proxy get traps", () => {
  let getterCalls = 0;
  const accessorOptions = { assessmentId: "shield-review-accessor", now: NOW };
  Object.defineProperty(accessorOptions, "createdAt", {
    enumerable: true,
    get() {
      getterCalls += 1;
      throw new Error("metadata getter must not execute");
    },
  });
  assert.doesNotThrow(() => createAssessmentRecord(validScope(), accessorOptions));
  assert.equal(createAssessmentRecord(validScope(), accessorOptions).ok, false);
  assert.equal(getterCalls, 0);

  let proxyGetCalls = 0;
  const proxyOptions = new Proxy({ assessmentId: "shield-review-proxy", now: NOW }, {
    get() {
      proxyGetCalls += 1;
      throw new Error("metadata get trap must not execute");
    },
  });
  const result = createAssessmentRecord(validScope(), proxyOptions);
  assert.equal(result.ok, true);
  assert.equal(proxyGetCalls, 0);
});

test("rejects accessor, inherited, sparse and decorated authorization scope data", () => {
  const getterScope = validScope();
  Object.defineProperty(getterScope, "authorized", { enumerable: true, get() { throw new Error("must not execute"); } });
  assert.equal(validateAssessmentScope(getterScope, NOW).valid, false);

  const inherited = Object.assign(Object.create({ authorized: true }), {
    authorizationNote: "I own these assets and authorize this assessment.",
    assets: ["example.com"],
    expiresAt: expiry,
  });
  assert.equal(validateAssessmentScope(inherited, NOW).valid, false);

  const sparseAssets = new Array(1);
  assert.equal(validateAssessmentScope({ ...validScope(), assets: sparseAssets }, NOW).valid, false);

  // Oversized sparse arrays must be rejected before any length-proportional scan.
  const oversizedAssets = new Array(0xffffffff);
  assert.equal(validateAssessmentScope({ ...validScope(), assets: oversizedAssets }, NOW).valid, false);

  const decoratedAssets = ["example.com"];
  decoratedAssets.extra = "unexpected";
  assert.equal(validateAssessmentScope({ ...validScope(), assets: decoratedAssets }, NOW).valid, false);
});

test("requires a canonical ISO timestamp rather than a loosely parseable date", () => {
  assert.equal(validateAssessmentScope({ ...validScope(), expiresAt: "2026-12-12" }, NOW).valid, false);
  assert.equal(validateAssessmentScope({ ...validScope(), expiresAt: "December 12, 2026" }, NOW).valid, false);
});

test("validates proxy-backed data through descriptors without invoking get traps", () => {
  const assets = new Proxy(["example.com"], {
    get() { throw new Error("array get trap must not execute"); },
  });
  const target = { ...validScope(), assets };
  const scope = new Proxy(target, {
    get() { throw new Error("scope get trap must not execute"); },
  });
  assert.doesNotThrow(() => validateAssessmentScope(scope, NOW));
  assert.equal(validateAssessmentScope(scope, NOW).valid, true);
});

test("fails closed when proxy descriptor inspection throws", () => {
  const scope = new Proxy(validScope(), {
    ownKeys() { throw new Error("hostile ownKeys trap"); },
  });
  assert.doesNotThrow(() => validateAssessmentScope(scope, NOW));
  assert.equal(validateAssessmentScope(scope, NOW).valid, false);
});


test("fails closed when proxy getOwnPropertyDescriptor traps throw", () => {
  const scope = new Proxy(validScope(), {
    getOwnPropertyDescriptor(target, key) {
      if (key === "authorized") throw new Error("hostile scope descriptor trap");
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  assert.doesNotThrow(() => validateAssessmentScope(scope, NOW));
  assert.equal(validateAssessmentScope(scope, NOW).valid, false);

  const assets = new Proxy(["example.com"], {
    getOwnPropertyDescriptor(target, key) {
      if (key === "0") throw new Error("hostile asset descriptor trap");
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  assert.doesNotThrow(() => validateAssessmentScope({ ...validScope(), assets }, NOW));
  assert.equal(validateAssessmentScope({ ...validScope(), assets }, NOW).valid, false);
});
