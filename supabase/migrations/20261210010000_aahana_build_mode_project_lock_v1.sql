-- Upgrade the historical per-user Build Mode lock to a per-project, owner-scoped lease.
-- The repository contains an earlier migration (20261118000100) with owner_id as its
-- primary key and no project ownership FK. Upgrade that shape in-place when present.

create table if not exists public.aahana_build_locks (
  project_id uuid primary key references public.projects(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  lock_token uuid not null unique,
  created_at timestamptz not null default statement_timestamp(),
  expires_at timestamptz not null,
  constraint aahana_build_locks_expiry_after_creation
    check (expires_at > created_at)
);

do $migration$
declare
  v_has_legacy_owner boolean;
  v_has_new_owner boolean;
  v_pk_name text;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'aahana_build_locks'
      and column_name = 'owner_id'
  ) into v_has_legacy_owner;
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'aahana_build_locks'
      and column_name = 'owner_user_id'
  ) into v_has_new_owner;

  if v_has_legacy_owner and not v_has_new_owner then
    alter table public.aahana_build_locks rename column owner_id to owner_user_id;

    select c.conname into v_pk_name
    from pg_constraint c
    where c.conrelid = 'public.aahana_build_locks'::regclass
      and c.contype = 'p';

    if v_pk_name is not null then
      execute format('alter table public.aahana_build_locks drop constraint %I', v_pk_name);
    end if;

    if exists (
      select 1 from public.aahana_build_locks
      group by project_id having count(*) > 1
    ) then
      raise exception 'Cannot migrate Build Mode locks: multiple legacy owners hold locks for the same project; reconcile lock rows before retrying';
    end if;

    alter table public.aahana_build_locks
      add constraint aahana_build_locks_pkey primary key (project_id);
  elsif v_has_legacy_owner and v_has_new_owner then
    raise exception 'Unexpected Build Mode lock schema contains both owner_id and owner_user_id';
  end if;
end;
$migration$;

do $constraints$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.aahana_build_locks'::regclass
      and conname = 'aahana_build_locks_project_id_fkey'
  ) then
    alter table public.aahana_build_locks
      add constraint aahana_build_locks_project_id_fkey
      foreign key (project_id) references public.projects(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.aahana_build_locks'::regclass
      and conname = 'aahana_build_locks_expiry_after_creation'
  ) then
    alter table public.aahana_build_locks
      add constraint aahana_build_locks_expiry_after_creation
      check (expires_at > created_at);
  end if;
end;
$constraints$;

create unique index if not exists aahana_build_locks_lock_token_uidx
  on public.aahana_build_locks(lock_token);
create index if not exists aahana_build_locks_expiry_idx
  on public.aahana_build_locks(expires_at);

alter table public.aahana_build_locks enable row level security;
revoke all on table public.aahana_build_locks from public, anon, authenticated;

create or replace function public.acquire_aahana_build_lock(
  p_project_id uuid,
  p_lock_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_rows integer;
begin
  if v_owner_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_project_id is null or p_lock_token is null then
    raise exception 'project and lock token are required' using errcode = '22023';
  end if;

  insert into public.aahana_build_locks (
    project_id, owner_user_id, lock_token, created_at, expires_at
  )
  select p.id, p.user_id, p_lock_token, statement_timestamp(),
         statement_timestamp() + interval '5 minutes'
  from public.projects p
  where p.id = p_project_id
    and p.user_id = v_owner_id
    and p.status <> 'archived'
  on conflict (project_id) do update
    set owner_user_id = excluded.owner_user_id,
        lock_token = excluded.lock_token,
        created_at = statement_timestamp(),
        expires_at = statement_timestamp() + interval '5 minutes'
    where public.aahana_build_locks.expires_at <= statement_timestamp()
       or (
         public.aahana_build_locks.owner_user_id = v_owner_id
         and public.aahana_build_locks.lock_token = p_lock_token
       );

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

create or replace function public.release_aahana_build_lock(
  p_lock_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_rows integer;
begin
  if v_owner_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_lock_token is null then
    raise exception 'lock token is required' using errcode = '22023';
  end if;

  delete from public.aahana_build_locks
  where owner_user_id = v_owner_id
    and lock_token = p_lock_token;

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.acquire_aahana_build_lock(uuid, uuid) from public, anon, authenticated;
revoke all on function public.release_aahana_build_lock(uuid) from public, anon, authenticated;
grant execute on function public.acquire_aahana_build_lock(uuid, uuid) to authenticated;
grant execute on function public.release_aahana_build_lock(uuid) to authenticated;

comment on table public.aahana_build_locks is
  'Private per-project Build Mode lease. Browser roles cannot read or mutate rows directly.';
comment on function public.acquire_aahana_build_lock(uuid, uuid) is
  'Atomically acquires a five-minute Build Mode lease only for the authenticated owner of an active project.';
comment on function public.release_aahana_build_lock(uuid) is
  'Releases only the Build Mode lease matching the authenticated owner and exact lock token.';
