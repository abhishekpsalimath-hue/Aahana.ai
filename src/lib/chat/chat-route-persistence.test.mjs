import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/chat/route.js", import.meta.url), "utf8");

test("chat reports conversation update failures instead of silently continuing", () => {
  assert.match(route, /const \{ data: updatedConversation, error: updateError \}/);
  assert.match(route, /\.select\("id"\)\s*\.maybeSingle\(\)/);
  assert.match(route, /if \(updateError \|\| !updatedConversation\)/);
  assert.match(route, /Could not update your conversation/);
  assert.match(route, /status: 500/);
});

test("new conversation cleanup is scoped to the authenticated owner", () => {
  const cleanup = route.slice(route.indexOf('if (createdConversation) {'), route.indexOf('return NextResponse.json({ error: "Could not save your message."'));
  assert.match(cleanup, /\.eq\("id", conversationId\)/);
  assert.match(cleanup, /\.eq\("user_id", user\.id\)/);
});
