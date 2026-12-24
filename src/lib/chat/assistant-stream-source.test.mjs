import test from "node:test";
import assert from "node:assert/strict";
import { createAssistantStreamSource } from "./assistant-stream-source.mjs";

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function createUpstream() {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([1]));
      controller.close();
    },
  });
}

test("downstream cancellation during persistence prevents close and releases the upstream reader", async () => {
  const upstream = createUpstream();
  const upstreamReader = upstream.getReader();
  const persistenceStarted = deferred();
  const persistence = deferred();
  let persistCount = 0;
  let closeCount = 0;
  let chunkCount = 0;

  const source = createAssistantStreamSource({
    reader: upstreamReader,
    onChunk(value, controller) {
      chunkCount += 1;
      controller.enqueue(value);
    },
    async onFinish(controller, isCancelled) {
      persistCount += 1;
      persistenceStarted.resolve();
      await persistence.promise;
      if (!isCancelled()) {
        closeCount += 1;
        controller.close();
      }
    },
  });
  const downstream = new ReadableStream(source);
  const client = downstream.getReader();

  const first = await client.read();
  assert.equal(first.done, false);
  await persistenceStarted.promise;
  await client.cancel("consumer navigated away");
  persistence.resolve();
  await source.settled;

  assert.equal(persistCount, 1);
  assert.equal(closeCount, 0);
  assert.equal(chunkCount, 1);

  const reacquired = upstream.getReader();
  reacquired.releaseLock();
});

test("request abort during persistence prevents downstream close and releases the upstream reader", async () => {
  const upstream = createUpstream();
  const upstreamReader = upstream.getReader();
  const controller = new AbortController();
  const persistenceStarted = deferred();
  const persistence = deferred();
  let persistCount = 0;
  let closeCount = 0;

  const source = createAssistantStreamSource({
    reader: upstreamReader,
    signal: controller.signal,
    onChunk(value, streamController) {
      streamController.enqueue(value);
    },
    async onFinish(streamController, isCancelled) {
      persistCount += 1;
      persistenceStarted.resolve();
      await persistence.promise;
      if (!isCancelled()) {
        closeCount += 1;
        streamController.close();
      }
    },
  });
  const downstream = new ReadableStream(source);
  const client = downstream.getReader();

  await client.read();
  await persistenceStarted.promise;
  controller.abort(new Error("request aborted"));
  await assert.rejects(client.read(), /request aborted/i);
  persistence.resolve();
  await source.settled;

  assert.equal(persistCount, 1);
  assert.equal(closeCount, 0);

  const reacquired = upstream.getReader();
  reacquired.releaseLock();
});

test("consumer cancellation while an upstream read is pending releases the reader lock", async () => {
  const upstream = new ReadableStream({
    pull() {
      // Deliberately leave the read pending until cancellation.
    },
  });
  const upstreamReader = upstream.getReader();
  const source = createAssistantStreamSource({
    reader: upstreamReader,
    onChunk() {},
    onFinish(controller) {
      controller.close();
    },
  });
  const downstream = new ReadableStream(source);
  const client = downstream.getReader();

  await client.cancel("consumer stopped");
  await source.settled;

  const reacquired = upstream.getReader();
  reacquired.releaseLock();
});


test("request abort while an upstream read is pending errors downstream and releases the reader lock", async () => {
  const upstream = new ReadableStream({
    pull() {
      // Keep the upstream read pending until the abort cancels it.
    },
  });
  const upstreamReader = upstream.getReader();
  const abortController = new AbortController();
  const source = createAssistantStreamSource({
    reader: upstreamReader,
    signal: abortController.signal,
    onChunk() {},
    onFinish() {
      throw new Error("finish must not run after abort");
    },
  });
  const downstream = new ReadableStream(source);
  const client = downstream.getReader();
  const pendingRead = client.read();

  abortController.abort(new Error("request aborted during upstream read"));
  await assert.rejects(pendingRead, /request aborted during upstream read/i);
  await source.settled;

  const reacquired = upstream.getReader();
  reacquired.releaseLock();
});


test("upstream read failure after partial output errors downstream and never finalizes", async () => {
  let pullCount = 0;
  const upstream = new ReadableStream({
    pull(controller) {
      pullCount += 1;
      if (pullCount === 1) controller.enqueue(new Uint8Array([7]));
      else controller.error(new Error("synthetic upstream read failure"));
    },
  });
  const upstreamReader = upstream.getReader();
  let finishCount = 0;
  let errorCount = 0;
  const source = createAssistantStreamSource({
    reader: upstreamReader,
    onChunk(value, controller) {
      controller.enqueue(value);
    },
    onFinish() {
      finishCount += 1;
    },
    onError() {
      errorCount += 1;
    },
  });
  const downstream = new ReadableStream(source);
  const client = downstream.getReader();

  assert.deepEqual(await client.read(), { value: new Uint8Array([7]), done: false });
  await assert.rejects(client.read(), /synthetic upstream read failure/i);
  await source.settled;

  assert.equal(finishCount, 0);
  assert.equal(errorCount, 1);
  assert.equal(pullCount, 2);
  const reacquired = upstream.getReader();
  reacquired.releaseLock();
});

test("a request already aborted before stream start never reads or finalizes", async () => {
  const upstream = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array([9]));
    },
  });
  const upstreamReader = upstream.getReader();
  const abortController = new AbortController();
  abortController.abort(new Error("request was already aborted"));
  let finishCount = 0;
  const source = createAssistantStreamSource({
    reader: upstreamReader,
    signal: abortController.signal,
    onChunk() {
      assert.fail("an already-aborted request must not emit chunks");
    },
    onFinish() {
      finishCount += 1;
    },
  });
  const downstream = new ReadableStream(source);
  const client = downstream.getReader();

  await assert.rejects(client.read(), /request was already aborted/i);
  await source.settled;
  assert.equal(finishCount, 0);
  const reacquired = upstream.getReader();
  reacquired.releaseLock();
});
