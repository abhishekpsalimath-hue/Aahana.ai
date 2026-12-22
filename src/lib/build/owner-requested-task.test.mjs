import test from "node:test";
import assert from "node:assert/strict";
import { createOwnerRequestedTask } from "./owner-requested-task.mjs";

const ownerId = "11111111-1111-4111-8111-111111111111";
const taskId = "22222222-2222-4222-8222-222222222222";
const base = {
  title: "Review assistant reliability",
  workstream: "core-assistant",
  actionScope: "read-only",
  idempotencyKey: "owner-request-001",
};

test("creates a minimal owner-scoped queued task with bounded defaults", () => {
  const task = createOwnerRequestedTask({ body: base, ownerId, taskId, now: 1000 });
  assert.equal(task.ownerId, ownerId);
  assert.equal(task.taskId, taskId);
  assert.equal(task.state, "queued");
  assert.equal(task.attempt, 0);
  assert.equal(task.maxAttempts, 3);
  assert.equal(task.priority, 50);
  assert.equal(task.lease, null);
  assert.deepEqual(task.checkpoints, []);
  assert.equal(task.ownerApproval, null);
});

test("rejects Student Mode draft changes", () => {
  assert.throws(() => createOwnerRequestedTask({
    body: { ...base, workstream: "student-mode", actionScope: "draft-change" },
    ownerId, taskId, now: 1000,
  }), /not approved for this workstream/);
});

test("rejects client-supplied owner, state, attempt and arbitrary task payload", () => {
  assert.throws(() => createOwnerRequestedTask({
    body: { ...base, ownerId: "attacker", state: "completed" },
    ownerId, taskId, now: 1000,
  }), /unsupported fields/);
});

test("rejects malformed idempotency, priority and identity values", () => {
  assert.throws(() => createOwnerRequestedTask({
    body: { ...base, idempotencyKey: " " }, ownerId, taskId, now: 1000,
  }), /idempotency key/);
  assert.throws(() => createOwnerRequestedTask({
    body: { ...base, priority: 101 }, ownerId, taskId, now: 1000,
  }), /priority/);
  assert.throws(() => createOwnerRequestedTask({
    body: base, ownerId: "not-a-uuid", taskId, now: 1000,
  }), /authenticated owner UUID/);
});


test("rejects accessor, symbol-keyed and inherited owner task request fields without invoking getters", () => {
  let getterCalls = 0;
  const accessorBody = Object.defineProperty({ ...base }, "title", {
    enumerable: true,
    get() { getterCalls += 1; return "unsafe"; },
  });
  assert.throws(() => createOwnerRequestedTask({
    body: accessorBody, ownerId, taskId, now: 1000,
  }), /enumerable data properties/);
  assert.equal(getterCalls, 0);

  const symbolBody = { ...base };
  symbolBody[Symbol("unexpected")] = true;
  assert.throws(() => createOwnerRequestedTask({
    body: symbolBody, ownerId, taskId, now: 1000,
  }), /unsupported fields/);

  const inheritedBody = Object.assign(Object.create({ inherited: true }), base);
  assert.throws(() => createOwnerRequestedTask({
    body: inheritedBody, ownerId, taskId, now: 1000,
  }), /plain data object/);
});


test("fails closed when proxy prototype or property-descriptor inspection traps throw", () => {
  const hostilePrototype = new Proxy({ ...base }, {
    getPrototypeOf() { throw new Error("prototype trap"); },
  });
  assert.throws(() => createOwnerRequestedTask({
    body: hostilePrototype, ownerId, taskId, now: 1000,
  }), /could not be safely inspected/);

  const hostileDescriptor = new Proxy({ ...base }, {
    getOwnPropertyDescriptor(target, key) {
      if (key === "title") throw new Error("descriptor trap");
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  assert.throws(() => createOwnerRequestedTask({
    body: hostileDescriptor, ownerId, taskId, now: 1000,
  }), /could not be safely inspected/);
});
