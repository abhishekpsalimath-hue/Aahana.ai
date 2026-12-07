import test from "node:test";
import assert from "node:assert/strict";
import { readBoundedJsonRequest } from "./bounded-json-request.mjs";

function makeRequest(body, contentType = "application/json") {
  return new Request("https://aahana.test/api", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

test("parses a bounded JSON object", async () => {
  const result = await readBoundedJsonRequest(makeRequest(JSON.stringify({ workflowId: "flow-1" })), 128);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { workflowId: "flow-1" });
});

test("rejects non-JSON, malformed JSON, arrays and primitives", async () => {
  assert.equal((await readBoundedJsonRequest(makeRequest("{}", "text/plain"))).status, 415);
  assert.equal((await readBoundedJsonRequest(makeRequest("{"))).status, 400);
  assert.equal((await readBoundedJsonRequest(makeRequest("[]"))).status, 400);
  assert.equal((await readBoundedJsonRequest(makeRequest("null"))).status, 400);
});

test("rejects declared and streamed oversized payloads", async () => {
  assert.equal((await readBoundedJsonRequest(makeRequest(JSON.stringify({ long: "x".repeat(100) })), 32)).status, 413);
  const body = new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode("{\"long\":\"")); controller.enqueue(new Uint8Array(64).fill(120)); controller.enqueue(new TextEncoder().encode("\"}")); controller.close(); },
  });
  const request = new Request("https://aahana.test/api", { method: "POST", headers: { "content-type": "application/json" }, body, duplex: "half" });
  assert.equal((await readBoundedJsonRequest(request, 32)).status, 413);
});

test("rejects malformed UTF-8", async () => {
  const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([0xc3, 0x28])); controller.close(); } });
  const request = new Request("https://aahana.test/api", { method: "POST", headers: { "content-type": "application/json" }, body, duplex: "half" });
  assert.equal((await readBoundedJsonRequest(request)).status, 400);
});
