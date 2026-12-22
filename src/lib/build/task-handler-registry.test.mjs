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


test("snapshots validated Proxy input without invoking get traps and contains reflection failures", () => {
  let getCalls = 0;
  const proxiedInput = new Proxy({ date: "2026-12-04", now: 1000 }, {
    get() {
      getCalls += 1;
      throw new Error("untrusted get trap must not run");
    },
  });
  const result = runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: proxiedInput,
  });
  assert.equal(result.result.status, "proposal-ready");
  assert.equal(result.result.batch.tasks.length, 50);
  assert.equal(getCalls, 0);

  const hostilePrototype = new Proxy({ date: "2026-12-04", now: 1000 }, {
    getPrototypeOf() { throw new Error("hostile prototype trap"); },
  });
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: hostilePrototype,
  }), /could not be safely inspected/);

  const hostileKeys = new Proxy({ date: "2026-12-04", now: 1000 }, {
    ownKeys() { throw new Error("hostile keys trap"); },
  });
  assert.throws(() => runAahanaTaskHandler({
    handlerId: "agent.daily-backlog.prepare",
    input: hostileKeys,
  }), /could not be safely inspected/);
});
