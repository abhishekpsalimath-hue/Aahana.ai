import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/chat/route.js", import.meta.url), "utf8");
const serviceClient = await readFile(new URL("../supabase/service-role-client.server.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../../../supabase/migrations/20261223093000_shield_trusted_assistant_reply_rpc.sql", import.meta.url), "utf8");

test("assistant persistence uses only the trusted server RPC at both chat completion paths", () => {
  assert.equal((route.match(/save_ai_reply_from_server/g) || []).length, 2);
  assert.doesNotMatch(route, /rpc\(["']save_ai_reply["']/);
  assert.match(route, /createServiceRoleClient\(\)\.rpc\(["']save_ai_reply_from_server["']/);
  assert.equal((route.match(/p_user_id: user\.id/g) || []).length, 2);
  assert.match(route, /supabase\.rpc\(["']reserve_my_ai_request["']/);
});

test("service-role client is server-only and fails closed without the private key", () => {
  assert.match(serviceClient, /^import ["']server-only["'];/);
  assert.match(serviceClient, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(serviceClient, /createClient\(url, serviceRoleKey/);
  assert.match(serviceClient, /Trusted Supabase server credentials are not configured/);
  assert.doesNotMatch(serviceClient, /NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY/);
});

test("trusted RPC requires service_role, validates owner scope and pins search_path", () => {
  assert.match(migration, /auth\.role\(\) is distinct from 'service_role'/);
  assert.match(migration, /c\.id = p_conversation_id\s+and c\.user_id = p_user_id/);
  assert.match(migration, /set search_path to ''/i);
  assert.match(migration, /revoke all on function public\.save_ai_reply_from_server\(uuid, uuid, text\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.save_ai_reply_from_server\(uuid, uuid, text\) to service_role/i);
  assert.match(migration, /revoke all on function public\.save_ai_reply\(uuid, text\) from public, anon, authenticated, service_role/i);
});

test("the fixed daily quota reservation precedes every chat mutation and trusted reply write", () => {
  const quotaIndex = route.indexOf('supabase.rpc("reserve_my_ai_request"');
  const conversationMutationIndex = Math.min(
    ...[".from(\"conversations\")\n      .update(", ".from(\"conversations\")\n      .insert("]
      .map((needle) => route.indexOf(needle))
      .filter((index) => index >= 0),
  );
  const userMessageIndex = route.indexOf('.from("messages").insert({');
  const trustedReplyIndexes = [...route.matchAll(/createServiceRoleClient\(\)\.rpc\(["']save_ai_reply_from_server["']/g)]
    .map((match) => match.index);

  assert.ok(quotaIndex >= 0, "the authenticated route must reserve quota");
  assert.ok(conversationMutationIndex > quotaIndex, "conversation writes must follow quota reservation");
  assert.ok(userMessageIndex > quotaIndex, "user-message writes must follow quota reservation");
  assert.equal(trustedReplyIndexes.length, 2, "both assistant persistence paths must use the trusted RPC");
  assert.ok(trustedReplyIndexes.every((index) => index > quotaIndex),
    "both trusted assistant-reply writes must follow quota reservation");
});
