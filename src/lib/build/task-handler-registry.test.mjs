import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_TASK_HANDLER_IDS,
  getAahanaTaskHandler,
  runAahanaTaskHandler,
  verifyAahanaTaskHandlerOutput,
} from "./task-handler-registry.mjs";

test("exposes only explicit read-only handler identifiers", () => {
  assert.deepEqual(AAHANA_TASK_HANDLER_IDS, [
    "agent.daily-backlog.prepare",
    "agent.workstream.inventory",
  ]);
  assert.equal(getAahanaTaskHandler("arbitrary.shell"), null);
  assert.equal(getAahanaTaskHandler("agent.daily-backlog.prepare").actionScope, "read-only");
});

test("prepares the bounded 50-task proposal without persistence or execution", () => {
  const result = runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: { date: "2026-12-04", now: 1000 },
  });
  assert.equal(result.result.batch.proposedToday, 50);
  assert.equal(result.result.batch.tasks.length, 50);
  assert.equal(result.result.executionStarted, false);
  assert.equal(result.result.persistencePerformed, false);
  assert.equal(result.result.ownerApprovalRequired, true);
  assert.equal(result.sideEffectsPerformed, false);
  assert.equal(Object.isFrozen(result.result.batch), true);
  assert.equal(Object.isFrozen(result.result.batch.tasks), true);
  assert.equal(Object.isFrozen(result.result.batch.tasks[0]), true);
  assert.equal(result.outputBytes <= 64 * 1024, true);
});

test("inventory excludes Student Mode entirely", () => {
  const result = runAahanaTaskHandler({ handlerId: "agent.workstream.inventory" });
  assert.equal(result.result.workstreams.some((item) => item.id === "student-mode"), false);
  assert.deepEqual(result.result.excludedWorkstreams, ["student-mode"]);
  assert.equal(result.sideEffectsPerformed, false);
  assert.equal(Object.isFrozen(result.result.workstreams), true);
  assert.equal(Object.isFrozen(result.result.workstreams[0]), true);
});

test("fails closed for unknown handlers, extra input fields and invalid dates", () => {
  assert.throws(() => runAahanaTaskHandler({ handlerId: "unknown" }), /not registered/);
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.workstream.inventory", input: { command: "run arbitrary code" },
  }), /unsupported fields/);
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare", input: { date: "2026-02-30", now: 1 },
  }), /valid calendar date/);
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare", input: { date: "2026-12-04", now: -1 },
  }), /non-negative/);
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: { date: "2026-12-04", now: 1, payload: "not accepted" },
  }), /unsupported fields/);
});

test("verifies registered read-only output shape and rejects forged success envelopes", () => {
  const output = runAahanaTaskHandler({ handlerId: "agent.workstream.inventory" });
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output }), true);
  assert.equal(verifyAahanaTaskHandlerOutput({
    handlerId: "agent.workstream.inventory",
    output: { ...output, sideEffectsPerformed: true },
  }), false);
  assert.equal(verifyAahanaTaskHandlerOutput({
    handlerId: "agent.workstream.inventory",
    output: { ...output, outputBytes: output.outputBytes + 1 },
  }), false);
  assert.equal(verifyAahanaTaskHandlerOutput({
    handlerId: "unknown.handler",
    output,
  }), false);
});

test("rejects accessor-backed, symbol-keyed and non-plain handler inputs without invoking getters", () => {
  let getterCalls = 0;
  const accessorInput = Object.defineProperty({}, "date", {
    enumerable: true,
    get() { getterCalls += 1; return "2026-12-04"; },
  });
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: accessorInput,
  }), /accessors or hidden fields/);
  assert.equal(getterCalls, 0);

  const symbolInput = { date: "2026-12-04", now: 1 };
  symbolInput[Symbol("unexpected")] = true;
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare", input: symbolInput,
  }), /unsupported fields/);

  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: Object.assign(Object.create({ inherited: true }), { date: "2026-12-04", now: 1 }),
  }), /plain data object/);
});

test("does not accept task records or user-controlled handler implementations", () => {
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: { date: "2026-12-04", now: 1, run: () => "unsafe" },
  }), /unsupported fields/);
});


test("rejects accessor-backed verification envelopes without invoking getters", () => {
  const trusted = runAahanaTaskHandler({ handlerId: "agent.workstream.inventory" });
  let getterCalls = 0;
  const accessorOutput = { ...trusted };
  Object.defineProperty(accessorOutput, "sideEffectsPerformed", {
    enumerable: true, get() { getterCalls += 1; return false; },
  });
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output: accessorOutput }), false);
  assert.equal(getterCalls, 0);
  const nestedAccessor = Object.create(null);
  Object.defineProperty(nestedAccessor, "status", {
    enumerable: true, get() { getterCalls += 1; return "inventory-ready"; },
  });
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output: { ...trusted, result: nestedAccessor } }), false);
  assert.equal(getterCalls, 0);
});

test("rejects exotic, cyclic, sparse and symbol-bearing verification data", () => {
  const trusted = runAahanaTaskHandler({ handlerId: "agent.workstream.inventory" });
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output: { ...trusted, result: new Date() } }), false);
  const cyclic = {}; cyclic.self = cyclic;
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output: { ...trusted, result: cyclic } }), false);
  const sparse = []; sparse.length = 1;
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output: { ...trusted, result: sparse } }), false);
  const symbolResult = { status: "inventory-ready" }; symbolResult[Symbol("unexpected")] = true;
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output: { ...trusted, result: symbolResult } }), false);
});


test("rejects proxy-backed verifier payloads without running proxy traps", () => {
  const trusted = runAahanaTaskHandler({ handlerId: "agent.workstream.inventory" });
  let trapCalls = 0;
  const proxy = new Proxy({ ...trusted }, {
    getPrototypeOf() { trapCalls += 1; return Object.prototype; },
    ownKeys(target) { trapCalls += 1; return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) { trapCalls += 1; return Reflect.getOwnPropertyDescriptor(target, key); },
  });
  assert.equal(verifyAahanaTaskHandlerOutput({ handlerId: "agent.workstream.inventory", output: proxy }), false);
  assert.equal(trapCalls, 0);

  const nestedProxy = new Proxy({ ...trusted.result }, {
    getPrototypeOf() { trapCalls += 1; return Object.prototype; },
    ownKeys(target) { trapCalls += 1; return Reflect.ownKeys(target); },
  });
  assert.equal(verifyAahanaTaskHandlerOutput({
    handlerId: "agent.workstream.inventory",
    output: { ...trusted, result: nestedProxy },
  }), false);
  assert.equal(trapCalls, 0);
});

test("bounds verifier cloning before serializing oversized untrusted payloads", () => {
  const trusted = runAahanaTaskHandler({ handlerId: "agent.workstream.inventory" });
  const oversized = { ...trusted, result: { status: "inventory-ready", padding: "x".repeat(70 * 1024) } };
  assert.equal(verifyAahanaTaskHandlerOutput({
    handlerId: "agent.workstream.inventory",
    output: oversized,
  }), false);
});
