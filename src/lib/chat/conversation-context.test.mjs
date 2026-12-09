import test from "node:test";
import assert from "node:assert/strict";
import { buildConversationContext, MAX_CONTEXT_CHARACTERS, MAX_CONTEXT_MESSAGES } from "./conversation-context.mjs";

const message = (id, role, content) => ({ id, role, content });

test("orders newest-first persisted history chronologically for the model", () => {
  const history = [
    message("m3", "user", "third"),
    message("m2", "assistant", "second"),
    message("m1", "user", "first"),
  ];
  assert.deepEqual(buildConversationContext(history), [
    { role: "user", content: "first" },
    { role: "assistant", content: "second" },
    { role: "user", content: "third" },
  ]);
});

test("keeps only the newest 20 messages when the database returns more", () => {
  const history = Array.from({ length: 25 }, (_, index) =>
    message(String(index), index % 2 ? "assistant" : "user", `message-${index}`),
  ).reverse();
  const context = buildConversationContext(history);
  assert.equal(context.length, MAX_CONTEXT_MESSAGES);
  assert.equal(context[0].content, "message-5");
  assert.equal(context.at(-1).content, "message-24");
});

test("drops older context before sacrificing the newest message", () => {
  const context = buildConversationContext([
    message("new", "user", "NEWEST"),
    message("old", "assistant", "older"),
  ], { maxCharacters: 6 });
  assert.deepEqual(context, [{ role: "user", content: "NEWEST" }]);
});

test("truncates an oversized newest message from its beginning without splitting emoji", () => {
  const context = buildConversationContext([
    message("new", "user", "older 🚀 newest"),
  ], { maxCharacters: 8 });
  assert.equal(context.length, 1);
  assert.equal(context[0].content, " newest");
});

test("preserves current image payload while retaining chronological ordering", () => {
  const context = buildConversationContext([
    message("current", "user", "stored image placeholder"),
    message("prior", "assistant", "earlier answer"),
  ], {
    imageMessageId: "current",
    prompt: "describe this",
    imageDataUrl: "data:image/png;base64,abc",
  });
  assert.deepEqual(context, [
    { role: "assistant", content: "earlier answer" },
    { role: "user", content: [
      { type: "text", text: "describe this" },
      { type: "image_url", image_url: { url: "data:image/png;base64,abc" } },
    ] },
  ]);
});

test("preserves RTL and Indic message text within the shared UTF-16 budget", () => {
  const context = buildConversationContext([
    message("rtl", "user", "مرحبا"),
    message("indic", "assistant", "ಕನ್ನಡ"),
  ], { maxCharacters: 10 });
  assert.deepEqual(context, [
    { role: "assistant", content: "ಕನ್ನಡ" },
    { role: "user", content: "مرحبا" },
  ]);
});

test("handles empty and invalid histories safely", () => {
  assert.deepEqual(buildConversationContext([]), []);
  assert.deepEqual(buildConversationContext(null), []);
  assert.deepEqual(buildConversationContext([message("x", "user", "x")], { maxCharacters: 0 }), []);
  assert.equal(MAX_CONTEXT_CHARACTERS, 24000);
});
