-- A quota decrement that is callable by any authenticated user is not a
-- reservation release: it lets a client repeatedly reduce its own daily
-- request counter and bypass the fixed daily limit.
--
-- No application route uses this zero-argument RPC. Keep the function
-- definition for administrative inspection/controlled future replacement,
-- but remove every API role's ability to invoke it directly.
revoke all on function public.release_my_ai_request() from public, anon, authenticated;
