-- Disposable PostgreSQL regression test for Build Mode project-lock ownership and concurrency.
-- Run from repository root in a fresh test database:
-- psql -v ON_ERROR_STOP=1 -d aahana_ci -f supabase/tests/build-mode-lock-guard.sql

create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

create table public.projects (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  status text not null default 'active'
);

\ir ../migrations/20261118000100_aahana_build_locks.sql
\ir ../migrations/20261210010000_aahana_build_mode_project_lock_v1.sql
-- Reapplying the new migration must be safe after the legacy schema has been upgraded.
\ir ../migrations/20261210010000_aahana_build_mode_project_lock_v1.sql

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'aahana_build_locks'
      and column_name = 'owner_id'
  ) then raise exception 'Legacy owner_id column remained after upgrade'; end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'aahana_build_locks'
      and column_name = 'owner_user_id'
  ) then raise exception 'Upgraded owner_user_id column is missing'; end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.aahana_build_locks'::regclass
      and contype = 'p' and pg_get_constraintdef(oid) = 'PRIMARY KEY (project_id)'
  ) then raise exception 'Project-scoped primary key was not installed'; end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.aahana_build_locks'::regclass
      and contype = 'f' and pg_get_constraintdef(oid) like 'FOREIGN KEY (project_id)%'
  ) then raise exception 'Project ownership foreign key was not installed'; end if;
end;
$$;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');

insert into public.projects(id, user_id, status) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'active'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'active'),
  ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'archived');

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);

do $$
declare
  v_owner_token uuid := '20000000-0000-4000-8000-000000000001';
  v_other_token uuid := '20000000-0000-4000-8000-000000000002';
begin
  if not public.acquire_aahana_build_lock(
    '10000000-0000-4000-8000-000000000001', v_owner_token
  ) then raise exception 'Owner could not acquire their project lock'; end if;

  if public.acquire_aahana_build_lock(
    '10000000-0000-4000-8000-000000000001', v_other_token
  ) then raise exception 'Concurrent build acquired an unexpired lock'; end if;

  if public.release_aahana_build_lock(v_other_token) then
    raise exception 'A different token released the active lock';
  end if;

  if public.acquire_aahana_build_lock(
    '10000000-0000-4000-8000-000000000003', v_other_token
  ) then raise exception 'Archived project lock was acquired'; end if;

  if public.acquire_aahana_build_lock(
    '10000000-0000-4000-8000-000000000002', v_other_token
  ) then raise exception 'Cross-owner project lock was acquired'; end if;

  if not public.release_aahana_build_lock(v_owner_token) then
    raise exception 'Owner could not release their exact lock';
  end if;

  if public.release_aahana_build_lock(v_owner_token) then
    raise exception 'A released lock was released twice';
  end if;
end;
$$;
-- Simulate an expired lease as the database owner, then prove it can be reclaimed.
reset role;
update public.aahana_build_locks
set expires_at = statement_timestamp() - interval '1 second'
where project_id = '10000000-0000-4000-8000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
do $$
begin
  if not public.acquire_aahana_build_lock(
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000004'
  ) then raise exception 'An expired Build Mode lease was not recoverable'; end if;
end;
$$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);
do $$
begin
  if not public.acquire_aahana_build_lock(
    '10000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000003'
  ) then raise exception 'Second owner could not acquire their own project lock'; end if;
end;
$$;

reset role;

do $$
begin
  if has_table_privilege('anon', 'public.aahana_build_locks', 'select')
     or has_table_privilege('authenticated', 'public.aahana_build_locks', 'select') then
    raise exception 'Browser role can read private build lock rows';
  end if;
  if has_function_privilege('anon', 'public.acquire_aahana_build_lock(uuid,uuid)', 'execute')
     or has_function_privilege('anon', 'public.release_aahana_build_lock(uuid)', 'execute') then
    raise exception 'Anonymous role can execute Build Mode lock RPCs';
  end if;
end;
$$;

select 'Build Mode lock guard: PASS' as result;
