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

test("chat reserves the fixed server-side daily quota before conversation writes", () => {
  const quotaReservation = route.indexOf('supabase.rpc("reserve_my_ai_request"');
  const conversationUpdate = route.indexOf('.from("conversations")\n      .update(updates)');
  const conversationInsert = route.indexOf('.from("conversations")\n      .insert(');
  const userMessageInsert = route.indexOf('.from("messages").insert(');

  assert.ok(quotaReservation >= 0);
  assert.ok(conversationUpdate > quotaReservation);
  assert.ok(conversationInsert > quotaReservation);
  assert.ok(userMessageInsert > quotaReservation);
  assert.match(route, /p_daily_limit:\s*10/);
  assert.match(route, /if \(quotaError \|\| typeof quota\?\.allowed !== "boolean"\)/);
  assert.match(route, /code: "AI_QUOTA_CHECK_UNAVAILABLE"/);
  assert.match(route, /if \(!quota\.allowed\)/);
  assert.match(route, /code: "DAILY_AI_LIMIT_REACHED"/);
  assert.match(route, /status: 429/);
});

test("daily quota response exposes only server-calculated usage values", () => {
  assert.match(route, /requestsUsed: quota\.requests_used/);
  assert.match(route, /requestsLimit: quota\.requests_limit/);
  assert.match(route, /You have reached today's free AI request limit/);
});

test("chat rejects unsupported explicit modes while preserving the five assistant modes and Student Mode", () => {
  assert.match(route, /const supportedModes = \["solve", "create", "write", "build", "improve", "learn"\]/);
  assert.match(route, /Object\.prototype\.hasOwnProperty\.call\(body \?\? \{\}, "mode"\)/);
  assert.match(route, /hasRequestedMode && !supportedModes\.includes\(body\.mode\)/);
  assert.match(route, /Please select a supported assistant mode/);
  assert.match(route, /status: 400/);
  assert.match(route, /const mode = hasRequestedMode \? body\.mode : "solve"/);
  assert.match(route, /\.\.\.\(form\.has\("mode"\) \? \{ mode: form\.get\("mode"\) \} : \{\}\)/);
});
