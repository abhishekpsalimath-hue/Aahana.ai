import test from "node:test";
import assert from "node:assert/strict";
import { createUniverseStarCatalogWorker } from "./million-star-catalog-worker-client.mjs";

function fakeWorker() {
  return {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    messages: [],
    terminated: false,
    postMessage(message) { this.messages.push(message); },
    terminate() { this.terminated = true; },
    emit(data) { this.onmessage?.({ data }); },
  };
}

test("starts a worker build and transfers only a validated complete buffer set to the caller", () => {
  const worker = fakeWorker();
  let result = null;
  const cancel = createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: (buffers) => { result = buffers; },
  });
  assert.deepEqual(worker.messages[0], {
    type: "build", target: 2, totalCount: 1_000_000, chunkSize: 10_000, radius: 92, seed: 20261222,
  });
  worker.emit({
    type: "complete",
    buffers: {
      target: 2,
      positions: new Float32Array(6),
      colors: new Float32Array(6),
      sizes: new Float32Array(2),
      opacities: new Float32Array(2),
    },
  });
  assert.equal(result.target, 2);
  assert.equal(worker.terminated, true);
  cancel();
});

test("terminates the worker on cancellation and ignores late completion", () => {
  const worker = fakeWorker();
  let completed = false;
  const cancel = createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => { completed = true; },
  });
  cancel();
  worker.emit({
    type: "complete",
    buffers: {
      target: 2,
      positions: new Float32Array(6),
      colors: new Float32Array(6),
      sizes: new Float32Array(2),
      opacities: new Float32Array(2),
    },
  });
  assert.equal(worker.messages[1].type, "cancel");
  assert.equal(worker.terminated, true);
  assert.equal(completed, false);
});

test("rejects invalid target before creating a worker", () => {
  let created = false;
  assert.throws(() => createUniverseStarCatalogWorker({
    target: 1_000_001,
    workerFactory: () => { created = true; return fakeWorker(); },
    onComplete: () => {},
  }), RangeError);
  assert.equal(created, false);
});

test("reports worker errors without leaking raw worker diagnostics", () => {
  const worker = fakeWorker();
  let message = "";
  createUniverseStarCatalogWorker({
    target: 1,
    workerFactory: () => worker,
    onComplete: () => {},
    onError: (error) => { message = error.message; },
  });
  worker.onerror?.({ message: "private worker stack trace" });
  assert.equal(message, "The Universe star catalogue worker failed.");
  assert.equal(worker.terminated, true);
});

test("rejects correctly typed but truncated worker buffers", () => {
  const worker = fakeWorker();
  let message = "";
  createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => {},
    onError: (error) => { message = error.message; },
  });
  worker.emit({
    type: "complete",
    buffers: {
      target: 2,
      positions: new Float32Array(3),
      colors: new Float32Array(6),
      sizes: new Float32Array(2),
      opacities: new Float32Array(2),
    },
  });
  assert.equal(message, "The Universe star catalogue worker returned invalid buffers.");
  assert.equal(worker.terminated, true);
});


test("falls back when the worker sends an unsupported or empty protocol message", () => {
  for (const payload of [{ type: "progress", completed: 1 }, undefined]) {
    const worker = fakeWorker();
    let message = "";
    createUniverseStarCatalogWorker({
      target: 1,
      workerFactory: () => worker,
      onComplete: () => {},
      onError: (error) => { message = error.message; },
    });
    worker.emit(payload);
    assert.equal(message, "The Universe star catalogue worker returned an unsupported response.");
    assert.equal(worker.terminated, true);
  }
});
