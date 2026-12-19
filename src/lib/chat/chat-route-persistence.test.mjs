import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/chat/route.js", import.meta.url), "utf8");

test("chat reports conversation update failures instead of silently continuing", () => {
  assert.match(route, /const \\{ data: updatedConversation, error: updateError \\}/);
  assert.match(route, /\\.select\\("id"\\)\\s*\\.maybeSingle\\(\\)/);
  assert.match(route, /if \\(updateError \\|\\| !updatedConversation\\)/);
  assert.match(route, /Could not update your conversation/);
  assert.match(route, /status: 500/);
});

test("new conversation cleanup is scoped to the authenticated owner", () => {
  const cleanup = route.slice(route.indexOf('if (createdConversation) {'), route.indexOf('return NextResponse.json({ error: "Could not save your message."'));
  assert.match(cleanup, /\\.eq\\("id", conversationId\\)/);
  assert.match(cleanup, /\\.eq\\("user_id", user\\.id\\)/);
});

test("chat reserves the fixed server-side daily quota before conversation writes", () => {
  const quotaReservation = route.indexOf('supabase.rpc("reserve_my_ai_request"');
  const conversationUpdate = route.indexOf('.from("conversations")\\n      .update(updates)');
  const conversationInsert = route.indexOf('.from("conversations")\\n      .insert(');
  const userMessageInsert = route.indexOf('.from("messages").insert(');

  assert.ok(quotaReservation >= 0);
  assert.equal(
    route.split('supabase.rpc("reserve_my_ai_request"').length - 1,
    1,
    "each accepted chat request must reserve quota exactly once",
  );
  assert.ok(conversationUpdate > quotaReservation);
  assert.ok(conversationInsert > quotaReservation);
  assert.ok(userMessageInsert > quotaReservation);
  assert.match(route, /p_daily_limit:\\s*10/);
  assert.match(route, /if \\(quotaError \\|\\| typeof quota\\?\\.allowed !== "boolean"\\)/);
  assert.match(route, /code: "AI_QUOTA_CHECK_UNAVAILABLE"/);
  assert.match(route, /if \\(!quota\\.allowed\\)/);
  assert.match(route, /code: "DAILY_AI_LIMIT_REACHED"/);
  assert.match(route, /status: 429/);
});

test("daily quota response exposes only server-calculated usage values", () => {
  assert.match(route, /requestsUsed: quota\\.requests_used/);
  assert.match(route, /requestsLimit: quota\\.requests_limit/);
  assert.match(route, /You have reached today's free AI request limit/);
});

test("chat rejects unauthenticated requests before feature flags, provider configuration, quota, or persistence", () => {
  const authLookup = route.indexOf("await supabase.auth.getUser()");
  const unauthorizedGuard = route.indexOf("if (authError || !user)");
  const unauthorizedResponse = route.indexOf('status: 401', unauthorizedGuard);
  const featureFlag = route.indexOf('process.env.AAHANA_AI_ENABLED');
  const providerConfig = route.indexOf("getAiProviderConfig(process.env)");
  const quotaReservation = route.indexOf('supabase.rpc("reserve_my_ai_request"');
  const conversationWrite = route.indexOf('.from("conversations")');
  const messageWrite = route.indexOf('.from("messages").insert(');

  assert.ok(authLookup >= 0, "the route must resolve the authenticated user");
  assert.ok(unauthorizedGuard > authLookup, "the auth guard must follow user resolution");
  assert.ok(unauthorizedResponse > unauthorizedGuard, "unauthenticated requests must receive HTTP 401");
  for (const [label, operation] of [
    ["feature flag evaluation", featureFlag],
    ["provider configuration", providerConfig],
    ["quota reservation", quotaReservation],
    ["conversation access or writes", conversationWrite],
    ["message persistence", messageWrite],
  ]) {
    assert.ok(operation > unauthorizedResponse, label + " must occur after the unauthorized return");
  }
  assert.match(route, /if \\(authError \\|\\| !user\\)\\s*\\{\\s*return NextResponse\\.json\\(\\{ error: "Please sign in to use Aahana\\." \\}, \\{ status: 401 \\}\\);\\s*\\}/);
});

test("quota reservation throws and malformed responses fail closed before persistence", () => {
  const reservationStart = route.indexOf("let quotaRows;");
  const reservationEnd = route.indexOf("const quota = Array.isArray(quotaRows)", reservationStart);
  const reservationBlock = route.slice(reservationStart, reservationEnd);
  const failClosed = route.indexOf('code: "AI_QUOTA_CHECK_UNAVAILABLE"');
  const conversationInsert = route.indexOf('.from("conversations")\\n      .insert(');
  const messageInsert = route.indexOf('.from("messages").insert(');

  assert.match(reservationBlock, /try\\s*\\{/);
  assert.match(reservationBlock, /await supabase\\.rpc\\("reserve_my_ai_request"/);
  assert.match(reservationBlock, /catch \\(error\\)/);
  assert.match(reservationBlock, /quotaError = error/);
  assert.match(route, /typeof quota\\?\\.allowed !== "boolean"/);
  assert.ok(failClosed > reservationEnd, "invalid quota results must return the unavailable response");
  assert.match(route.slice(failClosed, failClosed + 260), /status: 503/);
  assert.ok(conversationInsert > failClosed, "conversation writes must follow quota validation");
  assert.ok(messageInsert > failClosed, "message writes must follow quota validation");
});

test("daily quota exhaustion returns server-calculated 429 before message persistence or provider execution", () => {
  const quotaDenied = route.indexOf('code: "DAILY_AI_LIMIT_REACHED"');
  const quotaDeniedBlockStart = route.lastIndexOf("if (!quota.allowed)", quotaDenied);
  const quotaDeniedBlockEnd = route.indexOf("\\n  }", quotaDenied);
  const quotaDeniedBlock = route.slice(quotaDeniedBlockStart, quotaDeniedBlockEnd + 4);
  const userMessageInsert = route.indexOf('.from("messages").insert(');
  const providerRequest = route.indexOf("await fetch(endpoint", quotaDeniedBlockEnd);

  assert.ok(quotaDenied >= 0, "the exhausted quota response must have a stable error code");
  assert.match(quotaDeniedBlock, /status: 429/);
  assert.match(quotaDeniedBlock, /requestsUsed: quota\\.requests_used/);
  assert.match(quotaDeniedBlock, /requestsLimit: quota\\.requests_limit/);
  assert.ok(userMessageInsert > quotaDeniedBlockEnd, "quota exhaustion must return before saving the user message");
  assert.ok(providerRequest > quotaDeniedBlockEnd, "quota exhaustion must return before making a provider request");
});
