-- PostgreSQL 16 regression for the server-only assistant-reply write boundary.
-- Run after flow-approval-audit-guard.sql in the same disposable database.

do $roles$
begin
  create role service_role nologin;
exception when duplicate_object then null;
end;
$roles$;

create or replace function auth.role()
returns text
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.role', true), '')
$$;
grant usage on schema auth to service_role;
grant execute on function auth.role() to service_role;

create table if not exists public.conversations (
  id uuid primary key,
  user_id uuid not null
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  conversation_id uuid not null,
  role text not null,
  content text not null
);

\ir ../migrations/20261205202423_align_assistant_reply_persistence_limit.sql
\ir ../migrations/20261223093000_shield_trusted_assistant_reply_rpc.sql

insert into public.conversations(id, user_id) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
select set_config('request.jwt.claim.role', 'authenticated', false);

do $authenticated$
declare
  v_legacy_blocked boolean := false;
  v_trusted_blocked boolean := false;
begin
  begin
    perform public.save_ai_reply(
      '30000000-0000-4000-8000-000000000001',
      'forged assistant history'
    );
  exception when insufficient_privilege then
    v_legacy_blocked := true;
  end;
  if not v_legacy_blocked then
    raise exception 'authenticated user executed the legacy assistant reply RPC';
  end if;

  begin
    perform public.save_ai_reply_from_server(
      '30000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000001',
      'forged trusted assistant history'
    );
  exception when insufficient_privilege then
    v_trusted_blocked := true;
  end;
  if not v_trusted_blocked then
    raise exception 'authenticated user executed the trusted assistant reply RPC';
  end if;
end;
$authenticated$;
reset role;

set role service_role;
select set_config('request.jwt.claim.role', 'service_role', false);

do $trusted_server$
declare
  v_cross_owner_blocked boolean := false;
  v_count integer;
begin
  perform public.save_ai_reply_from_server(
    '30000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'legitimate server-persisted assistant reply'
  );

  begin
    perform public.save_ai_reply_from_server(
      '30000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000001',
      'cross-owner attempt'
    );
  exception when insufficient_privilege then
    v_cross_owner_blocked := true;
  end;
  if not v_cross_owner_blocked then
    raise exception 'trusted reply RPC accepted a mismatched owner and conversation';
  end if;

  -- The trusted server role must still reject malformed or oversized content.
  begin
    perform public.save_ai_reply_from_server(
      '30000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000001',
      '   '
    );
    raise exception 'trusted reply RPC accepted whitespace-only content';
  exception when invalid_parameter_value then
    null;
  end;

  begin
    perform public.save_ai_reply_from_server(
      '30000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000001',
      repeat('x', 64001)
    );
    raise exception 'trusted reply RPC accepted content above the 64,000-character limit';
  exception when invalid_parameter_value then
    null;
  end;

  -- The legacy RPC is intentionally unavailable even to service_role so
  -- server callers cannot silently retain the old persistence boundary.
  begin
    perform public.save_ai_reply(
      '30000000-0000-4000-8000-000000000001',
      'legacy server write'
    );
    raise exception 'service_role executed the legacy assistant reply RPC';
  exception when insufficient_privilege then
    null;
  end;

end;
$trusted_server$;
reset role;

do $verify_persisted$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.messages
  where user_id = '00000000-0000-4000-8000-000000000001'
    and conversation_id = '30000000-0000-4000-8000-000000000001'
    and role = 'assistant'
    and content = 'legitimate server-persisted assistant reply';
  if v_count <> 1 then
    raise exception 'trusted server reply was not persisted exactly once';
  end if;
end;
$verify_persisted$;

select 'Shield trusted assistant reply boundary: PASS' as result;
