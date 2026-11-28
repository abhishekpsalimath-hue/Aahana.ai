import test from "node:test";
import assert from "node:assert/strict";
import { readBoundedUpstreamJson } from "./bounded-upstream-json.mjs";

function responseFromChunks(chunks, headers = {}) {
  let index = 0;
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      if (index < chunks.length) {
        const chunk = chunks[index++];
        controller.enqueue(chunk instanceof Uint8Array ? chunk : new TextEncoder().encode(chunk));
      } else controller.close();
    },
    cancel() { cancelled = true; },
  });
  return { response: new Response(body, { headers }), wasCancelled: () => cancelled };
}

test("reads valid JSON split across stream chunks", async () => {
  const { response } = responseFromChunks(['{"choices":[', '{"message":{"content":"ok"}}]}']);
  const value = await readBoundedUpstreamJson(response);
  assert.equal(value.choices[0].message.content, "ok");
});

test("rejects declared oversized upstream responses before parsing", async () => {
  const { response } = responseFromChunks(['{}'], { "content-length": "1025" });
  await assert.rejects(readBoundedUpstreamJson(response, 1024), { code: "TOO_LARGE" });
});

test("rejects streamed overflow and cancels the reader", async () => {
  const { response, wasCancelled } = responseFromChunks(['{"x":"', "a".repeat(100), '"}']);
  await assert.rejects(readBoundedUpstreamJson(response, 32), { code: "TOO_LARGE" });
  assert.equal(wasCancelled(), true);
});

test("rejects malformed UTF-8 instead of silently replacing bytes", async () => {
  const invalidUtf8 = new Uint8Array([0x7b, 0x22, 0x78, 0x22, 0x3a, 0x22, 0xc3, 0x28, 0x22, 0x7d]);
  const { response } = responseFromChunks([invalidUtf8]);
  await assert.rejects(readBoundedUpstreamJson(response), { code: "INVALID_UTF8" });
});

test("rejects malformed JSON and non-object JSON", async () => {
  const malformed = responseFromChunks(["{"]);
  await assert.rejects(readBoundedUpstreamJson(malformed.response), { code: "INVALID_JSON" });
  const array = responseFromChunks(["[]"]);
  await assert.rejects(readBoundedUpstreamJson(array.response), { code: "INVALID_SHAPE" });
  const scalar = responseFromChunks(['"text"']);
  await assert.rejects(readBoundedUpstreamJson(scalar.response), { code: "INVALID_SHAPE" });
});

test("accepts a valid numeric content length", async () => {
  const { response } = responseFromChunks(["{}"], { "content-length": "2" });
  assert.deepEqual(await readBoundedUpstreamJson(response, 2), {});
});

test("rejects invalid content lengths and invalid limits", async () => {
  const invalidLength = responseFromChunks(["{}"], { "content-length": "1x" });
  await assert.rejects(readBoundedUpstreamJson(invalidLength.response), { code: "INVALID_LENGTH" });
  const valid = responseFromChunks(["{}"]);
  await assert.rejects(readBoundedUpstreamJson(valid.response, 0), { code: "INVALID_RESPONSE" });
});

test("aborts a stalled upstream response and cancels its reader", async () => {
  let cancelled = false;
  const response = new Response(new ReadableStream({
    pull() {},
    cancel() { cancelled = true; },
  }));
  const controller = new AbortController();
  const pending = readBoundedUpstreamJson(response, undefined, controller.signal);
  controller.abort();
  await assert.rejects(pending, { code: "ABORTED" });
  assert.equal(cancelled, true);
});
