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

test("reports worker construction failure and leaves no worker handle", () => {
  const errors = [];
  assert.doesNotThrow(() => createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => { throw new Error("private constructor details"); },
    onComplete: () => {},
    onError: (error) => errors.push(error.message),
  }));
  assert.deepEqual(errors, ["The Universe star catalogue worker is unavailable."]);
});

test("reports postMessage failure and terminates the constructed worker", () => {
  const worker = fakeWorker();
  worker.postMessage = () => { throw new Error("private transport details"); };
  const errors = [];
  createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => {},
    onError: (error) => errors.push(error.message),
  });
  assert.deepEqual(errors, ["The Universe star catalogue worker is unavailable."]);
  assert.equal(worker.terminated, true);
  assert.equal(worker.onmessage, null);
  assert.equal(worker.onerror, null);
  assert.equal(worker.onmessageerror, null);
});

test("reports structured worker error messages and terminates the worker", () => {
  const worker = fakeWorker();
  const errors = [];
  createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => {},
    onError: (error) => errors.push(error.message),
  });
  worker.emit({ type: "error", detail: "untrusted worker diagnostic" });
  assert.deepEqual(errors, ["The Universe star catalogue could not be prepared."]);
  assert.equal(worker.terminated, true);
});

test("reports message deserialization errors and terminates the worker", () => {
  const worker = fakeWorker();
  const errors = [];
  createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => {},
    onError: (error) => errors.push(error.message),
  });
  worker.onmessageerror?.({ data: "untrusted malformed payload" });
  assert.deepEqual(errors, ["The Universe star catalogue worker response was invalid."]);
  assert.equal(worker.terminated, true);
});


test("termination failure cannot suppress worker error notification", () => {
  const worker = fakeWorker();
  worker.terminate = () => { throw new Error("private termination failure"); };
  const errors = [];
  createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => {},
    onError: (error) => errors.push(error.message),
  });
  assert.doesNotThrow(() => worker.onerror?.({ message: "worker failed" }));
  assert.deepEqual(errors, ["The Universe star catalogue worker failed."]);
});

test("handler detachment failures cannot prevent worker termination", () => {
  const worker = fakeWorker();
  let terminated = false;
  for (const key of ["onmessage", "onerror", "onmessageerror"]) {
    Object.defineProperty(worker, key, {
      configurable: true,
      get: () => null,
      set: () => { throw new Error("private handler detach failure"); },
    });
  }
  worker.terminate = () => { terminated = true; };
  const errors = [];
  createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => {},
    onError: (error) => errors.push(error.message),
  });
  assert.deepEqual(errors, ["The Universe star catalogue worker is unavailable."]);
  assert.equal(terminated, true);
});

test("cancellation remains idempotent when worker termination throws", () => {
  const worker = fakeWorker();
  worker.terminate = () => { throw new Error("private termination failure"); };
  const cancel = createUniverseStarCatalogWorker({
    target: 2,
    workerFactory: () => worker,
    onComplete: () => {},
  });
  assert.doesNotThrow(cancel);
  assert.doesNotThrow(cancel);
});
