-- The quota-release RPC is not part of the supported client flow. It is a
-- SECURITY DEFINER function that decrements the authenticated user's daily
-- request count, so it must not be executable directly by browser sessions.
revoke execute on function public.release_my_ai_request() from public;
revoke execute on function public.release_my_ai_request() from anon, authenticated;

comment on function public.release_my_ai_request() is
  'Internal-only quota release helper. Direct anon/authenticated execution is revoked; call only from a trusted server-side path if ever reintroduced.';
