import test from "node:test";
import assert from "node:assert/strict";
import { persistDailyAutonomousQueue } from "./daily-autonomous-queue.mjs";

const ownerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function fakeRepository() {
  const byKey = new Map();
  const calls = [];
  return {
    byKey,
    calls,
    async enqueue(task) {
      calls.push(task);
      const existing = byKey.get(task.idempotencyKey);
      if (existing) return { inserted: false, record: existing };
      const record = { revision: 1, task };
      byKey.set(task.idempotencyKey, record);
      return { inserted: true, record };
    },
  };
}

test("persists exactly 50 owner-scoped daily tasks and excludes Student Mode", async () => {
  const repository = fakeRepository();
  const result = await persistDailyAutonomousQueue({
    repository, ownerId, date: "2026-12-10", now: 1000,
  });
  assert.equal(result.dailyTarget, 50);
  assert.equal(result.proposed, 50);
  assert.equal(result.inserted, 50);
  assert.equal(result.alreadyPresent, 0);
  assert.equal(result.totalVerified, 50);
  assert.equal(repository.calls.length, 50);
  assert.equal(new Set(repository.calls.map((task) => task.idempotencyKey)).size, 50);
  assert.equal(repository.calls.every((task) => task.ownerId === ownerId && task.state === "queued"), true);
  assert.equal(repository.calls.some((task) => task.workstream === "student-mode"), false);
  assert.equal(result.executionStarted, false);
});

test("retries are idempotent and do not duplicate previously enqueued tasks", async () => {
  const repository = fakeRepository();
  const first = await persistDailyAutonomousQueue({
    repository, ownerId, date: "2026-12-10", now: 1000,
  });
  const second = await persistDailyAutonomousQueue({
    repository, ownerId, date: "2026-12-10", now: 2000,
  });
  assert.equal(first.inserted, 50);
  assert.equal(second.inserted, 0);
  assert.equal(second.alreadyPresent, 50);
  assert.equal(repository.byKey.size, 50);
});

test("partial failures can safely resume through owner-scoped idempotency", async () => {
  const repository = fakeRepository();
  let fail = true;
  const enqueue = repository.enqueue.bind(repository);
  repository.enqueue = async (task) => {
    if (fail && repository.calls.length === 17) {
      fail = false;
      throw new Error("temporary database failure");
    }
    return enqueue(task);
  };
  await assert.rejects(() => persistDailyAutonomousQueue({
    repository, ownerId, date: "2026-12-10", now: 1000,
  }), /temporary database failure/);
  const result = await persistDailyAutonomousQueue({
    repository, ownerId, date: "2026-12-10", now: 2000,
  });
  assert.equal(result.inserted + result.alreadyPresent, 50);
  assert.ok(result.alreadyPresent >= 15);
  assert.equal(repository.byKey.size, 50);
});

test("rejects missing persistence, malformed owner and invalid date", async () => {
  await assert.rejects(() => persistDailyAutonomousQueue({
    repository: {}, ownerId, date: "2026-12-10", now: 1000,
  }), /repository/);
  await assert.rejects(() => persistDailyAutonomousQueue({
    repository: fakeRepository(), ownerId: "not-a-uuid", date: "2026-12-10", now: 1000,
  }), /owner UUID/);
  await assert.rejects(() => persistDailyAutonomousQueue({
    repository: fakeRepository(), ownerId, date: "2026-02-30", now: 1000,
  }), /valid YYYY-MM-DD/);
});
